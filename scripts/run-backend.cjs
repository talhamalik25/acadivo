const { spawn } = require("node:child_process");
const os = require("node:os");
const path = require("node:path");

// Some sandboxes leave HOME/USER/TMPDIR unset, which makes the tsx runtime fail
// with `uv_os_get_passwd ENOMEM`. Providing them explicitly is the documented fix.
process.env.HOME ||= os.homedir();
process.env.USER ||= process.env.USERNAME || "acadivo";
process.env.TMPDIR ||= os.tmpdir();
process.env.NODE_ENV ||= "development";

const root = path.join(__dirname, "..");

function run(command, args, { capture = false } = {}) {
  return new Promise((resolve) => {
    const isWin = process.platform === "win32";
    const resolvedCmd =
      command === "node"
        ? process.execPath
        : isWin && command === "pnpm"
          ? "cmd.exe"
          : command;
    const resolvedArgs =
      isWin && command === "pnpm" ? ["/d", "/s", "/c", "pnpm", ...args] : args;

    const child = spawn(resolvedCmd, resolvedArgs, {
      cwd: root,
      stdio: capture ? ["inherit", "pipe", "pipe"] : "inherit",
      env: process.env,
      shell: false,
    });
    let output = "";
    if (capture) {
      const tee = (stream, target) =>
        stream.on("data", (chunk) => {
          output += chunk.toString();
          target.write(chunk);
        });
      tee(child.stdout, process.stdout);
      tee(child.stderr, process.stderr);
    }
    child.on("exit", (code, signal) => resolve({ code, signal, output }));
    child.on("error", (error) => resolve({ code: 1, error, output }));
  });
}

// Only the tsx startup/runtime failure is recoverable with a build step. Any
// other non-zero exit is a real application error and must surface unchanged.
const TSX_RUNTIME_FAILURE =
  /uv_os_get_passwd|ENOMEM|Cannot find module ['"]tsx['"]|tsx: not found|'tsx' is not recognized|spawn .*tsx.* ENOENT/i;

(async () => {
  const tsx = await run("pnpm", ["exec", "tsx", "src/server/index.ts"], { capture: true });
  if (tsx.code === 0) process.exit(0);

  if (!TSX_RUNTIME_FAILURE.test(tsx.output)) {
    // The API started and then exited for a real reason (e.g. EADDRINUSE, config
    // error). Do not mask it with a rebuild — surface the original exit code.
    process.exit(tsx.code || 1);
  }

  console.error(
    "[backend] tsx runtime failed to start (uv_os_get_passwd ENOMEM). " +
      "Compiling with esbuild and running plain node instead.",
  );
  const built = await run("node", ["scripts/build-backend.cjs"]);
  if (built.code !== 0) process.exit(built.code || 1);
  const nodeRun = await run("node", ["dist/server.cjs"]);
  process.exit(nodeRun.code || 0);
})();
