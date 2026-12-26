# Monday's website

![Monday, a smiling jelly in a red and white scarf](public/og.jpg)

The landing page and blog of [Monday](https://github.com/bhavye-thakkar/monday), a free assistant that uses your Windows PC for you. The jelly runs in your browser. Squish it, tug helpers off it, or click one of its twelve jobs to read what it does.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | starts the site at http://localhost:5173 and reloads when you change something |
| `npm test` | checks that every example sentence picks the right character |
| `npm run build` | writes the finished site to `dist/` |
| `npm run preview` | shows that finished site |

## Put it on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import this repository.
2. Press **Deploy**. Everything Vercel needs is in [`vercel.json`](vercel.json), so there is nothing to fill in.

Every push to `main` then updates the site by itself. The tests run first, and if one fails, the old version stays online.

The site also finds out its own address. Vercel passes it to the build as `VERCEL_PROJECT_PRODUCTION_URL`, and it goes into the canonical links, the preview pictures and the sitemap. If you add your own domain later, deploy once more so the new address gets in.

On any other host, give the address yourself: `SITE_URL=https://example.com npm run build`.

## Where things are

| Path | What's in it |
|---|---|
| `index.html`, `blog/` | the pages |
| `partials/` | the menu, the footer and a piece of a post, put in with `<!--@name-->` |
| `src/jobs.js`, `src/details.js` | the twelve characters, what they say and what they do |
| `src/shapes.js`, `src/jelly.glsl.js` | their shapes and the jelly itself |
| `src/stage.js`, `src/backdrop.js`, `src/bake.worker.js` | the drawing: one canvas for the jelly, the page's colour and the giant words |
| `src/main.js` | what happens when you scroll, click, drag or type |
| `src/rail.js` | the scrollbar |
| `vite.config.js` | builds the pages, and everything search engines read |

When a new version of Monday comes out, change the version, the sizes and the download links in `index.html` and `partials/footer.html`.

## Thanks

The look and the way it moves were inspired by a jelly landing page on [21st.dev](https://21st.dev). The site uses [three.js](https://threejs.org), a routine adapted from Mapbox's [tiny-sdf](https://github.com/mapbox/tiny-sdf), the fonts Bagel Fat One and Figtree, and [Vite](https://vite.dev) to build it. Their licences are in [`public/licences.txt`](public/licences.txt).

## Licence

[MIT](LICENSE). The open-source parts listed above keep their own licences.
