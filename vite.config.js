import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// The site's public address. Vercel tells every build its own; anywhere else: SITE_URL=https://example.com npm run build
// Without it the pages still work, but there is no canonical, no og:url and no sitemap, and the preview picture has no full address.
const { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL: onVercel } = process.env;
const address = SITE_URL || (onVercel && `https://${onVercel}`);
const SITE = address ? new URL(address).href.replace(/\/+$/, "") : "";

const here = import.meta.dirname;
const read = (file) => readFileSync(join(here, file), "utf8");
const pages = () => ["index.html", ...globSync("blog/**/index.html", { cwd: here }).map((f) => f.replaceAll("\\", "/")).sort()];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const CHARS = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
const text = (html = "") => html.replace(/<\/(p|li)>|<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "")
  .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, c) => CHARS[c]).replace(/\s+/g, " ").trim();

/** What a page says about itself. Everything in its head is made from this, so nothing is written twice. */
function about(file, html = read(file)) {
  const find = (rx) => text(html.match(rx)?.[1]);
  const path = file.replace(/index\.html$/, "");
  return {
    file, path, root: "../".repeat(path.split("/").length - 1),
    title: find(/<title>([^]*?)<\/title>/), description: find(/<meta name="description" content="([^"]*)"/),
    h1: find(/<h1[^>]*>([^]*?)<\/h1>/), date: find(/<time[^>]* datetime="([^"]*)"/),
    image: find(/<main[^]*?<img[^>]* src="\/([^"]+)"/) || "og.jpg",
    colour: file === "index.html" ? "#f7a296" : `oklch(0.915 0.032 ${find(/<html[^>]*--h:\s*(\d+)/) || 22})`, // --bg of style.css and blog.css
  };
}

function head(page, html) {
  const url = (path) => (SITE ? `${SITE}/${path}` : page.root + path || "./");
  const kind = page.path === "" ? "home" : page.path === "blog/" ? "blog" : "post";
  const post = (p) => ({ "@type": "BlogPosting", headline: p.h1, description: p.description, url: url(p.path), image: url(p.image), datePublished: p.date || undefined, inLanguage: "en" });
  const crumbs = (...steps) => ({ "@type": "BreadcrumbList", itemListElement: steps.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: url(path) })) });
  const graph = {
    home: () => {
      const msi = html.match(/href="([^"]+\/v([\d.]+)\/[^"]+\.msi)"/) || [];
      return [
        { "@type": "WebSite", name: "Monday", url: url(""), description: page.description, inLanguage: "en" },
        {
          "@type": "SoftwareApplication", name: "Monday", description: page.description, url: url(""), image: url("og.jpg"),
          applicationCategory: "UtilitiesApplication", operatingSystem: "Windows 10, Windows 11", softwareVersion: msi[2], downloadUrl: msi[1],
          offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
        },
        {
          "@type": "FAQPage",
          mainEntity: [...html.matchAll(/<details[^>]*>\s*<summary[^>]*>([^]*?)<\/summary>([^]*?)<\/details>/g)]
            .map(([, q, a]) => ({ "@type": "Question", name: text(q), acceptedAnswer: { "@type": "Answer", text: text(a) } })),
        },
      ];
    },
    blog: () => [
      { "@type": "Blog", name: page.title, description: page.description, url: url("blog/"), inLanguage: "en", blogPost: pages().slice(1).filter((f) => f !== page.file).map((f) => post(about(f))) },
      crumbs(["Monday", ""], ["Blog", "blog/"]),
    ],
    post: () => [
      { ...post(page), mainEntityOfPage: url(page.path) },
      crumbs(["Monday", ""], ["Blog", "blog/"], [page.h1, page.path]),
    ],
  }[kind]();

  // X reads the og: tags for everything but the size of its card.
  return [
    SITE && `<link rel="canonical" href="${url(page.path)}">`,
    SITE && `<meta property="og:url" content="${url(page.path)}">`,
    `<meta property="og:site_name" content="Monday">`,
    `<meta property="og:type" content="${kind === "post" ? "article" : "website"}">`,
    kind === "post" && page.date && `<meta property="article:published_time" content="${page.date}">`,
    `<meta property="og:title" content="${esc(page.title)}">`,
    `<meta property="og:description" content="${esc(page.description)}">`,
    `<meta property="og:image" content="${SITE}/og.jpg">`,
    `<meta property="og:image:alt" content="Monday as a smiling jelly in a red and white scarf">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="theme-color" content="${page.colour}">`,
    `<link rel="icon" type="image/png" href="/icon.png">`,
    `<link rel="apple-touch-icon" href="/icon.png">`,
    `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c")}</script>`,
  ].filter(Boolean).join("\n");
}

