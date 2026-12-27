const CompanyProjects = require("../models/Projects");
const { HttpError, validate } = require("../http");
const { companyProjectsSchema, idQuery } = require("../schemas");

exports.list = async () => ({ body: await CompanyProjects.find().sort({ _id: 1 }).lean() });

exports.save = async (req, res, { body }) => {
  const { _id, company, projects } = validate(companyProjectsSchema, body);

  if (_id) {
    const doc = await CompanyProjects.findByIdAndUpdate(
      _id,
      { $set: { company, projects } },
      { new: true, runValidators: true }
    );
    if (!doc) throw new HttpError(404, "Project company not found for update");
    return { status: 200, body: { message: "Projects saved", data: doc } };
  }

  if (await CompanyProjects.exists({ company })) {
    throw new HttpError(409, "A company with this name already exists");
  }
  const doc = await CompanyProjects.create({ company, projects });
  return { status: 201, body: { message: "Projects saved", data: doc } };
};

exports.remove = async (req, res, { query }) => {
  const { id } = validate(idQuery, query);
  const doc = await CompanyProjects.findByIdAndDelete(id);
  if (!doc) throw new HttpError(404, "Not found");
  return { body: { ok: true } };
};
