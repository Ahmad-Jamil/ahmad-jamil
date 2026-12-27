const { route } = require("./_lib/http");
const h = require("./_lib/handlers/resume");

module.exports = route({
  GET: { handler: h.get, cache: true },
  POST: { handler: h.save, auth: true },
});
