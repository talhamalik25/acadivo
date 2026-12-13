// Acadivo database backup — exports every collection to JSON (EJSON preserves
// ObjectId/Date types). READ-ONLY against the database: it never writes back.
//
// Usage:
//   node scripts/backup-db.cjs                 # uses MONGODB_URI from .env.<NODE_ENV>/.env
//   MONGODB_URI=mongodb://... node scripts/backup-db.cjs
//
// Output: backups/acadivo-YYYYMMDD-HHMMSS/<collection>.json + manifest.json
// Restore with: node scripts/restore-db.cjs backups/acadivo-YYYYMMDD-HHMMSS <target-db-name>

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

// Refuse to guess: backups of a remote cluster are allowed, but say so loudly.
const isLocal = /localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]/.test(uri);
if (!isLocal) {
  console.log(`[backup] NOTE: target is a REMOTE cluster (${uri.replace(/\/\/[^@/]*@/, "//[credentials]@").replace(/\?.*/, "")}).`);
}

async function main() {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const outDir = path.join(process.cwd(), "backups", `acadivo-${stamp}`);
  fs.mkdirSync(outDir, { recursive: true });

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 15000 });
  await client.connect();
  try {
    const db = client.db();
    const collections = await db.listCollections().toArray();
    const manifest = { createdAt: new Date().toISOString(), database: db.databaseName, collections: {} };

    for (const { name } of collections) {
      if (name.startsWith("system.")) continue;
      const docs = await db.collection(name).find({}).toArray();
      const file = path.join(outDir, `${name}.json`);
      fs.writeFileSync(file, EJSON.stringify(docs, null, 0));
      manifest.collections[name] = docs.length;
      console.log(`[backup] ${name}: ${docs.length} documents`);
    }

    fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
    const total = Object.values(manifest.collections).reduce((a, b) => a + b, 0);
    console.log(`[backup] Done: ${total} documents across ${Object.keys(manifest.collections).length} collections -> ${outDir}`);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("[backup] FAILED:", err.message);
  process.exit(1);
});
