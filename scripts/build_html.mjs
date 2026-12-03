// Assembles the single-file page: styles, the guide (rendered from GUIDE.md),
// the examples, the runner prelude, the compiler bundle and the app script.
import fs from "node:fs";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const REPO = "https://github.com/bendlang/bend/blob/main/";

function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => {
    const href = /^https?:/.test(u) ? u : REPO + u.replace(/^\.\.\//, "");
    return `<a href="${href}" target="_blank" rel="noopener">${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => "<code>" + esc(codes[+i]) + "</code>");
}

function markdown(md) {
  const lines = md.split("\n");
  let out = "";
  let i = 0;
  const para = [];
  const flush = () => { if (para.length) { out += "<p>" + inline(para.join(" ")) + "</p>\n"; para.length = 0; } };
  while (i < lines.length) {
    const l = lines[i];
    const fence = /^```(\w*)\s*$/.exec(l);
    if (fence) {
      flush();
      const body = [];
      for (i++; i < lines.length && !/^```\s*$/.test(lines[i]); i++) body.push(lines[i]);
      i++;
      const text = body.join("\n");
      const bend = fence[1] === "python";
      const runs = bend && /^def main\(/m.test(text) && !/^import \.\//m.test(text);
      out += `<div class="snip"><pre><code${bend ? ' class="bend"' : ""}>${esc(text)}</code></pre>`
        + (runs ? `<button class="try" type="button" data-i18n="try"></button>` : "") + "</div>\n";
      continue;
    }
    const h = /^(#{1,3}) (.*)$/.exec(l);
    if (h) { flush(); out += `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>\n`; i++; continue; }
    if (/^> ?/.test(l)) {
      flush();
      const q = [];
      for (; i < lines.length && /^> ?/.test(lines[i]); i++) q.push(lines[i].replace(/^> ?/, ""));
      out += "<blockquote><p>" + inline(q.join(" ")) + "</p></blockquote>\n";
      continue;
    }
    const li = /^(\s*)([-*]|\d+\.) (.*)$/.exec(l);
    if (li) {
      flush();
      const ordered = /\d/.test(li[2]);
      const items = [];
      for (; i < lines.length; i++) {
        const m = /^\s*([-*]|\d+\.) (.*)$/.exec(lines[i]);
        if (m) items.push(m[2]);
        else if (lines[i].trim() === "" && /^\s*([-*]|\d+\.) /.test(lines[i + 1] ?? "")) continue;
        else if (/^\s+\S/.test(lines[i]) && items.length) items[items.length - 1] += " " + lines[i].trim();
        else break;
      }
      out += (ordered ? "<ol>" : "<ul>") + items.map((t) => "<li>" + inline(t) + "</li>").join("") + (ordered ? "</ol>\n" : "</ul>\n");
      continue;
    }
    if (l.trim() === "") { flush(); i++; continue; }
    para.push(l.trim());
    i++;
  }
  flush();
  return out;
}

const read = (p) => fs.readFileSync(p, "utf8");
const assets = read("gen/assets.ts");
const version = /VERSION = "([^"]+)"/.exec(assets)[1];
const commit = /COMMIT = "([^"]*)"/.exec(assets)[1];
// The workshop's own version: the commit it was built from and that
// commit's date (not the build's, so a build stays reproducible), and the
// repository it came from. Outside a git checkout, "dev".
const git = (...a) => {
  try {
    return execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch (e) {
    return "";
  }
};
const ws_commit = git("rev-parse", "--short=7", "HEAD") || "dev";
const ws_date = git("log", "-1", "--format=%cs") || "";
const ws_dirty = ws_commit !== "dev" && git("status", "--porcelain", "--untracked-files=no") !== "";
const ws_origin = /github\.com[:/]([\w.-]+\/[\w.-]+?)(\.git)?$/.exec(process.env.GITHUB_REPOSITORY
  ? "github.com/" + process.env.GITHUB_REPOSITORY : git("remote", "get-url", "origin"));
const ws_repo = "https://github.com/" + (ws_origin ? ws_origin[1] : "np/bend-workshop");
const core = read("dist/bend-core.js");
if (/<\/script/i.test(core)) throw new Error("the bundle holds a closing script tag");
const prelude = read("src/runner-prelude.js");
if (/<\/script/i.test(prelude)) throw new Error("prelude holds a closing script tag");
const examples = read("gen/examples.json").replace(/</g, "\\u003c");
const guide = markdown(read("../bend/guide/GUIDE.md"));

// The fonts, inlined (third_party/fonts, SIL Open Font License): the page
// asks nothing of any server for them. Latin subsets, the weights as one
// variable file per style; named apart from the originals, being subsets.
const font = (family, file, style, weights) => "@font-face { font-family: \"" + family + "\"; font-style: " + style
  + "; font-weight: " + weights + "; font-display: swap; src: url(data:font/woff2;base64,"
  + fs.readFileSync("third_party/fonts/" + file).toString("base64") + ") format(\"woff2\"); }\n";
const fonts = font("Workshop Mono", "JetBrainsMono-latin.woff2", "normal", "400 700")
  + font("Workshop Mono", "JetBrainsMono-Italic-latin.woff2", "italic", "400 700")
  + font("Workshop Serif", "SourceSerif4-latin.woff2", "normal", "400 600")
  + font("Workshop Serif", "SourceSerif4-Italic-latin.woff2", "italic", "400 600");

const cfx = zlib.deflateRawSync(Buffer.from(read("gen/c_effects.json")), { level: 9 }).toString("base64");
// git, unpacked on its first use (DecompressionStream), as the C sources
const gitz = zlib.deflateRawSync(fs.readFileSync("dist/bend-git.js"), { level: 9 }).toString("base64");
const fill = { GITZ: gitz, STYLE: fonts + read("src/style.css"), GUIDE: guide, EXAMPLES: examples, PRELUDE: prelude, CEFFS: cfx,
  I18N: read("src/i18n.js"), GUIDEMD: read("../bend/guide/GUIDE.md").replace(/<\/script/gi, "<\\/script"),
  RUNTAIL: read("src/runner-tail.js"),
  CORE: core, APP: read("src/app.js").replace("/*__OPCALL__*/", () => read("src/opcall.js"))
    .replace("/*__MOVES__*/", () => read("src/moves.js"))
    .replace("/*__MEMORY__*/", () => read("src/memory.js"))
    .replace("/*__AGENT__*/", () => read("src/agent.js"))
    .replace("/*__GIT__*/", () => read("src/git.js")) };
let html = read("src/index.template.html");
for (const [k, v] of Object.entries(fill)) {
  html = html.replace("/*__" + k + "__*/", () => v);
}
html = html.replace(/__VERSION__/g, version).replace(/__COMMIT__/g, commit)
  .replace(/__WS_COMMIT__/g, ws_commit + (ws_dirty ? "+" : "")).replace(/__WS_DATE__/g, ws_date).replace(/__WS_REPO__/g, ws_repo);
const out = process.argv[2] ?? "dist/index.html";
fs.writeFileSync(out, html);
console.log(out, (html.length / 1024).toFixed(0) + " KB");

// The site (GitHub Pages) as a PWA: dist/site/ holds the page with its
// manifest, icons and the mark that lets it register its service worker,
// then the manifest, the worker and the icons. dist/index.html, the
// standalone file, stays as it is: it asks for nothing.
if (out === "dist/index.html") {
  const site = "dist/site/";
  fs.rmSync(site, { recursive: true, force: true });
  fs.mkdirSync(site, { recursive: true });
  // the cache is named after the page itself: a new page, a new cache
  const id = crypto.createHash("sha256").update(html).digest("hex").slice(0, 12);
  const head = [
    '<link rel="manifest" href="manifest.webmanifest">',
    '<meta name="theme-color" content="#2447D8" media="(prefers-color-scheme: light)">',
    '<meta name="theme-color" content="#131929" media="(prefers-color-scheme: dark)">',
    '<link rel="icon" href="icon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-title" content="Bend">',
    '<meta name="bend-pwa" content="' + id + '">',
  ].join("\n");
  const page = html.replace(/(<meta name="description"[^>]*>)/, (m) => m + "\n" + head);
  if (page === html) {
    throw new Error("build_html: no description meta to put the PWA head after");
  }
  fs.writeFileSync(site + "index.html", page);
  fs.writeFileSync(site + "manifest.webmanifest", JSON.stringify({
    id: "./", name: "Bend 2 pocket workshop", short_name: "Bend",
    description: "Write, check, prove and run Bend 2 in the browser, offline too.",
    start_url: "./", scope: "./", display: "standalone", orientation: "any",
    background_color: "#EEF0F4", theme_color: "#2447D8",
    icons: [
      { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  }, null, 1) + "\n");
  for (const f of ["icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"]) {
    fs.copyFileSync("static/" + f, site + f);
  }
  fs.writeFileSync(site + "sw.js", read("src/sw.js").replace("__CACHE_ID__", id));
  console.log(site, "PWA, cache " + id);
}
