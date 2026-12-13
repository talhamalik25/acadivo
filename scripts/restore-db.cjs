// Acadivo database restore — imports a backup directory produced by
// scripts/backup-db.cjs into a TARGET database. It never drops or deletes
// existing data: documents are upserted by _id (existing docs with the same
// _id are replaced, everything else is kept).
//
// Usage:
//   node scripts/restore-db.cjs <backup-dir> <target-db-name> [--yes]
//
// Example (restore a local backup into a scratch database for verification):
//   node scripts/restore-db.cjs backups/acadivo-2026-01-01T00-00-00 acadivo_restore_test --yes
//
// The target database name must be typed explicitly. There is no default and
// no way to restore "in place" by accident: pass the SAME name as the source
// only when you really mean it.

const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const { MongoClient, BSON } = require("mongodb");
const { EJSON } = BSON;

const nodeEnv = process.env.NODE_ENV || "development";
dotenv.config({ path: `.env.${nodeEnv}` });
dotenv.config();

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI is not set.");
  process.exit(1);
}

async function main() {
  const [backupDir, targetDb, ...flags] = process.argv.slice(2);
  if (!backupDir || !targetDb) {
    console.error("Usage: node scripts/restore-db.cjs <backup-dir> <target-db-name> [--yes]");
    process.exit(1);
  }
  if (!/^[A-Za-z0-9_-]{2,63}$/.test(targetDb)) {
    console.error("Target database name may only contain letters, digits, '_' and '-'.");
    process.exit(1);
  }
  const manifestPath = path.join(backupDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    console.error(`No manifest.json found in ${backupDir} — not a valid backup directory.`);
    process.exit(1);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  // Same cluster/credentials as MONGODB_URI; client.db() selects the target
  // database, so replica-set and TLS options in the URI are preserved.
  const targetUri = uri;

  console.log(`[restore] Backup:    ${manifest.createdAt} from db "${manifest.database}"`);
  console.log(`[restore] Target:    db "${targetDb}" on the MONGODB_URI cluster`);
  console.log(`[restore] Upsert-by-_id only; nothing is dropped or deleted.`);

  if (!flags.includes("--yes")) {
    const readline = require("readline").createInterface({ input: process.stdin, output: process.stdout });
    const answer = await new Promise((resolve) => readline.question(`Type "${targetDb}" to confirm restore target: `, resolve));
    readline.close();
    if (answer.trim() !== targetDb) {
      console.error("Confirmation did not match. Aborted.");
      process.exit(1);
    }
  }

  const client = new MongoClient(targetUri, { serverSelectionTimeoutMS: 15000 });
  await client.connect();
  try {
    const db = client.db(targetDb);
    let restored = 0;
    for (const [collection, expected] of Object.entries(manifest.collections)) {
      const file = path.join(backupDir, `${collection}.json`);
      if (!fs.existsSync(file)) {
        console.warn(`[restore] SKIP ${collection}: file missing`);
        continue;
      }
      const docs = EJSON.parse(fs.readFileSync(file, "utf8"));
      if (!Array.isArray(docs) || docs.length === 0) continue;
      // Chunked upserts keep memory bounded on large collections.
      const col = db.collection(collection);
      for (let i = 0; i < docs.length; i += 500) {
        const ops = docs.slice(i, i + 500).map((doc) => ({
          replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true },
        }));
        await col.bulkWrite(ops, { ordered: false });
      }
      restored += docs.length;
      console.log(`[restore] ${collection}: ${docs.length} documents (expected ${expected})`);
    }
    console.log(`[restore] Done: ${restored} documents restored into "${targetDb}".`);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("[restore] FAILED:", err.message);
  process.exit(1);
});
