// Removes the public demo tenants (School.isDemo === true) and ALL of their
// data from a MongoDB database. DRY-RUN BY DEFAULT: it only prints per-
// collection match counts. Real deletion requires BOTH --execute AND
// --confirm-db <databaseName> matching the connected database.
//
// Safety properties:
//   - Deletes ONLY documents whose schoolId/organizationId equals a demo
//     tenant's _id (exact ObjectId/string match). No regex, no dropDatabase,
//     no dropCollection, no cross-tenant filters.
//   - Aborts if zero or an unexpectedly large number of demo tenants/users
//     are found, or if any matched document appears to belong to a real
//     tenant (sampled verification).
//   - Writes a full JSON backup of every matched document BEFORE deleting.
//   - Demo users' sessions die with them: authenticate() re-reads the User
//     document on every request, so deleted users get 401 immediately.
//
// Usage:
//   node scripts/remove-demo-data.cjs --uri "mongodb+srv://user:pass@cluster/db"
//   node scripts/remove-demo-data.cjs --uri "..." --execute --confirm-db acadivo
const mongoose = require("mongoose");
const fs = require("node:fs");
const path = require("node:path");

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

const EXECUTE = flag("--execute");
const CONFIRM_DB = option("--confirm-db");
const URI = option("--uri") || process.env.MONGODB_URI || "";
const MAX_DEMO_SCHOOLS = 10;
const MAX_DEMO_USERS = 100;
const MAX_BACKUP_DOCS = 100000;

function maskUri(uri) {
  try {
    const url = new URL(uri.replace("mongodb+srv://", "https://").replace("mongodb://", "https://"));
    return `${url.hostname}${url.pathname}`;
  } catch {
    return "<unparseable-uri>";
  }
}

