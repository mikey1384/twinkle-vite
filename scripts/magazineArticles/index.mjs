// Twinkle World stories as finished HTML. Search engines and link previews
// read these pages without running the app. The magazineArticles plugin in
// vite.config.ts writes one file per story and language; Vercel serves a real
// file before any rewrite, so they need no routing. Adding a story means
// adding it here and to src/containers/Magazine/articles.ts.
import alzebra from './alzebra.mjs';
import { css, script } from './page.mjs';

export const SITE = 'https://www.twin-kle.com';
export const articles = [alzebra];
const languages = ['en', 'ko'];
const names = { en: 'Twinkle World', ko: '트윈클 월드' };
const art = '/magazine-assets/1/articles/';

export function articlePath({ issue, slug }, language) {
  return `/magazine/${issue}/${language === 'ko' ? 'ko/' : ''}${slug}`;
}

const esc = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const json = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const paragraphs = (list) => list.map((p) => `<p>${esc(p)}</p>`).join('\n');

function picture({ name, small, large, width, height }, alt, attributes) {
  return `<img src="${art}${name}.webp" srcset="${art}${name}-${small}.webp ${small}w, ${art}${name}.webp ${large}w" width="${width}" height="${height}" alt="${esc(alt)}" ${attributes} />`;
}

const piece = (file, alt, kind) =>
  `<img class="piece ${kind}" src="${art}${file}.webp" width="80" height="80" alt="${esc(alt)}" />`;

function board(p) {
  const embers = (n) => piece('ember', p.ember, 'ember').repeat(n);
  const pan = (side, label, pieces) =>
    `<div class="side"><div class="pan" role="group" aria-label="${esc(label)}" data-pan="${side}">${pieces}</div>
<button type="button" data-add="${side}" aria-label="${esc(`${p.add}: ${label}`)}" hidden>${piece('frost-shard', '', 'mini')}${esc(p.add)}</button></div>`;
  return `<div class="board" data-puzzle='${esc(
    json({
      art,
      start: p.start,
      uneven: p.uneven,
      melting: p.melting,
      solved: p.solved,
      frost: p.frost
    })
  )}'>
<div class="pans">${pan('left', p.left, piece('egg-v1', p.egg, 'egg') + embers(1))}
<span class="equals" data-equals>=</span>
${pan('right', p.right, embers(4))}</div>
<p class="status" role="status" data-status>${esc(p.start)}</p>
<button type="button" class="reset" data-reset hidden>${esc(p.reset)}</button>
<details><summary>${esc(p.answerLabel)}</summary><p>${esc(p.answer)}</p></details>
</div>`;
}

