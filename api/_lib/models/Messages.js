const mongoose = require("mongoose");

const MessageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    // Kept for backwards compatibility with existing documents / admin view.
    datetime: String,
  },
  { collection: "messages", timestamps: true }
);

module.exports = mongoose.models.Message || mongoose.model("Message", MessageSchema);
