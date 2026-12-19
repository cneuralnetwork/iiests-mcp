#!/usr/bin/env node
// MCP server for the IIEST Shibpur website (https://www.iiests.ac.in).
// It reads the same JSON backend the site's own pages use, via the site's
// public proxy at /api/backend/<path>.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const SITE = "https://www.iiests.ac.in";
const API = `${SITE}/api/backend`;
const MAX_CHARS = 20000;
const TIMEOUT_MS = 30000;

const UPDATE_TYPES = {
  notifications: "Notices: Tender, Employment, Admission, Student, Faculty/Staff, Finance, General, Placement, CMS, Academic",
  e_notices: "E-notice board",
  institute_news: "Institute news",
  happening: "Happenings / events news",
  achievement: "Achievements (Faculty, Students, Institute)",
  res_highlights: "Research highlights",
  todays_talk: "Today's talk",
  dept_news_letter: "Departmental newsletters",
  updates: "Department updates (category = department name)",
  downloads: "Downloads: forms, documents, directories, finance",
  project: "Projects (Sponsored, Consultancy, ...)",
  patent: "Patents",
  publication: "Publications",
  lab: "Research and academic laboratories",
  teaching: "Teaching (UG / PG)",
  pstatrecord: "Placement statistics and records",
};

const Locale = z.enum(["en", "hi", "bn"]).default("en").describe("Language: en, hi or bn");

// ---------- helpers ----------

async function api(path, params = {}, locale = "en", base = API) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  qs.set("locale", locale);
  const url = `${base}/${path}?${qs}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "iiests-mcp/0.1", Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = null; }
  if (!res.ok || !body) {
    const msg = body?.message || text.slice(0, 200);
    throw new Error(`IIEST backend returned ${res.status} for ${path}: ${msg}`);
  }
  return body;
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", bull: "•" };

function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function absUrl(u) {
  if (!u) return u;
  if (/^https?:\/\//i.test(u)) return u;
  if (u.startsWith("//")) return "https:" + u;
  if (u.startsWith("/")) return SITE + u;
  return u;
}

// Rough HTML -> Markdown-ish text: keeps links, images, headings, lists and table rows.
function htmlToText(html) {
  if (!html) return "";
  let s = String(html);
  s = s.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, "");
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(/<img[^>]*?src=["']data:[^"']*["'][^>]*>/gi, "");
  s = s.replace(/<img[^>]*?alt=["']([^"']*)["'][^>]*?src=["']([^"']+)["'][^>]*>/gi, (_, alt, src) => ` ![${alt}](${absUrl(src)}) `);
  s = s.replace(/<img[^>]*?src=["']([^"']+)["'][^>]*>/gi, (_, src) => ` ![](${absUrl(src)}) `);
  s = s.replace(/<a\b[^>]*?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, inner) => {
    const t = inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const h = absUrl(decode(href));
    if (!t) return ` ${h} `;
    return ` [${t}](${h}) `;
  });
  s = s.replace(/<h([1-6])[^>]*>/gi, (_, n) => "\n\n" + "#".repeat(Number(n)) + " ");
  s = s.replace(/<\/h[1-6]>/gi, "\n\n");
  s = s.replace(/<li[^>]*>/gi, "\n- ");
  s = s.replace(/<\/(td|th)>/gi, " | ");
  s = s.replace(/<(br|hr)\s*\/?>/gi, "\n");
  s = s.replace(/<\/?(p|div|tr|table|ul|ol|section|article|center|blockquote)[^>]*>/gi, "\n");
  s = s.replace(/<[^>]+>/g, " ");
  s = decode(s);
  s = s.replace(/[ \t\u00a0]+/g, " ");
  s = s.split("\n").map((l) => l.trim()).join("\n");
  s = s.replace(/^#+ *$/gm, "");
  s = s.replace(/\n{3,}/g, "\n\n");
  return s.trim();
}

function pick(obj, locale) {
  if (obj == null) return "";
  if (typeof obj === "string") return obj;
  return obj[locale] || obj.en || Object.values(obj).find(Boolean) || "";
}

function clip(text) {
  if (text.length <= MAX_CHARS) return text;
  return text.slice(0, MAX_CHARS) + `\n\n…[truncated, ${text.length - MAX_CHARS} more characters]`;
}

function ok(text) {
  return { content: [{ type: "text", text: clip(text) }] };
}

function fail(err) {
  return { content: [{ type: "text", text: `Error: ${err.message || err}` }], isError: true };
}

function formatRecord(r, locale) {
  const title = r[`title_${locale}`] || r.title_en || r.title || "(untitled)";
  const desc = htmlToText(r[`description_${locale}`] || r.description_en || "");
  const date = r.display_date || (r.published_at || r.created_at || "").slice(0, 10);
  const kind = [r.type, r.sub_type].filter(Boolean).join(" / ");
  const lines = [`### ${title}`, `id: ${r.id} | date: ${date || "?"} | ${kind}`];
  if (r.authors_name) lines.push(`authors: ${r.authors_name}`);
  for (const k of ["journal_name", "conference_name", "publisher", "venue"]) if (r[k]) lines.push(`${k.replace("_", " ")}: ${r[k]}`);
  if (desc) lines.push(desc.length > 1500 ? desc.slice(0, 1500) + "…" : desc);
  const links = [];
  for (const f of r.all_files || []) if (f?.url) links.push(`${f.name || "File"}: ${f.url}`);
  for (const k of ["main_link", "external_url", "url"]) if (r[k] && !links.some((l) => l.includes(r[k]))) links.push(`link: ${absUrl(r[k])}`);
  if (links.length) lines.push(...links.map((l) => `- ${l}`));
  return lines.join("\n");
}

