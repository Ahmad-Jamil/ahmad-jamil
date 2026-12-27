const mongoose = require("mongoose");

// One document per admin: { username, passwordHash } where passwordHash is a bcrypt hash
// (generate with `npm run hash-password -- '<password>'`). Never store plaintext.
const AdminAuthenticationSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { collection: "admin_authentication", timestamps: true }
);

module.exports =
  mongoose.models.AdminAuthentication || mongoose.model("AdminAuthentication", AdminAuthenticationSchema);