export function renderArticle(article, language) {
  const t = article[language];
  const other = language === 'ko' ? 'en' : 'ko';
  const url = SITE + articlePath(article, language);
  const title = `${t.title} | ${names[language]}`;
  const share = SITE + art + article.share;
  const shelf = `/magazine${language === 'ko' ? '?lang=ko' : ''}`;
  const reader = `/magazine/${article.issue}?page=${article.page}${language === 'ko' ? '&lang=ko' : ''}`;
  const fonts =
    language === 'ko'
      ? 'family=Jua&family=Nanum+Gothic:wght@400;800'
      : 'family=Lilita+One&family=Ubuntu:wght@400;700';
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: t.title,
    description: t.description,
    image: [share],
    inLanguage: language,
    datePublished: article.published,
    dateModified: article.modified,
    mainEntityOfPage: url,
    author: { '@type': 'Organization', name: 'Twinkle', url: SITE },
    publisher: { '@type': 'Organization', name: 'Twinkle', url: SITE },
    isPartOf: {
      '@type': 'PublicationIssue',
      issueNumber: String(article.issue),
      isPartOf: { '@type': 'Periodical', name: 'Twinkle World' }
    }
  };
  const playLink = `<a class="play" href="${article.play}">${esc(t.play)}</a>`;

  return `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(t.description)}" />
<link rel="canonical" href="${url}" />
${languages.map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE}${articlePath(article, l)}" />`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${SITE}${articlePath(article, 'en')}" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="${names[language]}" />
<meta property="og:locale" content="${language === 'ko' ? 'ko_KR' : 'en_US'}" />
<meta property="og:url" content="${url}" />
<meta property="og:title" content="${esc(t.title)}" />
<meta property="og:description" content="${esc(t.description)}" />
<meta property="og:image" content="${share}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${esc(t.heroAlt)}" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" href="/favicon.png" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts}&display=swap" />
<style>${css}</style>
<script type="application/ld+json">${json(schema)}</script>
</head>
<body>
<header class="top">
<a class="brand" href="${shelf}">${names[language]}</a>
<a class="language" href="${articlePath(article, other)}" lang="${other}" hreflang="${other}">${other === 'ko' ? '한국어' : 'English'}</a>
</header>
<main>
<article>
<div class="hero">${picture(article.hero, t.heroAlt, 'sizes="100vw" fetchpriority="high"')}</div>
<div class="opening column">
<p class="kicker">${esc(t.kicker)}</p>
<h1>${esc(t.heading)}</h1>
<p class="deck">${esc(t.deck)}</p>
${playLink}
</div>
<section class="column">
<h2>${esc(t.battle.heading)}</h2>
${paragraphs(t.battle.before)}
<figure>${picture(article.shot, t.battle.shotAlt, 'sizes="(max-width: 800px) 92vw, 760px" loading="lazy"')}</figure>
<p>${esc(t.battle.after)}</p>
</section>
<section class="column">
<h2>${esc(t.puzzle.heading)}</h2>
<p>${esc(t.puzzle.intro)}</p>
${board(t.puzzle)}
</section>
<section class="column">
<h2>${esc(t.algebra.heading)}</h2>
<p>${esc(t.algebra.key)}</p>
<ol class="paper">
${t.algebra.steps.map(([line, note]) => `<li><b>${esc(line)}</b><span>${esc(note)}</span></li>`).join('\n')}
</ol>
<p>${esc(t.algebra.after)}</p>
</section>
<section class="column">
<h2>${esc(t.start.heading)}</h2>
<ol class="route">
${t.start.steps.map((step) => `<li>${esc(step)}</li>`).join('\n')}
</ol>
${playLink}
</section>
<section class="parents">
<div class="column">
<h2>${esc(t.parents.heading)}</h2>
${t.parents.items.map(([question, answer]) => `<h3>${esc(question)}</h3>\n<p>${esc(answer)}</p>`).join('\n')}
</div>
</section>
</article>
</main>
<footer class="column"><a href="${reader}">${esc(t.issueLink)}</a></footer>
<script>${script}</script>
</body>
</html>
`;
}

export function renderSitemap() {
  const entry = (path, extra = '') =>
    `<url><loc>${esc(SITE + path)}</loc>${extra}</url>`;
  const stories = articles.flatMap((article) => {
    const alternates = [...languages, 'x-default']
      .map((l) => {
        const href = esc(SITE + articlePath(article, l));
        return `<xhtml:link rel="alternate" hreflang="${l}" href="${href}"/>`;
      })
      .join('');
    return languages.map((l) =>
      entry(
        articlePath(article, l),
        `<lastmod>${article.modified}</lastmod>${alternates}`
      )
    );
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[entry('/'), entry('/explore'), entry('/magazine'), ...stories].join('\n')}
</urlset>
`;
}

// Every file the build writes, keyed by its path in dist.
export function magazineFiles() {
  const files = { 'sitemap.xml': renderSitemap() };
  for (const article of articles) {
    for (const language of languages) {
      files[`${articlePath(article, language).slice(1)}/index.html`] =
        renderArticle(article, language);
    }
  }
  return files;
}