let menuCache = null;
async function getMenus() {
  if (menuCache && Date.now() - menuCache.t < 3600_000) return menuCache.data;
  const [main, side] = await Promise.all([api("menus"), api("menus/sidebar").catch(() => ({ data: [] }))]);
  menuCache = { t: Date.now(), data: { main: main.data || [], side: side.data || [] } };
  return menuCache.data;
}

function walkMenu(nodes, depth = 0, out = []) {
  for (const n of nodes || []) {
    let url = n.url ? n.url.replace(/^\//, "") : "";
    if (url && !/^https?:/.test(url)) url = `${SITE}/en/${url}`;
    out.push(`${"  ".repeat(depth)}- ${n.title}${url ? ` → ${url}` : ""}`);
    walkMenu(n.children, depth + 1, out);
  }
  return out;
}

function findGroup(nodes, title) {
  for (const n of nodes || []) {
    if (n.title?.toLowerCase() === title.toLowerCase()) return n;
    const f = findGroup(n.children, title);
    if (f) return f;
  }
  return null;
}

// Turn a URL or path into a backend content slug.
function toSlug(input) {
  let s = input.trim();
  s = s.replace(/^https?:\/\/(www\.)?iiests\.ac\.in/i, "");
  s = s.replace(/[?#].*$/, "");
  s = s.replace(/^\/+|\/+$/g, "");
  s = s.replace(/^(en|hi|bn)\//, "");
  s = s.replace(/^content\//, "");
  return s;
}

// ---------- server ----------

const server = new McpServer({ name: "iiests", version: "0.1.0" });

server.registerTool(
  "list_updates",
  {
    title: "List IIEST notices, news and records",
    description:
      "Search and page through the IIEST Shibpur updates database (the site's 'Updates' / notice boards). " +
      "Use type to pick a board and category to filter within it (e.g. type=notifications, category=Tender). " +
      "Searching with `search` is slow (~10 s) and needs a `type`. Types:\n" +
      Object.entries(UPDATE_TYPES).map(([k, v]) => `- ${k}: ${v}`).join("\n"),
    inputSchema: {
      type: z.string().describe("Board/type, e.g. notifications, institute_news, achievement, downloads, project, patent"),
      category: z.string().optional().describe("Sub-category within the type, e.g. Tender, Employment, Admission, Student. The response lists the valid categories with counts."),
      search: z.string().optional().describe("Keyword to search titles for"),
      year: z.number().int().optional().describe("Restrict to a year, e.g. 2026"),
      page: z.number().int().min(1).default(1),
      limit: z.number().int().min(1).max(50).default(10),
      locale: Locale,
    },
  },
  async ({ type, category, search, year, page, limit, locale }) => {
    try {
      const d = await api("announcements_all", { type, sub_type: category, search, year, page, limit }, locale);
      const p = d.pagination || {};
      const recs = d.data || d.records || [];
      const head = [
        `IIEST updates — type: ${type}${category ? `, category: ${category}` : ""}${search ? `, search: "${search}"` : ""}${year ? `, year: ${year}` : ""}`,
        `Page ${p.current_page ?? page} of ${p.last_page ?? "?"} (${p.total ?? recs.length} records total)`,
      ];
      if (d.types?.length) head.push(`Categories: ${d.types.map((t) => `${t.type} (${t.total})`).join(", ")}`);
      if (d.years?.length) head.push(`Years: ${d.years.map((y) => `${y.year} (${y.total})`).join(", ")}`);
      const body = recs.length ? recs.map((r) => formatRecord(r, locale)).join("\n\n") : "No records found.";
      return ok(head.join("\n") + "\n\n" + body);
    } catch (e) { return fail(e); }
  },
);

server.registerTool(
  "latest_announcements",
  {
    title: "Latest IIEST announcements",
    description: "The newest items across the site (what the homepage ticker shows), optionally for one type such as notifications or updates.",
    inputSchema: {
      type: z.string().optional().describe("Optional type filter, e.g. notifications"),
      limit: z.number().int().min(1).max(50).default(15),
      locale: Locale,
    },
  },
  async ({ type, limit, locale }) => {
    try {
      const d = await api("announcements", { type, limit }, locale);
      const recs = d.records || d.data || [];
      return ok(recs.length ? recs.map((r) => formatRecord(r, locale)).join("\n\n") : "No announcements.");
    } catch (e) { return fail(e); }
  },
);

server.registerTool(
  "get_page",
  {
    title: "Read an IIEST web page",
    description:
      "Read a content page of www.iiests.ac.in as text: e.g. director, registrar, institutehistory, missionvision, ugadmission, " +
      "feesstruc, hallresidence, howreach, library, or a department/school slug like computerscience, civil, vlsi. " +
      "Accepts a slug, a path like /en/content/library, or a full URL. Departments have sections (Faculty Members, " +
      "Staff Members, Research Areas, Laboratory, Projects, ...): pass `section` by name or id; the reply lists them.",
    inputSchema: {
      page: z.string().describe("Slug, path or URL of the page"),
      section: z.string().optional().describe("Section name (e.g. 'Faculty Members') or numeric id, for department-style pages"),
      locale: Locale,
    },
  },
  async ({ page, section, locale }) => {
    try {
      const slug = toSlug(page);
      if (!slug) throw new Error("Empty page slug");
      let d;
      try {
        d = await api(`content/${slug}`, {}, locale);
      } catch (e) {
        if (/ 50[24] /.test(e.message)) throw new Error(`Page "${slug}" was not found (or the IIEST backend timed out). Use get_site_menu or list_departments to find valid page slugs.`);
        throw e;
      }
      if (!d.page || !pick(d.page.title, "en")) {
        throw new Error(`No page "${slug}" on www.iiests.ac.in. Use get_site_menu or list_departments to find valid page slugs.`);
      }
      const menus = d.left_menus || [];
      let sectionName = null;
      if (section) {
        const want = section.trim().toLowerCase();
        const m = menus.find((x) => String(x.id) === want) ||
          menus.find((x) => pick(x.text, "en").toLowerCase() === want) ||
          menus.find((x) => pick(x.text, "en").toLowerCase().includes(want));
        if (!m) throw new Error(`No section "${section}". Available: ${menus.map((x) => `${pick(x.text, "en")} (${x.id})`).join(", ") || "none"}`);
        sectionName = pick(m.text, locale);
        d = await api(`content/${slug}`, { leftMenu: m.id }, locale);
      }
      const p = d.page || {};
      const out = [`# ${pick(p.title, locale)}${sectionName ? ` — ${sectionName}` : ""}`, `URL: ${SITE}/${locale}/${p.slug || slug}`];
      if (d.updated_at) out.push(`Last updated: ${String(d.updated_at).slice(0, 10)}`);
      out.push("", htmlToText(pick(p.sections, locale)) || "(no text on this page)");
      if (menus.length) out.push("", "## Sections", ...menus.map((m) => `- ${pick(m.text, locale)} (id ${m.id})`));
      const ups = Array.isArray(d.updates) ? d.updates : [];
      if (ups.length) {
        out.push("", "## Recent updates on this page");
        for (const u of ups.slice(0, 10)) {
          const desc = htmlToText(pick(u.description, locale));
          out.push(`- ${String(u.published_at || u.created_at || "").slice(0, 10)} — ${pick(u.title, locale)}${desc ? `: ${desc.slice(0, 300)}` : ""}`);
        }
      }
      return ok(out.join("\n"));
    } catch (e) { return fail(e); }
  },
);

server.registerTool(
  "list_departments",
  {
    title: "List IIEST departments, schools, centres and cells",
    description: "Lists academic units with the slug to pass to get_page.",
    inputSchema: {},
  },
  async () => {
    try {
      const { main } = await getMenus();
      const out = [];
      for (const g of ["Departments", "Schools", "Centers", "Cells"]) {
        const n = findGroup(main, g);
        if (!n) continue;
        out.push(`## ${g}`);
        for (const c of n.children || []) {
          const url = c.url || "";
          out.push(/^https?:/.test(url) ? `- ${c.title} → ${url}` : `- ${c.title} — slug: ${toSlug(url)}`);
        }
        out.push("");
      }
      return ok(out.join("\n") || "No departments found in the menu.");
    } catch (e) { return fail(e); }
  },
);

server.registerTool(
  "get_faculty_profile",
  {
    title: "IIEST faculty profile",
    description:
      "Profile of one faculty member by numeric id (the number in https://www.iiests.ac.in/en/faculty/<id>; a department's " +
      "'Faculty Members' section links to these). Returns contact details as published on the site and the About section; " +
      "pass `section` (e.g. Publications, Projects, Scholars, Research Area, Awards, Teaching) for another tab, or 'all'.",
    inputSchema: {
      id: z.number().int().positive(),
      section: z.string().optional().describe("Profile tab name, or 'all'. Default: About"),
      locale: Locale,
    },
  },
  async ({ id, section, locale }) => {
    try {
      const d = await api(`faculty/${id}`, {}, locale, `${SITE}/api`);
      const f = d.faculty;
      if (!f) throw new Error(`No faculty member with id ${id}`);
      const loc = (o, k) => o[`${k}_${locale}`] || o[`${k}_en`] || "";
      const out = [`# ${loc(f, "name")}`];
      const desig = f.designation && (loc(f.designation, "title") || pick(f.designation.title || f.designation.name, locale));
      const dept = f.department && (loc(f.department, "title") || pick(f.department.title, locale));
      if (desig) out.push(`Designation: ${desig}`);
      if (dept) out.push(`Department: ${dept}`);
      if (f.official_email) out.push(`Email: ${f.official_email}${f.alternate_email ? `, ${f.alternate_email}` : ""}`);
      if (f.voip) out.push(`Phone: ${f.voip}`);
      if (f.photo) out.push(`Photo: ${f.photo}`);
      out.push(`Profile: ${SITE}/${locale}/faculty/${id}`);
      const pages = d.pages || [];
      out.push(`Sections: ${pages.map((p) => loc(p, "title")).join(", ")}`);
      const want = (section || "About").trim().toLowerCase();
      const chosen = want === "all" ? pages : pages.filter((p) => loc(p, "title").toLowerCase() === want || p.title_en?.toLowerCase().includes(want));
      if (!chosen.length) throw new Error(`No section "${section}". Available: ${pages.map((p) => p.title_en).join(", ")}`);
      if (want === "about" || want === "all") {
        const bio = htmlToText(loc(f, "bio"));
        if (bio) out.push("", "## Bio", bio);
      }
      for (const p of chosen) {
        const txt = htmlToText(loc(p, "sections"));
        out.push("", `## ${loc(p, "title")}`, txt || "(empty)");
      }
      return ok(out.join("\n"));
    } catch (e) { return fail(e); }
  },
);

server.registerTool(
  "list_events",
  {
    title: "IIEST events",
    description: "Upcoming and recent events at IIEST Shibpur. Pass an id to get one event's full details.",
    inputSchema: { id: z.number().int().positive().optional(), locale: Locale },
  },
  async ({ id, locale }) => {
    try {
      const fmt = (e, full) => {
        const lines = [`### ${e[`title_${locale}`] || e.title_en || e.title}`, `id: ${e.id}`];
        if (e.datefrom || e.dateto) lines.push(`dates: ${e.datefrom || "?"}${e.dateto && e.dateto !== e.datefrom ? ` to ${e.dateto}` : ""}`);
        for (const k of ["venue", "type", "author"]) if (e[k] && !/^\d+$/.test(String(e[k]))) lines.push(`${k}: ${e[k]}`);
        const desc = htmlToText(e[`details_${locale}`] || e.details_en || e[`description_${locale}`] || e.description_en || "");
        if (desc) lines.push(full ? desc : desc.slice(0, 400) + (desc.length > 400 ? "…" : ""));
        for (const k of ["image_url", "file1_url", "file2_url", "file3_url"]) if (typeof e[k] === "string" && e[k]) lines.push(`${k.replace("_url", "")}: ${absUrl(e[k])}`);
        return lines.join("\n");
      };
      if (id) {
        const d = await api(`events/${id}`, {}, locale);
        return ok(fmt(d.data || {}, true));
      }
      const d = await api("events", {}, locale);
      const list = d.data || [];
      return ok(list.length ? list.map((e) => fmt(e, false)).join("\n\n") : "No events listed.");
    } catch (e) { return fail(e); }
  },
);

server.registerTool(
  "get_site_menu",
  {
    title: "IIEST site navigation",
    description: "The full navigation menu of www.iiests.ac.in with links: a map of what the site has (admissions, programs, people, facilities, notice boards...).",
    inputSchema: {},
  },
  async () => {
    try {
      const { main, side } = await getMenus();
      const out = ["## Main menu", ...walkMenu(main)];
      if (side.length) out.push("", "## Sidebar menu", ...walkMenu(side));
      return ok(out.join("\n"));
    } catch (e) { return fail(e); }
  },
);

server.registerTool(
  "list_videos",
  {
    title: "IIEST video highlights",
    description: "Video highlights from the IIEST homepage (YouTube links).",
    inputSchema: {},
  },
  async () => {
    try {
      const d = await api("video-highlights");
      const list = d.data || [];
      return ok(list.map((v) => `- ${v.title} — ${v.link}`).join("\n") || "No videos.");
    } catch (e) { return fail(e); }
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
