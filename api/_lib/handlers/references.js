const Reference = require("../models/References");
const { HttpError, validate } = require("../http");
const { referenceSchema, idQuery } = require("../schemas");

exports.list = async () => ({ body: await Reference.find().sort({ _id: -1 }).lean() });

exports.save = async (req, res, { body }) => {
  const { _id, ...data } = validate(referenceSchema, body);

  if (_id) {
    const doc = await Reference.findByIdAndUpdate(_id, { $set: data }, { new: true, runValidators: true });
    if (!doc) throw new HttpError(404, "Reference not found for update");
    return { status: 200, body: { message: "Reference saved", data: doc } };
  }
  const doc = await Reference.create(data);
  return { status: 201, body: { message: "Reference saved", data: doc } };
};

exports.remove = async (req, res, { query }) => {
  const { id } = validate(idQuery, query);
  const doc = await Reference.findByIdAndDelete(id);
  if (!doc) throw new HttpError(404, "Not found");
  return { body: { ok: true } };
};
