// LaunchBuilder v134 — "Login as" (admin opens a client's account in a new tab).
// That tab keeps the client's login to itself (sessionStorage), so the admin's own tabs stay logged in as the admin.
// Loaded before anything else (see main.jsx).
const KEYS = new Set(["lb_session", "lb_supa_session"]);
let on = false, tok = null, rawRemove = null;
try {
  const m = location.hash.match(/^#\/lb-as\/([\w-]{10,200})/);
  if (m) { tok = m[1]; sessionStorage.setItem("lb_as", "1"); KEYS.forEach((k) => sessionStorage.removeItem(k)); history.replaceState(null, "", location.pathname + location.search); }
  on = sessionStorage.getItem("lb_as") === "1";
} catch { on = false; }
if (on) {
  const P = Storage.prototype, g = P.getItem, s = P.setItem, r = P.removeItem;
  const pick = (st, k) => (st === window.localStorage && KEYS.has(k) ? window.sessionStorage : st);
  P.getItem = function (k) { return g.call(pick(this, k), k); };
  P.setItem = function (k, v) { return s.call(pick(this, k), k, v); };
  /* cloud.js clears a leftover sessionStorage copy right after saving the login — in this tab that copy IS the login, so keep it */
  P.removeItem = function (k) { if (this === window.sessionStorage && KEYS.has(k)) return; return r.call(pick(this, k), k); };
  rawRemove = r;
}
export const asOn = () => on;
export const asToken = () => tok;
export const asExit = () => {
  try { ["lb_as", ...KEYS].forEach((k) => (rawRemove || Storage.prototype.removeItem).call(window.sessionStorage, k)); } catch { /* ignore */ }
  window.close(); setTimeout(() => { location.href = location.pathname; }, 150);   /* if the tab can't close itself */
};
