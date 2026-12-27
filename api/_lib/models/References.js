const mongoose = require("mongoose");

const ReferenceSchema = new mongoose.Schema(
  {
    company: { type: String, trim: true },
    Manager: { type: String, trim: true },
    reference: { type: String, trim: true },
    skills: [String],
    keyPoints: [String],
  },
  { collection: "references" }
);

module.exports = mongoose.models.Reference || mongoose.model("Reference", ReferenceSchema);
