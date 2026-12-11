const path = require("node:path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

const root = path.resolve(__dirname, "..");
dotenv.config({
  path: path.join(root, `.env.${process.env.NODE_ENV || "development"}`),
});
dotenv.config({ path: path.join(root, ".env") });

const uri =
  process.env.MONGODB_URI ||
  "mongodb://127.0.0.1:27017/acadivo_school_crm";

function redactMongoUri(value) {
  return value.replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/gi, "$1[REDACTED]@");
}

function connectionErrorDetails(error) {
  const message = error instanceof Error ? error.message : String(error);
  const reason =
    error && typeof error === "object" ? error.reason : undefined;
  const servers = reason && typeof reason === "object" ? reason.servers : undefined;
  const serverErrors =
    servers instanceof Map
      ? Array.from(servers.values())
          .map((server) =>
            server && typeof server === "object" ? server.error : undefined,
          )
          .filter((serverError) => serverError instanceof Error)
          .map((serverError) => serverError.message)
      : [];
  const details = Array.from(new Set([message, ...serverErrors])).join(" | ");

  return redactMongoUri(details.split(uri).join(redactMongoUri(uri)));
}

function connectionErrorHint(error, details) {
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";
  const diagnostic = `${code} ${details}`.toLowerCase();
  const base =
    "Check MONGODB_URI, network access, and that the DB host is reachable.";

  if (diagnostic.includes("econnrefused"))
    return `${base} The host refused the connection; verify its port and firewall.`;
  if (/etimedout|timed out|timeout/.test(diagnostic))
    return `${base} The connection timed out; verify firewall rules and Atlas network access.`;
  if (/enotfound|eai_again|dns/.test(diagnostic))
    return `${base} The database hostname could not be resolved; verify the hostname and DNS.`;
  if (/authentication failed|auth failed|code\s*:?\s*18/.test(diagnostic))
    return `${base} Authentication failed; verify the username, password, and authentication database.`;

  return base;
}

async function main() {
  try {
    const connection = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(
      `[Database Check] Connected: ${connection.connection.host} (${connection.connection.name})`,
    );
  } catch (error) {
    const details = connectionErrorDetails(error);
    console.error(`[Database Check] Connection failed: ${details}`);
    console.error(`[Database Check] Hint: ${connectionErrorHint(error, details)}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("[Database Check] Cleanup failed:", connectionErrorDetails(error));
  process.exitCode = 1;
});