/** Every job in full, in the page itself, so it can be found and linked to. undefined until src/details.js is there. */
async function detailsHtml() {
  const files = ["src/jobs.js", "src/details.js"].map((f) => join(here, f));
  if (!files.every((f) => existsSync(f))) return;
  // the time in the address makes Node read a changed file again
  const [{ JOBS }, { DETAILS }] = await Promise.all(files.map((f) => import(`${pathToFileURL(f)}?t=${statSync(f).mtimeMs}`)));
  const list = (items) => items.map((i) => `<li>${esc(i)}</li>`).join("");
  return JOBS.filter((job) => DETAILS[job.id]).map(({ id, name }) => {
    const d = DETAILS[id];
    return `<article class="job" id="${name.toLowerCase().replace(/\W+/g, "-")}" data-job="${id}" hidden>
<h2>${esc(name)}</h2>
<p class="head">${esc(d.head)}</p>
<p>${esc(d.does)}</p>
<h3>Say it like this</h3>
<ul class="lines">${list(d.say)}</ul>
<h3>How it goes</h3>
<ol>${list(d.steps)}</ol>
<dl><dt>What it asks first</dt><dd>${esc(d.asks)}</dd><dt>Where to find it</dt><dd>${esc(d.finds)}</dd></dl>
</article>`;
  }).join("\n");
}

/** <!--@head--> and <!--@details--> are made here, any other <!--@name--> is partials/name.html, {{root}} leads back to the home page. */
const site = {
  name: "monday-site",
  transformIndexHtml: {
    order: "pre",
    async handler(source, { filename }) {
      const page = about(relative(here, resolve(filename)).replaceAll("\\", "/"), source);
      const make = { head: () => head(page, source), details: detailsHtml };
      let html = source;
      for (const name of new Set([...source.matchAll(/<!--@(\w+)-->/g)].map((m) => m[1]))) {
        const file = `partials/${name}.html`;
        const part = make[name] ? await make[name]() : existsSync(join(here, file)) ? read(file) : undefined;
        if (part === undefined) console.warn(`${page.file}: nothing for <!--@${name}--> yet`);
        else html = html.replaceAll(`<!--@${name}-->`, () => part);
      }
      return html.replaceAll("{{root}}", page.root);
    },
  },
  configureServer({ watcher, ws }) {
    watcher.on("all", (_, file) => { if (/[\\/](partials[\\/][^\\/]+\.html|src[\\/]details\.js)$/.test(file)) ws.send({ type: "full-reload" }); });
  },
  generateBundle() {
    const emit = (fileName, source) => this.emitFile({ type: "asset", fileName, source });
    emit("robots.txt", `User-agent: *\nAllow: /\n${SITE && `\nSitemap: ${SITE}/sitemap.xml\n`}`);
    if (!SITE) return this.warn("no public address (SITE_URL), so no canonical links, no sitemap, and no full address for the preview picture");
    // lastmod only where the page itself has a date: a file's own date is the day of the build, on a server that has just cloned it
    const rows = pages().map((f) => about(f)).map(({ path, date }) => `<url><loc>${SITE}/${path}</loc>${date && `<lastmod>${date}</lastmod>`}</url>`);
    emit("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`);
  },
};

// Relative paths, so the built site works from any folder or address.
export default {
  base: "./",
  build: { target: "es2022", chunkSizeWarningLimit: 700, rolldownOptions: { input: pages().map((f) => join(here, f)) } },
  worker: { format: "es" },
  plugins: [site],
};
