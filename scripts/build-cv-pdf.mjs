/**
 * Builds the CV PDFs in public/ from the same registry the site renders (src/lib/cv-data.ts and
 * src/lib/site.ts), so the PDFs handed to recruiters can never drift from the published CV.
 *
 *   npm run cv:pdf
 *
 * Type stripping lets Node import the .ts sources directly; the "@/" alias is rewritten to a relative
 * path in a scratch copy first. Chrome prints the page, so the layout is ordinary print CSS.
 */
import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, dirname} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const LOCALES = [
  {
    locale: "en",
    out: "Mostafa_Omar_CV_EN.pdf",
    lang: "en",
    name: "Mostafa Omar",
    where: "Cairo, Egypt · Remote",
    facts: ["30+ production apps", "200K+ downloads", "Native iOS/Android integration", "BLE", "WebRTC"],
    years: (n) => `${n} years`,
    h: {summary: "Summary", skills: "Skills", experience: "Experience", projects: "Selected projects", education: "Education", languages: "Languages"}
  },
  {
    locale: "ru",
    out: "Mostafa_Omar_CV_RU.pdf",
    lang: "ru",
    name: "Мустафа Омар",
    where: "Каир, Египет · Удалённо",
    facts: ["30+ приложений в продакшене", "200K+ загрузок", "Нативные интеграции iOS/Android", "BLE", "WebRTC"],
    years: (n) => `${n} лет опыта`,
    h: {summary: "О себе", skills: "Навыки", experience: "Опыт работы", projects: "Избранные проекты", education: "Образование", languages: "Языки"}
  }
];

