// POST   /api/auth → login (sets HttpOnly cookie)
// GET    /api/auth → { authenticated }
// DELETE /api/auth → logout
const { route } = require("./_lib/http");
const h = require("./_lib/handlers/auth");

module.exports = route({
  POST: { handler: h.login, needsDb: false },
  GET: { handler: h.session, needsDb: false },
  DELETE: { handler: h.logout, needsDb: false },
});
