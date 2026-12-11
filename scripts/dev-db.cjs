// Local-only development database. Never reads the project .env, so it can
// never touch a remote cluster.
//
// Acadivo runs multi-document transactions in several write paths (attendance
// settings, fee collection, exams, ...). MongoDB only allows transactions on a
// replica set, so this starts a single-node REPLICA SET rather than a
// standalone server. The name "acadivoDemo" matches the project's local-test
// convention so the same instance also serves the reproduction scripts.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");
const mongoose = require("mongoose");

const root = path.resolve(__dirname, "..");
const port = Number(process.env.LOCAL_MONGO_PORT || 27018);
const replSetName = "acadivoDemo";
const dbName = "acadivo_local";
const dbPath = path.join(root, ".mongo-data-local");
const downloadDir = path.join(root, ".mongo-binaries");
const logPath = path.join(dbPath, "mongod-console.log");
fs.mkdirSync(dbPath, { recursive: true });

function resolveMongod() {
  if (process.env.MONGOD_BIN && fs.existsSync(process.env.MONGOD_BIN)) return process.env.MONGOD_BIN;
  if (fs.existsSync(downloadDir)) {
    const candidate = fs.readdirSync(downloadDir).find((f) => f.startsWith("mongod") && f.endsWith(".exe"));
    if (candidate) return path.join(downloadDir, candidate);
  }
  const guesses = [
    "C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe",
    "C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe",
  ];
  for (const guess of guesses) if (fs.existsSync(guess)) return guess;
  throw new Error('No mongod executable found. Run "pnpm dev:db" once to download one, or set MONGOD_BIN.');
}

function probe() {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: "127.0.0.1", port }, () => {
      socket.destroy();
      resolve(true);
    });
    socket.setTimeout(600, () => {
      socket.destroy();
      resolve(false);
    });
    socket.on("error", () => resolve(false));
  });
}

(async () => {
  let child = null;
  try {
    if (!(await probe())) {
      const exe = resolveMongod();
      const out = fs.openSync(logPath, "a");
      child = spawn(
        exe,
        ["--dbpath", dbPath, "--port", String(port), "--bind_ip", "127.0.0.1", "--replSet", replSetName, "--storageEngine", "wiredTiger"],
        { stdio: ["ignore", out, out], windowsHide: true },
      );
      fs.closeSync(out);
      child.on("exit", (code) => {
        console.error(`mongod exited with code ${code}. See ${path.relative(root, logPath)}.`);
        process.exit(code ?? 1);
      });
      let ready = false;
      for (let attempt = 0; attempt < 60; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        if (await probe()) {
          ready = true;
          break;
        }
      }
      if (!ready) throw new Error(`Local MongoDB did not open port ${port}; see ${path.relative(root, logPath)}.`);
    }

    await mongoose.connect(`mongodb://127.0.0.1:${port}/admin?directConnection=true`, { serverSelectionTimeoutMS: 5000 });
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    if (hello.setName && hello.setName !== replSetName)
      throw new Error(`Port ${port} belongs to replica set "${hello.setName}", not "${replSetName}". Stopped.`);
    if (!hello.setName) {
      try {
        await admin.command({ replSetInitiate: { _id: replSetName, members: [{ _id: 0, host: `127.0.0.1:${port}` }] } });
      } catch (error) {
        if (error.code !== 23 && !String(error.message).includes("already initialized")) throw error;
      }
    }
    let primary = false;
    for (let attempt = 0; attempt < 30; attempt++) {
      const status = await admin.command({ hello: 1 });
      if (status.setName === replSetName && status.isWritablePrimary) {
        primary = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    await mongoose.disconnect();
    if (!primary) throw new Error("Replica set is still preparing. Run this command again.");

    console.log("=======================================================");
    console.log("Local dev MongoDB (single-node replica set) is ready");
    console.log(`URI: mongodb://127.0.0.1:${port}/${dbName}?replicaSet=${replSetName}`);
    console.log(`Data path: ${path.relative(root, dbPath)}`);
    console.log("Press Ctrl+C to stop.");
    console.log("=======================================================");

    const shutdown = () => {
      if (child && !child.killed) child.kill();
      process.exit(0);
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
    setInterval(() => {}, 1 << 30);
  } catch (error) {
    console.error("FAILED: " + error.message);
    try {
      await mongoose.disconnect();
    } catch {}
    if (child && !child.killed) child.kill();
    process.exitCode = 1;
  }
})();
