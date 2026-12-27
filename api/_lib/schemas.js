const { z } = require("zod");
const mongoose = require("mongoose");

const str = (max) => z.string().trim().max(max);
const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), "Invalid id");

const messageSchema = z.object({
  name: str(100).min(1, "Name is required"),
  message: str(2000).min(1, "Message is required"),
  website: z.string().max(200).optional(), // honeypot – must stay empty
});

const loginSchema = z.object({
  username: z.string().min(1).max(200),
  password: z.string().min(1).max(500),
});

const projectSchema = z.object({
  title: str(200).min(1, "Each project must have a title"),
  description: str(5000).default(""),
  tags: z.array(str(60)).max(50).default([]).transform((t) => t.filter(Boolean)),
  startDate: z.string().nullish().transform((v) => (v ? new Date(v) : null)),
  endDate: z.string().nullish().transform((v) => (v ? new Date(v) : null)),
});

const companyProjectsSchema = z.object({
  _id: objectId.optional(),
  company: str(200).min(1, "Company name is required"),
  projects: z.array(projectSchema).max(100),
});

const referenceSchema = z.object({
  _id: objectId.optional(),
  company: str(200).min(1, "company is required"),
  Manager: str(200).min(1, "Manager is required"),
  reference: str(10000).min(1, "reference is required"),
  skills: z.array(str(100)).max(100).default([]),
  keyPoints: z.array(str(1000)).max(100).default([]),
});

const resumeSchema = z.object({
  _id: objectId.optional(),
  phonePrefix: str(10).optional(),
  mobileNumber: str(30).optional(),
  email: str(200).optional(),
  country: str(100).optional(),
  city: str(100).optional(),
  aboutMe: str(5000).optional(),
  languages: z.array(z.object({ name: str(100), level: str(100) })).max(50).optional(),
  experiences: z
    .array(
      z.object({
        jobTitle: str(200),
        companyName: str(200),
        startDate: str(50),
        endDate: str(50),
        summary: str(5000),
      })
    )
    .max(100)
    .optional(),
  education: z.array(z.object({ university: str(200), degree: str(200), date: str(50) })).max(50).optional(),
  skills: z.array(z.object({ category: str(100), skills: z.array(str(100)).max(100) })).max(100).optional(),
  certificates: z.array(z.object({ name: str(200), date: str(50) })).max(100).optional(),
});

const idQuery = z.object({ id: objectId });

module.exports = {
  messageSchema,
  loginSchema,
  companyProjectsSchema,
  referenceSchema,
  resumeSchema,
  idQuery,
};
