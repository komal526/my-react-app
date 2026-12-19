// LaunchBuilder v118 — every sidebar page has its own link: crecapo.tech/projects, /forms, /leads …
export const ROUTES = { pages: "dashboard", studio: "ai-studio", projects: "projects", templates: "all-templates", leads: "leads", finder: "lead-finder", followups: "follow-ups", whatsapp: "whatsapp", ads: "ad-launcher", forms: "forms", calendar: "calendar", lms: "courses", domains: "domains", integrations: "integrations", analytics: "analytics", pixels: "tracking-pixels", settings: "settings", admin: "manage" };   /* v232: the admin panel lives at /manage — /admin is the "set up your own builder" page */
const SLUG2V = Object.fromEntries(Object.entries(ROUTES).map(([v, s]) => [s, v]));
/* v213: WhatsApp has its own sub-pages: /whatsapp (dashboard), /whatsapp/inbox, /whatsapp/templates … */
export const WA_TABS = ["inbox", "flows", "templates", "campaigns", "follow-ups", "scores", "ai-agent", "connect"];
const SECT = new RegExp("/(" + Object.values(ROUTES).join("|") + ")(?:/(?:" + WA_TABS.join("|") + "))?/?$");
export const waTabFromUrl = () => { const m = (location.pathname + " " + location.hash).match(new RegExp("/whatsapp/(" + WA_TABS.join("|") + ")\\b")); return m ? m[1] : "dashboard"; };
/* the app's own folder, without the section name ("/forms" → "/") — use it to build preview / form / booking links */
export const appPath = () => location.pathname.replace(SECT, "/") || "/";
export const appUrl = () => location.origin + appPath();
/* which sidebar page the address points to (crecapo.tech/forms, or #/forms from the redirect file) */
export const viewFromUrl = () => {
  const m = location.pathname.match(SECT); if (m) return SLUG2V[m[1]];
  const h = location.hash.match(/^#\/([\w-]+)(?:\/[\w-]+)?\/?$/); if (h && SLUG2V[h[1]]) return SLUG2V[h[1]];
  return "pages";
};
export const urlForView = (v) => (v === "pages" || !ROUTES[v] ? appPath() : appPath().replace(/\/$/, "") + "/" + ROUTES[v]);