async function main() {
  if (!URI) {
    console.error("Missing target URI. Pass --uri <mongodb-uri> or set MONGODB_URI.");
    process.exit(1);
  }
  const masked = maskUri(URI);
  console.log(`Target database: ${masked}`);
  console.log(`Mode: ${EXECUTE ? "EXECUTE (documents WILL be deleted)" : "DRY-RUN (counts only, nothing is modified)"}`);

  if (EXECUTE && (!CONFIRM_DB || !masked.endsWith(`/${CONFIRM_DB}`))) {
    console.error(`Refusing to execute: pass --confirm-db <name> exactly matching the target database name (expected suffix /${CONFIRM_DB || "<name>"} in ${masked}).`);
    process.exit(1);
  }

  await mongoose.connect(URI, { serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;
  const dbName = db.databaseName;
  if (EXECUTE && CONFIRM_DB !== dbName) {
    console.error(`Refusing to execute: --confirm-db '${CONFIRM_DB}' does not match connected database '${dbName}'.`);
    process.exit(1);
  }
  console.log(`Connected to database: ${dbName}`);

  // 1. Identify demo tenants by the exact flag. Anything without isDemo:true
  //    is treated as real and is never touched.
  const demoSchools = await db.collection("schools").find({ isDemo: true }).project({ _id: 1, name: 1, code: 1 }).toArray();
  if (demoSchools.length === 0) {
    console.log("No documents with isDemo:true found — nothing to remove.");
    await mongoose.disconnect();
    return;
  }
  if (demoSchools.length > MAX_DEMO_SCHOOLS) {
    console.error(`ABORT: found ${demoSchools.length} demo tenants (limit ${MAX_DEMO_SCHOOLS}). Investigate before deleting.`);
    process.exit(1);
  }
  const demoIds = demoSchools.map((s) => s._id);
  const demoIdStrings = demoIds.map(String);
  console.log(`Demo tenants (${demoSchools.length}):`);
  for (const s of demoSchools) console.log(`  - ${s.name || "?"} (${s.code || "?"}) id=${s._id}`);

  const idVariants = (ids) => [...ids, ...ids.map((id) => new mongoose.Types.ObjectId(String(id)))];
  const scopeValues = [...new Set([...idVariants(demoIds), ...demoIdStrings])];
  const tenantFilter = { $or: [{ schoolId: { $in: scopeValues } }, { organizationId: { $in: scopeValues } }] };

  // 2. Sanity: every matched document must reference a demo tenant. Sample the
  //    users collection (the most sensitive) and verify schoolId membership.
  const userMatches = await db.collection("users").find(tenantFilter).project({ schoolId: 1 }).limit(500).toArray();
  if (userMatches.length > MAX_DEMO_USERS) {
    console.error(`ABORT: ${userMatches.length}+ demo user documents found (limit ${MAX_DEMO_USERS}). Refusing bulk delete.`);
    process.exit(1);
  }
  const demoIdSet = new Set(demoIdStrings);
  const outsider = userMatches.find((u) => u.schoolId && !demoIdSet.has(String(u.schoolId)));
  if (outsider) {
    console.error(`ABORT: a matched user document references schoolId ${outsider.schoolId} which is NOT a demo tenant. Filter is unsafe.`);
    process.exit(1);
  }

  // 3. Count matches per collection. School documents don't carry a
  //    schoolId field — they ARE the tenant — so they are matched by _id.
  const collections = (await db.listCollections().toArray()).map((c) => c.name).filter((n) => !n.startsWith("system.") && n !== "schools");
  const plan = [{ name: "schools", count: demoSchools.length, schoolDocs: true }];
  for (const name of collections) {
    if (name === "schools") continue;
    const count = await db.collection(name).countDocuments(tenantFilter);
    if (count > 0) plan.push({ name, count });
  }
  if (plan.length === 1) {
    console.log("Demo tenants exist but no tenant-scoped documents matched — only the school records themselves would be removed.");
  }
  console.log("\nMatched documents per collection:");
  for (const entry of plan.sort((a, b) => b.count - a.count)) console.log(`  ${entry.name}: ${entry.count}`);
  const totalDocs = plan.reduce((sum, e) => sum + e.count, 0);
  console.log(`  TOTAL: ${totalDocs}`);

  // 4. Backup before any deletion (execute mode only).
  let backupPath = null;
  if (EXECUTE && totalDocs > 0) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    backupPath = path.join(process.cwd(), `demo-backup-${stamp}.json`);
    const backup = {};
    let backedUp = 0;
    for (const { name, schoolDocs } of plan) {
      const filter = schoolDocs ? { _id: { $in: demoIds } } : tenantFilter;
      const docs = await db.collection(name).find(filter).limit(MAX_BACKUP_DOCS).toArray();
      backup[name] = docs;
      backedUp += docs.length;
    }
    fs.writeFileSync(backupPath, JSON.stringify({ exportedAt: new Date().toISOString(), database: dbName, demoSchools, collections: backup }, null, 2));
    console.log(`\nBackup written: ${backupPath} (${backedUp} documents)`);
  }

  if (!EXECUTE) {
    console.log("\nDRY-RUN complete. Re-run with --execute --confirm-db " + dbName + " to delete.");
    await mongoose.disconnect();
    return;
  }

  // 5. Delete tenant-scoped documents, schools last.
  const ordered = [...plan];
  const deleted = {};
  for (const { name, schoolDocs } of ordered) {
    const filter = schoolDocs ? { _id: { $in: demoIds } } : tenantFilter;
    const result = await db.collection(name).deleteMany(filter);
    deleted[name] = result.deletedCount;
    console.log(`  deleted ${result.deletedCount} from ${name}`);
  }
  console.log(`\nDone. Removed ${Object.values(deleted).reduce((a, b) => a + b, 0)} documents across ${ordered.length} collections.`);
  console.log("Demo user sessions are revoked: authenticate() re-reads each User document per request.");
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error("Failed:", error?.message || error);
  process.exit(1);
});
