// One-off: converts admin_authentication docs that still hold a plaintext `password`
// into a bcrypt `passwordHash` and removes the plaintext field. Idempotent.
// Usage: node scripts/migrate-admin-passwords.js      (reads MONGODB_URI from .env.local / .env)
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "..");
for (const f of [".env.local", ".env"]) {
  const p = path.join(root, f);
  if (fs.existsSync(p)) process.loadEnvFile(p);
}
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

(async () => {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DBNAME || "portfolio" });
  const col = mongoose.connection.collection("admin_authentication");
  const docs = await col.find({}).toArray();
  for (const d of docs) {
    const keys = Object.keys(d).filter((k) => k !== "_id").join(", ");
    const hasPlain = typeof d.password === "string" && d.password.length > 0;
    const hasHash = typeof d.passwordHash === "string" && d.passwordHash.startsWith("$2");
    if (hasPlain && !hasHash) {
      await col.updateOne(
        { _id: d._id },
        { $set: { passwordHash: bcrypt.hashSync(d.password, 12), updatedAt: new Date() }, $unset: { password: "" } }
      );
      console.log(`"${d.username}": hashed password -> passwordHash, plaintext removed`);
    } else if (hasHash && "password" in d) {
      await col.updateOne({ _id: d._id }, { $unset: { password: "" } });
      console.log(`"${d.username}": already had passwordHash, removed leftover plaintext`);
    } else if (hasHash) {
      console.log(`"${d.username}": already OK`);
    } else {
      console.log(`"${d.username}": NOT migrated - no usable password. Fields found: ${keys}`);
    }
  }
  if (!docs.length) console.log("collection is empty (check MONGODB_DBNAME)");
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
