const mongoose = require("mongoose");
const Resume = require("../models/Resume");
const { HttpError, validate } = require("../http");
const { resumeSchema } = require("../schemas");

const hasNonEmptySkills = (doc) =>
  Array.isArray(doc?.skills) &&
  doc.skills.some((entry) => {
    if (!entry || typeof entry !== "object") return false;
    if (Array.isArray(entry.skills) && entry.skills.length > 0) return true;
    return Object.keys(entry).some(
      (key) => key !== "_id" && key !== "category" && Array.isArray(entry[key]) && entry[key].length > 0
    );
  });

exports.get = async (req, res, { query }) => {
  const forcedId = query.resumeId || process.env.RESUME_DOCUMENT_ID;
  if (forcedId) {
    if (!mongoose.isValidObjectId(forcedId)) throw new HttpError(400, "Invalid resumeId");
    const doc = await Resume.findById(forcedId).lean();
    if (doc) return { body: doc };
  }
  // Fallback: newest resume that actually has skills (bounded scan).
  const resumes = await Resume.find().sort({ _id: -1 }).limit(20).lean();
  return { body: resumes.find(hasNonEmptySkills) || resumes[0] || {} };
};

exports.save = async (req, res, { body }) => {
  const { _id, ...data } = validate(resumeSchema, body);
  if (_id) {
    const doc = await Resume.findByIdAndUpdate(_id, { $set: data }, { new: true, runValidators: true });
    if (!doc) throw new HttpError(404, "Resume not found for update");
    return { status: 200, body: { message: "Resume saved", data: doc } };
  }
  const doc = await Resume.create(data);
  return { status: 201, body: { message: "Resume saved", data: doc } };
};
