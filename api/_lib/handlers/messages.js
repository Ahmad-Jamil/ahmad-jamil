const Message = require("../models/Messages");
const { rateLimit } = require("../ratelimit");
const { HttpError, validate } = require("../http");
const { messageSchema, idQuery } = require("../schemas");

exports.list = async () => ({ body: await Message.find().sort({ _id: -1 }).lean() });

exports.create = async (req, res, { body }) => {
  const rl = await rateLimit(req, "contact", 5, 60 * 60);
  if (!rl.ok) {
    res.setHeader("Retry-After", String(rl.retryAfter));
    throw new HttpError(429, "Too many messages. Please try again later.");
  }
  const { website, ...data } = validate(messageSchema, body);
  // Honeypot: bots fill hidden fields. Pretend success, store nothing.
  if (website) return { status: 201, body: { message: "Message saved" } };

  data.datetime = new Date().toISOString().slice(0, 19).replace("T", " ");
  await Message.create(data);
  return { status: 201, body: { message: "Message saved" } };
};

exports.remove = async (req, res, { query }) => {
  const { id } = validate(idQuery, query);
  const doc = await Message.findByIdAndDelete(id);
  if (!doc) throw new HttpError(404, "Message not found");
  return { body: { ok: true } };
};
