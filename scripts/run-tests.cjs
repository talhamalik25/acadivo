const { spawn } = require("node:child_process");
const os = require("node:os");
const path = require("node:path");
const dotenv = require("dotenv");

process.env.NODE_ENV = "test";
process.env.HOME ||= os.homedir();
process.env.USER ||= process.env.USERNAME || "acadivo";
process.env.TMPDIR ||= os.tmpdir();

dotenv.config({ path: path.join(__dirname, "..", ".env.test") });
const uri = process.env.MONGODB_URI || "";
if (!/^mongodb:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$)/i.test(uri)) {
  console.error("Refusing to run the test suite: MONGODB_URI must be localhost/127.0.0.1.");
  process.exit(1);
}

const files = process.argv.slice(2);
const child = spawn("pnpm", ["exec", "tsx", "--test", ...files], {
  cwd: path.join(__dirname, ".."),
  stdio: "inherit",
  env: process.env,
  shell: true,
});
child.on("exit", (code) => process.exit(code || 0));
