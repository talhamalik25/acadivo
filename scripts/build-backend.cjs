const esbuild = require("esbuild");
const path = require("node:path");

esbuild
  .build({
    absWorkingDir: path.join(__dirname, ".."),
    entryPoints: ["src/server/index.ts"],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile: "dist/server.cjs",
    sourcemap: false,
    logLevel: "info",
    packages: "external",
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
