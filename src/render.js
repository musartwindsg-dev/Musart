/* MWO site renderer. Same code builds the live site (Node) and the editor preview (browser).
   renderPage(route, content, opts) -> { title, html }   opts: { img(path)->url, today: 'YYYY-MM-DD' } */
(function (root) {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => { u = String(u || '').trim(); return /^(https:\/\/|http:\/\/|mailto:|\/)/i.test(u) ? u : ''; };

  function inline(s) {
    let t = esc(s);
    t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, url) => {
      const u = safeUrl(url.replace(/&amp;/g, '&'));
      return u ? `<img class="pic" src="${esc(u)}" alt="${alt}" loading="lazy">` : '';
    });
    t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
      const u = safeUrl(url.replace(/&amp;/g, '&'));
      return u ? `<a href="${esc(u)}">${label}</a>` : label;
    });
    return t;
  }

  const IMG_LINE = /^\s*(?:\[\s*)?!\[([^\]]*)\]\(([^)\s]+)\)(?:\s*\]\(([^)\s]+)\))?\s*$/;
  function figure(line) {
    const m = IMG_LINE.exec(line), u = safeUrl(m[2]), href = safeUrl(m[3] || m[2]);
    if (!u) return '';
    return `<figure><a href="${esc(href)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="${esc(m[1])}" loading="lazy"></a>${m[1] ? `<figcaption>${esc(m[1])}</figcaption>` : ''}</figure>`;
  }
  function md(src) {
    if (!src) return '';
    const blocks = String(src).replace(/\r/g, '').split(/\n{2,}/).map((b) => b.split('\n').filter((l) => l.trim())).filter((l) => l.length);
    const out = [];
    for (let i = 0; i < blocks.length; i++) {
      const lines = blocks[i];
      if (lines.every((l) => IMG_LINE.test(l))) {
        const pics = lines.slice();
        while (i + 1 < blocks.length && blocks[i + 1].every((l) => IMG_LINE.test(l))) pics.push(...blocks[++i]);
        out.push(`<div class="${pics.length > 1 ? 'gallery' : 'single'}">${pics.map(figure).join('')}</div>`);
      } else if (lines.every((l) => /^\s*-\s+/.test(l))) out.push('<ul>' + lines.map((l) => '<li>' + inline(l.replace(/^\s*-\s+/, '')) + '</li>').join('') + '</ul>');
      else if (/^##\s+/.test(lines[0])) out.push('<h2>' + inline(lines[0].replace(/^##\s+/, '')) + '</h2>' + (lines.length > 1 ? '<p>' + lines.slice(1).map(inline).join('<br>') + '</p>' : ''));
      else out.push('<p>' + lines.map(inline).join('<br>') + '</p>');
    }
    return out.join('\n');
  }

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : '';
  }
  function eventWhen(e) {
    const parts = [];
    if (e.dateText) parts.push(e.dateText); else if (e.date) parts.push(fmtDate(e.date));
    if (e.time) parts.push(e.time);
    return parts.join(', ');
  }
  function isUpcoming(e, today) {
    if (e.date && /^\d{4}-\d{2}-\d{2}$/.test(e.date)) return e.date >= today;
    return e.status === 'upcoming';
  }
  function splitEvents(c, today) {
    const ev = (c.events || []).slice();
    const up = ev.filter((e) => isUpcoming(e, today)).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
    const past = ev.filter((e) => !isUpcoming(e, today)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return { up, past };
  }

  const DEFAULT_NAV = [
    ['/concerts/', 'Concerts'], ['/news/', 'News'], ['/about/', 'About MWO'], ['/mywo/', 'MYWO'],
    ['/music-director/', 'Music Director'], ['/faqs/', 'FAQs'], ['/contact/', 'Contact']
  ];

  function header(c, overlay) {
    const s = c.settings;
    const NAV = Array.isArray(s.nav) && s.nav.length ? s.nav.filter((n) => n && safeUrl(n.href)).map((n) => [n.href, n.label]) : DEFAULT_NAV;
    return `<header class="hd${overlay ? ' hd-over' : ''}"><div class="wrap hd-in">
<a class="brand" href="/">${esc(s.shortName || s.siteName)}</a>
<div class="hd-r"><a class="btn btn-acc btn-sm" href="/join/">Join us</a>
<button class="menu-btn" type="button" data-menu aria-label="Open menu" aria-expanded="false"><svg class="i-open" aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 6h16M3 11h16M3 16h16"/></svg><svg class="i-close" aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 4l12 12M16 4L4 16"/></svg></button></div>
</div><nav class="menu" aria-label="Main">${NAV.map(([h, l]) => `<a href="${esc(h)}">${esc(l)}</a>`).join('')}<a href="/join/">Join us</a></nav></header>`;
  }

  function footer(c) {
    const s = c.settings, so = s.social || {};
    const links = (o) => ['facebook', 'instagram', 'youtube'].filter((k) => o && safeUrl(o[k])).map((k) => `<a href="${esc(o[k])}">${k[0].toUpperCase() + k.slice(1)}</a>`).join(' · ');
    return `<footer class="ft"><div class="wrap ft-in">
<div><div class="ft-h">${esc(s.siteName)}</div><p>${esc(s.address)}<br><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></p></div>
<div><div class="ft-h">MWO</div><p>${links(so.mwo)}</p><div class="ft-h">MYWO</div><p>${links(so.mywo)}</p></div>
<div><div class="ft-h">More</div><p><a href="/faqs/">FAQs</a> · <a href="/join/">Join us</a> · <a href="/contact/">Contact</a><br>${(s.related || []).filter((r) => safeUrl(r.url)).map((r) => `<a href="${esc(r.url)}">${esc(r.label)}</a>`).join(' · ')}</p></div>
</div></footer>`;
  }

  function poster(e, o) {
    const src = e.image ? o.img(e.image) : '';
    return src
      ? `<img class="poster" src="${esc(src)}" alt="${esc(e.title)} poster" loading="lazy">`
      : `<div class="poster poster-blank" aria-hidden="true"><span>${esc(e.ensemble || '')}</span><b>${esc(e.title)}</b></div>`;
  }

  function card(e, o) {
    const when = eventWhen(e);
    return `<a class="card" href="/concerts/${esc(e.id)}/">${poster(e, o)}
<span class="lbl">${esc(e.ensemble || '')}${when ? ' · ' + esc(when) : ''}</span><span class="card-t">${esc(e.title)}</span></a>`;
  }

  function pageHead(title, intro) {
    return `<section class="ph"><div class="wrap"><h1>${esc(title)}</h1>${intro ? `<p class="lead">${esc(intro)}</p>` : ''}</div></section>`;
  }

  const HOME_SECTIONS = ['hero', 'next', 'concerts', 'feature', 'news', 'join'];
  function home(c, o) {
    const s = c.settings, h = s.hero || {};
    const { up, past } = splitEvents(c, o.today);
    const next = up[0];
    const news = (c.news || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 3);
    let order = ((s.home && s.home.sections) || ['hero', 'next', 'news', 'join']).filter((x) => HOME_SECTIONS.includes(x));
    const parts = {
      hero: () => `<section class="hero">${h.image ? `<img class="hero-img" src="${esc(o.img(h.image))}" alt="">` : ''}<div class="hero-shade"></div>
${header(c, true)}
<div class="hero-txt"><div class="wrap">
<div class="lbl acc">${esc(h.eyebrow)}</div><h1 class="hero-t">${esc(h.title)}</h1><p class="hero-s">${esc(h.subtitle)}</p>
<div class="btns"><a class="btn btn-acc" href="/concerts/">Upcoming concerts</a><a class="btn btn-line" href="/join/">Audition to join</a></div>
</div></div></section>`,
      next: () => next ? `<a class="next" href="/concerts/${esc(next.id)}/"><div class="wrap next-in"><span class="lbl acc">Next concert</span><span class="next-t">${esc(next.title)}</span><span class="muted">${esc([eventWhen(next), next.venue].filter(Boolean).join(' · '))}</span><span class="next-go">${safeUrl(next.ticketUrl) ? 'Book tickets' : 'Details'} →</span></div></a>` : '',
      concerts: () => `<section class="sec"><div class="wrap"><div class="sec-h"><h2>Concerts</h2><a class="muted" href="/concerts/">View all →</a></div><div class="grid4">${up.concat(past).slice(0, 4).map((e) => card(e, o)).join('')}</div></div></section>`,
      feature: () => `<section class="split">${s.featureImage ? `<img src="${esc(o.img(s.featureImage))}" alt="The orchestra in rehearsal" loading="lazy">` : '<div></div>'}
<div class="split-txt"><h2>${esc(s.featureTitle)}</h2><p class="muted">${esc(s.featureText)}</p>
<a class="row-link" href="/about/"><b>Mus'Art Wind Orchestra →</b><span class="muted">${esc(c.pages.about.intro)}</span></a>
<a class="row-link" href="/mywo/"><b>Mus'Art Youth Wind Orchestra →</b><span class="muted">${esc(c.pages.mywo.intro)}</span></a></div></section>`,
      news: () => news.length ? `<section class="sec"><div class="wrap"><div class="sec-h"><h2>News</h2><a class="muted" href="/news/">All news →</a></div><div class="grid3">${news.map((n) => newsCard(n, o)).join('')}</div></div></section>` : '',
      join: () => joinBand(c)
    };
    return (order[0] === 'hero' ? '' : header(c)) + order.map((k) => (k === 'hero' && order[0] !== 'hero' ? '' : parts[k]())).join('\n');
  }

  function theme(c) {
    const t = (c.settings && c.settings.theme) || {};
    const pick = (v, d) => (typeof v === 'string' && v.trim() ? v.trim() : d);
    return {
      accent: pick(t.accent, '#E2A65C'), accentText: pick(t.accentText, '#0F0C09'), background: pick(t.background, '#0F0C09'),
      surface: pick(t.surface, '#17120E'), text: pick(t.text, '#F5EFE6'), muted: pick(t.muted, '#B8AEA2'), line: pick(t.line, '#2E261F'),
      band: pick(t.band, '#F5EFE6'), bandText: pick(t.bandText, '#1A140F'),
      headingFont: pick(t.headingFont, 'Cormorant Garamond').replace(/[^A-Za-z0-9 ]/g, ''), bodyFont: pick(t.bodyFont, 'Inter').replace(/[^A-Za-z0-9 ]/g, ''),
      corners: ['square', 'rounded', 'pill'].includes(t.corners) ? t.corners : 'square',
      heroHeight: Math.min(1000, Math.max(360, parseInt(t.heroHeight, 10) || 780)),
      heroShade: Math.min(1, Math.max(0, t.heroShade === undefined || t.heroShade === '' ? 1 : +t.heroShade)),
      customCss: typeof t.customCss === 'string' ? t.customCss : ''
    };
  }
  const cssVal = (v) => String(v).replace(/[;{}<>"\\]/g, '');
  function themeStyle(c) {
    const t = theme(c), serif = /garamond|playfair|serif|caslon|bodoni|lora|merriweather|fraunces/i.test(t.headingFont) ? 'Georgia,serif' : 'system-ui,sans-serif';
    const r = t.corners === 'rounded' ? '14px' : t.corners === 'pill' ? '18px' : '0px';
    return [`--acc:${cssVal(t.accent)}`, `--acc-ink:${cssVal(t.accentText)}`, `--bg:${cssVal(t.background)}`, `--bg2:${cssVal(t.surface)}`, `--ink:${cssVal(t.text)}`,
      `--mut:${cssVal(t.muted)}`, `--line:${cssVal(t.line)}`, `--line2:${cssVal(t.line)}`, `--cream:${cssVal(t.band)}`, `--dark:${cssVal(t.bandText)}`,
      `--hf:'${t.headingFont}',${serif}`, `--bf:'${t.bodyFont}',system-ui,sans-serif`, `--r:${r}`, t.corners === 'pill' ? '--br:999px' : '', `--hero-h:${t.heroHeight}px`, `--shade:${t.heroShade}`].filter(Boolean).join(';');
  }
  function safeCss(css) {
    return String(css || '').replace(/<\/?\s*style/gi, '').replace(/<|>/g, (m) => (m === '>' ? '>' : '')).replace(/@import[^;]*;?/gi, '')
      .replace(/url\(\s*(['"]?)(?!\/(images|files|_blob)\/)[^)]*\)/gi, 'none').replace(/expression\s*\(|javascript:/gi, '');
  }

  function joinBand(c) {
    const j = c.pages.join;
    return `<section class="band"><div class="wrap band-in"><div><h2>${esc(j.title)}</h2><p>${esc(j.intro)}</p></div><a class="btn btn-dark" href="/join/">How to join</a></div></section>`;
  }

  function newsCard(n, o) {
    return `<a class="card" href="/news/${esc(n.id)}/">${n.image ? `<img class="news-img" src="${esc(o.img(n.image))}" alt="" loading="lazy">` : ''}<span class="lbl">${esc(fmtDate(n.date))}</span><span class="card-t">${esc(n.title)}</span><span class="muted">${esc(n.summary || '')}</span></a>`;
  }

  function concerts(c, o) {
    const { up, past } = splitEvents(c, o.today);
    return `${header(c)}${pageHead('Concerts', 'Upcoming and past performances by MWO and MYWO.')}
<section class="sec"><div class="wrap"><h2 class="h-sm">Upcoming</h2>${up.length ? `<div class="grid4">${up.map((e) => card(e, o)).join('')}</div>` : '<p class="muted">New concerts will be announced soon.</p>'}
${past.length ? `<h2 class="h-sm gap">Past concerts</h2><div class="grid4">${past.map((e) => card(e, o)).join('')}</div>` : ''}</div></section>`;
  }

  function eventPage(c, o, id) {
    const e = (c.events || []).find((x) => x.id === id);
    if (!e) return notFound(c);
    const rows = [['When', eventWhen(e)], ['Venue', e.venue], ['Presented by', e.ensemble === 'MYWO' ? "Mus'Art Youth Wind Orchestra" : "Mus'Art Wind Orchestra"]].filter((r) => r[1]);
    const tix = safeUrl(e.ticketUrl), prog = safeUrl(e.programmeUrl);
    return `${header(c)}<section class="sec"><div class="wrap ev">
<div class="ev-img">${poster(e, o)}</div>
<div class="ev-txt"><a class="muted back" href="/concerts/">← All concerts</a>
<h1>${esc(e.title)}</h1>${e.tagline ? `<p class="tag">${esc(e.tagline)}</p>` : ''}
<dl class="facts">${rows.map((r) => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>
<div class="btns">${tix ? `<a class="btn btn-acc" href="${esc(tix)}">Book tickets</a>` : ''}${prog ? `<a class="btn btn-line" href="${esc(prog)}">Programme booklet</a>` : ''}</div>
<div class="prose">${e.summary && !e.body ? `<p>${esc(e.summary)}</p>` : md(e.body)}</div></div></div></section>`;
  }

  function newsList(c, o) {
    const news = (c.news || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return `${header(c)}${pageHead('News', 'Updates from MWO and MYWO.')}<section class="sec"><div class="wrap">${news.length ? `<div class="grid3">${news.map((n) => newsCard(n, o)).join('')}</div>` : '<p class="muted">No news yet.</p>'}</div></section>`;
  }

  function newsPage(c, o, id) {
    const n = (c.news || []).find((x) => x.id === id);
    if (!n) return notFound(c);
    return `${header(c)}<section class="sec"><div class="wrap narrow"><a class="muted back" href="/news/">← All news</a><div class="lbl acc">${esc(fmtDate(n.date))}</div><h1>${esc(n.title)}</h1>
${n.image ? `<img class="news-hero" src="${esc(o.img(n.image))}" alt="">` : ''}<div class="prose">${md(n.body || n.summary)}</div></div></section>`;
  }

  function textPage(c, key, extra) {
    const p = c.pages[key] || {};
    return `${header(c)}${pageHead(p.title, p.intro)}<section class="sec"><div class="wrap narrow prose">${md(p.body)}${extra || ''}</div></section>`;
  }

  function faqs(c) {
    const p = c.pages.faqs;
    return `${header(c)}${pageHead(p.title, '')}<section class="sec"><div class="wrap narrow">${(p.items || []).map((f) => `<details class="faq"><summary>${esc(f.q)}</summary><div class="prose">${md(f.a)}</div></details>`).join('')}</div></section>`;
  }

  function join(c) {
    const u = safeUrl(c.settings.joinFormUrl);
    return textPage(c, 'join', u ? `<p class="gap"><a class="btn btn-acc" href="${esc(u)}">Apply to join</a></p>` : '');
  }

  function contact(c) {
    const s = c.settings, m = safeUrl(s.mapUrl);
    const info = `<div class="facts card-box"><div><dt>Address</dt><dd>${esc(s.address)}${m ? `<br><a href="${esc(m)}">Open in Google Maps</a>` : ''}</dd></div><div><dt>Email</dt><dd><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></dd></div></div>`;
    const form = `<form class="form" name="contact" method="POST" data-netlify="true" netlify-honeypot="bot-field"><input type="hidden" name="form-name" value="contact"><p hidden><label>Leave empty <input name="bot-field"></label></p>
<label>Name<input name="name" required></label><label>Email<input type="email" name="email" required></label><label>Contact number (optional)<input name="phone"></label><label>Message<textarea name="message" rows="5" required></textarea></label><button class="btn btn-acc" type="submit">Send message</button></form>`;
    const p = c.pages.contact;
    return `${header(c)}${pageHead(p.title, p.intro)}<section class="sec"><div class="wrap two">${'<div class="prose">' + info + md(p.body) + '</div>'}${form}</div></section>`;
  }

  function notFound(c) {
    return `${header(c)}${pageHead('Page not found', 'This page may have moved.')}<section class="sec"><div class="wrap"><a class="btn btn-acc" href="/">Back to home</a></div></section>`;
  }

  function routes(c) {
    const r = ['/', '/concerts/', '/news/', '/about/', '/mywo/', '/music-director/', '/faqs/', '/join/', '/contact/'];
    (c.events || []).forEach((e) => r.push('/concerts/' + e.id + '/'));
    (c.news || []).forEach((n) => r.push('/news/' + n.id + '/'));
    return r;
  }

  function renderPage(route, c, opts) {
    const o = Object.assign({ img: (p) => '/' + p, today: new Date().toISOString().slice(0, 10) }, opts || {});
    let m, body, title;
    const name = c.settings.siteName;
    if (route === '/') { body = home(c, o); title = name; }
    else if (route === '/concerts/') { body = concerts(c, o); title = 'Concerts'; }
    else if ((m = /^\/concerts\/([^/]+)\/$/.exec(route))) { body = eventPage(c, o, m[1]); const e = (c.events || []).find((x) => x.id === m[1]); title = e ? e.title : 'Not found'; }
    else if (route === '/news/') { body = newsList(c, o); title = 'News'; }
    else if ((m = /^\/news\/([^/]+)\/$/.exec(route))) { body = newsPage(c, o, m[1]); const n = (c.news || []).find((x) => x.id === m[1]); title = n ? n.title : 'Not found'; }
    else if (route === '/about/') { body = textPage(c, 'about'); title = 'About MWO'; }
    else if (route === '/mywo/') { body = textPage(c, 'mywo'); title = 'MYWO'; }
    else if (route === '/music-director/') { body = textPage(c, 'director'); title = 'Music Director'; }
    else if (route === '/faqs/') { body = faqs(c); title = 'FAQs'; }
    else if (route === '/join/') { body = join(c); title = 'Join us'; }
    else if (route === '/contact/') { body = contact(c); title = 'Contact'; }
    else { body = notFound(c); title = 'Not found'; }
    const css = safeCss(theme(c).customCss);
    return { title: route === '/' ? name : `${title} · ${name}`, html: `<div class="site" style="${esc(themeStyle(c))}">${body}${footer(c)}</div>${css ? `<style>${css}</style>` : ''}` };
  }

  const CSS = `
.site{--bg:#0F0C09;--bg2:#17120E;--ink:#F5EFE6;--mut:#B8AEA2;--line:#2E261F;--line2:#3A3027;--acc:#E2A65C;--acc-ink:#0F0C09;--cream:#F5EFE6;--dark:#1A140F;--hf:'Cormorant Garamond',Georgia,serif;--bf:Inter,system-ui,sans-serif;--r:0px;--hero-h:780px;--shade:1;
background:var(--bg);color:var(--ink);font:16px/1.6 var(--bf);min-height:100vh}
.site *{box-sizing:border-box;min-width:0}
.site a{color:inherit}
.site h1,.site h2,.site h3{font-family:var(--hf);font-weight:500;line-height:1.05;margin:0;text-wrap:balance}
.site .wrap{max-width:1200px;margin:0 auto;padding:0 32px}
.site .narrow{max-width:760px}
.site .lbl{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--mut)}
.site .acc{color:var(--acc)}
.site .muted{color:var(--mut)}
.site .btns{display:flex;flex-wrap:wrap;gap:12px}
.site .btn{border-radius:var(--br,var(--r));display:inline-flex;align-items:center;min-height:48px;padding:0 26px;font-weight:600;text-decoration:none;border:1px solid transparent;font-size:15px;cursor:pointer;font-family:inherit}
.site .btn-sm{min-height:44px;padding:0 20px;font-size:14px}
.site .btn-acc{background:var(--acc);color:var(--acc-ink)}
.site .btn-line{border-color:var(--ink);color:var(--ink);background:transparent}
.site .btn-dark{background:var(--dark);color:var(--cream)}
.site .hd{position:relative;z-index:10;background:var(--bg);border-bottom:1px solid var(--line)}
.site .hd-over{position:absolute;top:0;left:0;right:0;background:transparent;border:0}
.site .hd-in{height:88px;display:flex;align-items:center;justify-content:space-between;gap:16px}
.site .brand{font-family:var(--hf);font-weight:600;font-size:26px;text-decoration:none}
.site .hd-r{display:flex;align-items:center;gap:12px}
.site .menu-btn{border-radius:var(--br,var(--r));width:48px;height:48px;display:flex;align-items:center;justify-content:center;background:rgba(15,12,9,.5);border:1px solid rgba(245,239,230,.4);color:var(--ink);cursor:pointer;padding:0}
.site .i-close{display:none}
.site .menu{display:none;position:absolute;top:88px;right:32px;width:min(320px,calc(100% - 32px));background:var(--bg);border:1px solid var(--line2);padding:10px 0;flex-direction:column}
.site .menu a{padding:12px 28px;font-family:var(--hf);font-size:24px;font-weight:600;text-decoration:none}
.site .menu a:hover{color:var(--acc)}
.site .hd.open .menu{display:flex}.site .hd.open .i-close{display:block}.site .hd.open .i-open{display:none}
.site .hero{--ink:#F5EFE6;--mut:#D8CFC3;--bg:#0F0C09;--line2:#3A3027;color:var(--ink);position:relative;height:min(var(--hero-h),92vh);min-height:560px;overflow:hidden;background:var(--bg2)}
.site .hero-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 60%;filter:brightness(1.15)}
.site .hero-shade{position:absolute;inset:0;opacity:var(--shade);background:linear-gradient(180deg,rgba(15,12,9,.6) 0%,rgba(15,12,9,0) 20%,rgba(15,12,9,0) 35%,rgba(15,12,9,.75) 58%,rgba(15,12,9,.97) 100%)}
.site .hero-txt{position:absolute;left:0;right:0;bottom:0;padding-bottom:64px;text-shadow:0 2px 16px rgba(0,0,0,.6)}
.site .hero-txt{color:#F5EFE6}.site .hero-txt .wrap{display:flex;flex-direction:column;gap:18px}
.site .hero-t{font-size:clamp(48px,7vw,88px);line-height:.98;max-width:900px}
.site .hero-s{margin:0;font-size:18px;max-width:560px}
.site .next{display:block;text-decoration:none;border-bottom:1px solid var(--line)}
.site .next-in{padding:28px 32px;display:flex;flex-wrap:wrap;align-items:center;gap:12px 32px}
.site .next-t{font-family:var(--hf);font-size:40px;font-weight:600;flex:1 1 240px}
.site .next-go{font-weight:600}
.site .sec{padding:88px 0}
.site .sec-h{display:flex;justify-content:space-between;align-items:baseline;gap:16px;margin-bottom:36px}
.site .sec h2{font-size:48px}
.site .h-sm{font-size:36px!important;margin-bottom:28px}
.site .gap{margin-top:64px}
.site .grid4{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:24px}
.site .grid3{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:28px}
.site .card{display:flex;flex-direction:column;gap:10px;text-decoration:none}
.site .card-t{font-family:var(--hf);font-size:28px;font-weight:600;line-height:1.1}
.site .card:hover .card-t{color:var(--acc)}
.site .poster{border-radius:var(--r);width:100%;aspect-ratio:4/5;object-fit:cover;background:var(--bg2);display:block}
.site .poster-blank{display:flex;flex-direction:column;justify-content:flex-end;gap:6px;padding:24px;border:1px solid var(--line);background:var(--bg2);color:var(--ink)}
.site .poster-blank span{font-size:12px;letter-spacing:.14em;color:var(--acc)}
.site .poster-blank b{font-family:var(--hf);font-size:34px;font-weight:600;line-height:1}
.site .news-img{border-radius:var(--r);width:100%;aspect-ratio:16/10;object-fit:cover}
.site .split{display:flex;flex-wrap:wrap;background:var(--bg2)}
.site .split>img{flex:1 1 520px;min-height:520px;width:50%;object-fit:cover}
.site .split-txt{flex:1 1 440px;padding:72px 56px;display:flex;flex-direction:column;justify-content:center;gap:24px}
.site .split-txt h2{font-size:44px}
.site .split-txt p{margin:0}
.site .row-link{display:flex;flex-direction:column;gap:4px;text-decoration:none;border-top:1px solid var(--line2);padding-top:18px}
.site .row-link b{font-family:var(--hf);font-size:28px;font-weight:600}
.site .band{background:var(--cream);color:var(--dark)}
.site .band-in{padding:80px 32px;display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:space-between}
.site .band h2{font-size:48px}.site .band p{margin:8px 0 0;opacity:.8}
.site .ph{padding:72px 0 8px}
.site .ph h1{font-size:clamp(44px,6vw,72px)}
.site .lead{font-size:20px;color:var(--mut);margin:16px 0 0;max-width:640px}
.site .prose{font-size:17px;max-width:70ch}
.site .prose h2{font-size:34px!important;margin:40px 0 12px}
.site .prose a{color:var(--acc)}
.site .gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin:24px 0}
.site .gallery figure,.site .single figure{margin:0}.site .gallery a,.site .single a{display:block}
.site .gallery img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:var(--r);display:block;cursor:zoom-in}
.site .single{margin:24px 0}.site .single img,.site .prose .pic{width:100%;height:auto;border-radius:var(--r);display:block}
.site figcaption{font-size:13px;color:var(--mut);margin-top:6px}
.site .lb{position:fixed;inset:0;z-index:100;background:rgba(10,8,6,.96);display:flex;align-items:center;justify-content:center;padding:56px 76px}
.site .lb figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:12px;max-width:100%}
.site .lb .lb-img{max-width:100%;max-height:calc(100vh - 150px);object-fit:contain;display:block;border-radius:var(--r)}
.site .lb figcaption{color:#E8E1D6;font-size:14px;text-align:center;margin:0}
.site .lb-b{position:absolute;width:48px;height:48px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.4);color:#fff;font-size:22px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.site .lb-b:hover{background:rgba(255,255,255,.15)}
.site .lb-x{top:16px;right:16px}.site .lb-p{left:16px;top:50%;transform:translateY(-50%)}.site .lb-n{right:16px;top:50%;transform:translateY(-50%)}
@media(max-width:600px){.site .lb{padding:64px 8px}.site .lb-p,.site .lb-n{top:auto;bottom:14px;transform:none}}
.site .prose ul{padding-left:22px}.site .prose li{margin:6px 0}
.site .ev{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:56px;align-items:start}
.site .ev h1{font-size:clamp(44px,6vw,68px);margin-top:12px}
.site .back{text-decoration:none;font-size:14px}
.site .tag{font-family:var(--hf);font-style:italic;font-size:24px;margin:12px 0 0}
.site .facts{display:grid;gap:14px;margin:28px 0;padding:22px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.site .facts dt{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--mut)}
.site .facts dd{margin:2px 0 0}
.site .card-box{border:1px solid var(--line);padding:22px}
.site .news-hero{width:100%;margin:24px 0}
.site .faq{border-bottom:1px solid var(--line);padding:6px 0}
.site .faq summary{cursor:pointer;padding:16px 0;font-family:var(--hf);font-size:26px;font-weight:600}
.site .two{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:56px}
.site .form{display:flex;flex-direction:column;gap:16px}
.site .form label{display:flex;flex-direction:column;gap:6px;font-size:14px;color:var(--mut)}
.site .form input,.site .form textarea{font:16px var(--bf);padding:12px 14px;background:var(--bg2);color:var(--ink);border:1px solid var(--line2)}
.site .form button{align-self:flex-start}
.site .ft{border-top:1px solid var(--line);color:var(--mut);font-size:14px}
.site .ft-in{padding:48px 32px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:24px}
.site .ft-h{color:var(--ink);font-weight:600;margin-bottom:4px}
.site .ft p{margin:0 0 14px}
.site :focus-visible{outline:2px solid var(--acc);outline-offset:2px}
@media(max-width:600px){.site .wrap{padding:0 18px}.site .sec{padding:56px 0}.site .split-txt{padding:48px 18px}.site .split>img{min-height:320px}.site .menu{right:16px}.site .band-in,.site .next-in,.site .ft-in{padding-left:18px;padding-right:18px}.site .band-in{padding-top:56px;padding-bottom:56px}.site .grid4{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.site .card-t{font-size:22px}.site .poster-blank{padding:14px}.site .poster-blank b{font-size:22px}.site .sec h2{font-size:38px}}
`;

  function fontsUrl(c) {
    const t = theme(c);
    const fam = (n, w) => 'family=' + encodeURIComponent(n).replace(/%20/g, '+') + ':wght@' + w;
    return 'https://fonts.googleapis.com/css2?' + fam(t.headingFont, '400;500;600;700') + '&' + fam(t.bodyFont, '400;500;600;700') + '&display=swap';
  }
  const FONTS = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Inter:wght@400;500;600&display=swap';
  function siteScript(root) {
    var lb = null, links = [], idx = 0, lastFocus = null;
    function show(i) {
      idx = (i + links.length) % links.length;
      var a = links[idx], im = a.querySelector('img');
      lb.querySelector('.lb-img').src = a.getAttribute('href');
      lb.querySelector('.lb-img').alt = im ? im.alt : '';
      lb.querySelector('figcaption').textContent = (im && im.alt ? im.alt : '') + (links.length > 1 ? '  ·  ' + (idx + 1) + ' / ' + links.length : '');
    }
    function close() { if (!lb) return; lb.remove(); lb = null; document.removeEventListener('keydown', onKey); if (lastFocus) lastFocus.focus(); }
    function onKey(e) { if (!lb) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' && links.length > 1) show(idx + 1); else if (e.key === 'ArrowLeft' && links.length > 1) show(idx - 1); }
    function open(list, i, from) {
      links = list; lastFocus = from;
      lb = document.createElement('div'); lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Photo viewer');
      lb.innerHTML = '<button type="button" class="lb-b lb-x" aria-label="Close">&#10005;</button>' + (list.length > 1 ? '<button type="button" class="lb-b lb-p" aria-label="Previous photo">&#8249;</button><button type="button" class="lb-b lb-n" aria-label="Next photo">&#8250;</button>' : '') + '<figure><img class="lb-img" alt=""><figcaption></figcaption></figure>';
      lb.addEventListener('click', function (e) {
        if (e.target.closest('.lb-x') || e.target === lb) close();
        else if (e.target.closest('.lb-n')) show(idx + 1);
        else if (e.target.closest('.lb-p')) show(idx - 1);
      });
      (root.querySelector('.site') || document.body).appendChild(lb);
      document.addEventListener('keydown', onKey);
      show(i); lb.querySelector('.lb-x').focus();
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-menu]');
      if (b) { var h = b.closest('.hd'), o = h.classList.toggle('open'); b.setAttribute('aria-expanded', o); b.setAttribute('aria-label', o ? 'Close menu' : 'Open menu'); return; }
      var a = e.target.closest('.gallery a, .single a');
      if (!a || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      var list = Array.prototype.slice.call(a.closest('.gallery, .single').querySelectorAll('a'));
      open(list, list.indexOf(a), a);
    });
  }
  const MENU_JS = '(' + siteScript.toString() + ')(document);';

  const api = { siteScript, renderPage, routes, CSS, FONTS, fontsUrl, theme, MENU_JS, esc, md, HOME_SECTIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MWO = api;
})(typeof window !== 'undefined' ? window : globalThis);
