// `pnpm dev:backend` entry point.
//
// In development it guarantees the isolated local MongoDB (scripts/dev-db.cjs,
// 127.0.0.1:27018 replica set "acadivoDemo") is running before starting the API,
// so one command is enough. It shuts that mongod down again on exit, but only
// if this process started it — an instance started via `pnpm dev:db` is left
// alone.
//
// Remote URIs stay refused by default. Setting ALLOW_REMOTE_DB=true opts in to
// the remote MONGODB_URI from .env (see src/server/config/env.ts), in which case
// no local mongod is managed here.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const dotenv = require("dotenv");

// Some sandboxes leave HOME/USER/TMPDIR unset, which makes the tsx runtime fail
// with `uv_os_get_passwd ENOMEM`. Providing them explicitly is the documented fix.
process.env.HOME ||= os.homedir();
process.env.USER ||= process.env.USERNAME || "acadivo";
process.env.TMPDIR ||= os.tmpdir();
process.env.NODE_ENV ||= "development";

const root = path.join(__dirname, "..");
const nodeEnv = process.env.NODE_ENV || "development";

const LOCAL_MONGO_URI = /^mongodb:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$)/i;
const truthy = (value) => /^(1|true|yes|on)$/i.test(String(value || "").trim());

const readEnvFile = (name) => {
  try {
    return dotenv.parse(fs.readFileSync(path.join(root, name)));
  } catch {
    return {};
  }
};

const redactMongoUri = (value) =>
  String(value).replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/gi, "$1[REDACTED]@");

// Mirror the precedence in src/server/config/env.ts so this script decides
// mongo management against the same URI the API will use:
// shell env > .env.<NODE_ENV> > .env, except ALLOW_REMOTE_DB=true in
// development lets .env's MONGODB_URI win over the local override.
const shellMongoUri = process.env.MONGODB_URI;
const envSpecific = readEnvFile(`.env.${nodeEnv}`);
const envFile = readEnvFile(".env");
const allowRemoteDb =
  nodeEnv === "development" &&
  truthy(process.env.ALLOW_REMOTE_DB ?? envSpecific.ALLOW_REMOTE_DB ?? envFile.ALLOW_REMOTE_DB);
const effectiveMongoUri =
  shellMongoUri ||
  (allowRemoteDb
    ? envFile.MONGODB_URI || envSpecific.MONGODB_URI
    : envSpecific.MONGODB_URI || envFile.MONGODB_URI) ||
  "mongodb://127.0.0.1:27017/acadivo_school_crm";

function killTree(child) {
  if (!child || child.killed) return;
  if (process.platform === "win32" && child.pid) {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill();
  }
}

(async () => {
  let mongo = null;
  try {
    const isLocal = LOCAL_MONGO_URI.test(effectiveMongoUri);
    if (nodeEnv === "development" && !isLocal && !allowRemoteDb) {
      console.error(
        `[dev] MONGODB_URI points at a remote database: ${redactMongoUri(effectiveMongoUri)}\n` +
          "[dev] Refusing to start the dev backend against remote data.\n" +
          "[dev] Use the isolated local URI (.env.development), or set ALLOW_REMOTE_DB=true to opt in.",
      );
      process.exit(1);
    }

    if (nodeEnv === "development" && isLocal) {
      // Only manage the mongod on the port this project owns (LOCAL_MONGO_PORT,
      // default 27018). A local URI on any other port is assumed to be the
      // developer's own MongoDB and is left alone.
      const portMatch = effectiveMongoUri.match(/^mongodb:\/\/[^/?#\s]+:(\d+)/);
      const uriPort = portMatch ? Number(portMatch[1]) : 27017;
      const managedPort = Number(process.env.LOCAL_MONGO_PORT || 27018);
      if (uriPort === managedPort) {
        const replicaSetMatch = effectiveMongoUri.match(/[?&]replicaSet=([^&]+)/);
        const { ensureLocalMongo } = require("./dev-db.cjs");
        mongo = await ensureLocalMongo({
          port: managedPort,
          setName: replicaSetMatch ? decodeURIComponent(replicaSetMatch[1]) : undefined,
        });
        console.log(
          `[dev] Local MongoDB ready on 127.0.0.1:${managedPort}` +
            (mongo.started ? " (started by dev:backend)" : " (already running)"),
        );
      }
    }
  } catch (error) {
    console.error(`[dev] Local database startup failed: ${error.message}`);
    process.exit(1);
  }

  const api = spawn("pnpm", ["exec", "tsx", "watch", "src/server/index.ts"], {
    cwd: root,
    stdio: "inherit",
    env: process.env,
    shell: process.platform === "win32",
  });

  let shuttingDown = false;
  const shutdown = (code) => {
    if (shuttingDown) return;
    shuttingDown = true;
    // Only stop mongod if this process started it.
    if (mongo && mongo.started && mongo.child && !mongo.child.killed) mongo.child.kill();
    killTree(api);
    process.exit(code ?? 0);
  };

  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));
  api.on("exit", (code) => shutdown(code ?? 0));
  api.on("error", (error) => {
    console.error(`[dev] Failed to start API: ${error.message}`);
    shutdown(1);
  });
})();
