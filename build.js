// Builds the static site into dist/ from content/site.json. Run: node build.js
const fs = require('fs');
const path = require('path');
const R = require('./src/render.js');

const root = __dirname;
const out = path.join(root, 'dist');
const content = JSON.parse(fs.readFileSync(path.join(root, 'content', 'site.json'), 'utf8'));
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore' }).format(new Date());

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'site.css'), R.CSS);
if (fs.existsSync(path.join(root, 'images'))) fs.cpSync(path.join(root, 'images'), path.join(out, 'images'), { recursive: true });

const desc = R.esc(content.settings.hero && content.settings.hero.subtitle || '');
for (const route of R.routes(content).concat(['/404/'])) {
  const page = R.renderPage(route === '/404/' ? '/missing/' : route, content, { today });
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${R.esc(page.title)}</title>
<meta name="description" content="${desc}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${R.esc(R.fontsUrl(content))}">
<link rel="stylesheet" href="/site.css">
<style>body{margin:0;background:${R.theme(content).background.replace(/[;{}<>"]/g,'')}}</style>
</head>
<body>
${page.html}
<script>${R.MENU_JS}</script>
</body>
</html>
`;
  const file = route === '/404/' ? path.join(out, '404.html') : path.join(out, route, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}
console.log('Built', R.routes(content).length, 'pages into dist/ (today =', today + ')');