/** Node cannot resolve the "@/" alias, so import from a scratch copy that uses relative paths. */
function loadSources() {
  const dir = mkdtempSync(join(tmpdir(), "cv-pdf-"));
  for (const [from, to] of [
    ["src/lib/cv-data.ts", "cv-data.ts"],
    ["src/lib/site.ts", "site.ts"],
    ["src/i18n/routing.ts", "routing.ts"]
  ]) {
    writeFileSync(join(dir, to), readFileSync(join(ROOT, from), "utf8").replaceAll("@/i18n/routing", "./routing.ts"));
  }
  return dir;
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const li = (items) => `<ul>${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;

function projectLinks(p) {
  const links = [];
  if (p.appStoreUrl) links.push(`<a href="${esc(p.appStoreUrl)}">App Store</a>`);
  if (p.playUrl) links.push(`<a href="${esc(p.playUrl)}">Google Play</a>`);
  if (p.siteUrl) links.push(`<a href="${esc(p.siteUrl)}">${esc(p.siteLabel ?? "Link")}</a>`);
  if (!links.length && p.badge) return ` <span class="muted">(${esc(p.badge)})</span>`;
  return links.length ? ` ${links.join(" · ")}` : "";
}

function buildHtml(cv, site, L) {
  const phones = [site.PHONE, site.PHONE_ALT].filter(Boolean).join(" · ");
  const years = cv.stats.find((s) => /Years|Лет/i.test(s.label))?.value ?? "";
  const headline = [site.JOB_TITLE[L.locale], L.years(years), ...L.facts].filter(Boolean).join(" · ");

  return `<!DOCTYPE html>
<html lang="${L.lang}"><head><meta charset="utf-8"><title>${esc(L.name)} — CV</title><style>
  @page { size: A4; margin: 16mm 14mm 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 10.5pt/1.5 -apple-system, "Helvetica Neue", Arial, sans-serif; color: #1a1a1a; }
  h1 { font: 600 27pt/1.1 "Iowan Old Style", Palatino, Georgia, serif; margin: 0 0 7pt; letter-spacing: -0.3pt; }
  h2 { font: 500 14pt/1.2 "Iowan Old Style", Palatino, Georgia, serif; margin: 17pt 0 7pt; padding-bottom: 3pt;
       border-bottom: 0.6pt solid #d8d8d8; break-after: avoid; }
  h3 { font-size: 10.5pt; font-weight: 700; margin: 10pt 0 2pt; break-after: avoid; }
  p { margin: 0 0 5pt; }
  a { color: #1558b0; text-decoration: none; }
  ul { margin: 3pt 0 0; padding-left: 14pt; }
  li { margin-bottom: 2.5pt; }
  .lede { margin-bottom: 4pt; font-weight: 600; }
  .meta { color: #3d3d3d; margin-bottom: 2pt; }
  .muted { color: #6b6b6b; }
  .role { color: #3d3d3d; font-weight: 400; }
  .entry { break-inside: avoid; }
  .skills { margin: 0; }
  .skills div { margin-bottom: 3.5pt; }
</style></head><body>

<h1>${esc(L.name)}</h1>
<p class="lede">${esc(headline)}</p>
<p class="meta">${esc(L.where)} · <a href="mailto:${esc(site.EMAIL)}">${esc(site.EMAIL)}</a> · ${esc(phones)}</p>
<p class="meta"><a href="${esc(site.CANONICAL_ORIGIN)}">${esc(site.CANONICAL_ORIGIN.replace("https://", ""))}</a>
 · <a href="${esc(site.GITHUB_URL)}">${esc(site.GITHUB_URL.replace("https://", ""))}</a>
 · <a href="${esc(site.LINKEDIN_URL)}">${esc(site.LINKEDIN_URL.replace("https://www.", ""))}</a>
 · <a href="${esc(site.TELEGRAM_URL)}">${esc(site.TELEGRAM_URL.replace("https://", ""))}</a>
 · <a href="${esc(site.WHATSAPP_URL)}">WhatsApp</a></p>

<h2>${esc(L.h.summary)}</h2>
<p>${esc(cv.about)}</p>

<h2>${esc(L.h.skills)}</h2>
<div class="skills">${cv.skills.map((s) => `<div><b>${esc(s.name)}:</b> ${esc(s.sub)}</div>`).join("")}</div>

<h2>${esc(L.h.experience)}</h2>
${cv.experience
  .map(
    (e) => `<div class="entry"><h3>${esc(e.company)} <span class="role">· ${esc(e.role)} · ${esc(e.period)}</span></h3>${li(e.points)}</div>`
  )
  .join("")}

<h2>${esc(L.h.projects)}</h2>
<ul>${cv.projects.map((p) => `<li><b>${esc(p.name)}:</b> ${esc(p.desc)}${projectLinks(p)}</li>`).join("")}</ul>

<h2>${esc(L.h.education)}</h2>
<p><b>${esc(cv.education.degree)}</b> · ${esc(cv.education.school)} · ${esc(cv.education.period)}</p>

<h2>${esc(L.h.languages)}</h2>
<p>${cv.languages.map((l) => `${esc(l.name)} (${esc(l.level.toLowerCase())})`).join(" · ")}</p>

</body></html>`;
}

const scratch = loadSources();
try {
  const {cvData} = await import(pathToFileURL(join(scratch, "cv-data.ts")).href);
  const site = await import(pathToFileURL(join(scratch, "site.ts")).href);
  mkdirSync(join(ROOT, "public"), {recursive: true});

  for (const L of LOCALES) {
    const html = buildHtml(cvData(L.locale), site, L);
    const htmlPath = join(scratch, `cv-${L.locale}.html`);
    writeFileSync(htmlPath, html);
    // CV_HTML_OUT keeps a copy of the English page that was printed, to check the layout in a browser.
    if (process.env.CV_HTML_OUT && L.locale === "en") writeFileSync(process.env.CV_HTML_OUT, html);
    const out = join(ROOT, "public", L.out);
    execFileSync(CHROME, ["--headless", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${out}`, pathToFileURL(htmlPath).href]);
    console.log(`✓ ${L.out} (${readFileSync(out).length.toLocaleString()} bytes)`);
  }
} finally {
  rmSync(scratch, {recursive: true, force: true});
}
