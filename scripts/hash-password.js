// Usage: node scripts/hash-password.js 'your-new-password'
// Prints a bcrypt hash to store as `passwordHash` in the admin_authentication collection.
const bcrypt = require("bcryptjs");
const pw = process.argv[2];
if (!pw || pw.length < 12) {
  console.error("Provide a password of at least 12 characters: node scripts/hash-password.js '<password>'");
  process.exit(1);
}
console.log(bcrypt.hashSync(pw, 12));
