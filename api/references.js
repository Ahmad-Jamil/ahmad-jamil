const { route } = require("./_lib/http");
const h = require("./_lib/handlers/references");

module.exports = route({
  GET: { handler: h.list, cache: true },
  POST: { handler: h.save, auth: true },
  DELETE: { handler: h.remove, auth: true },
});
