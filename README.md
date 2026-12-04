# Mus'Art Wind Orchestra website

Static site built from `content/site.json` by `node build.js` (no dependencies). Netlify runs the build and publishes `dist/`.

- Content: `content/site.json` (concerts, news, pages, settings)
- Look and layout: `src/render.js`
- Photos and posters: `images/`, PDFs: `files/`

Content is normally changed through the MWO Site Editor in Claude; an hourly scheduled task copies published changes here.
