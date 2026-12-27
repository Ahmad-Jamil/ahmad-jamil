const { route } = require("./_lib/http");
const h = require("./_lib/handlers/messages");

module.exports = route({
  GET: { handler: h.list, auth: true },
  POST: { handler: h.create },
  DELETE: { handler: h.remove, auth: true },
});
