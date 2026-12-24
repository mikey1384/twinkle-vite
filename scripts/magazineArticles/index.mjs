// Twinkle World stories as finished HTML. Search engines and link previews
// read these pages without running the app. The magazineArticles plugin in
// vite.config.ts writes one file per story and language; Vercel serves a real
// file before any rewrite, so they need no routing. Adding a story means
// adding it here and to src/containers/Magazine/articles.ts.
import alzebra from './alzebra.mjs';
import grammarbles from './grammarbles.mjs';
import wordBattle from './word-battle.mjs';
import { art, css, esc, json, picture } from './page.mjs';
import { visitScript } from './visit.mjs';

export const SITE = 'https://www.twin-kle.com';
export const articles = [alzebra, wordBattle, grammarbles];
const languages = ['en', 'ko'];
const names = { en: 'Twinkle World', ko: '트윈클 월드' };
export function articlePath({ issue, slug }, language) {
  return `/magazine/${issue}/${language === 'ko' ? 'ko/' : ''}${slug}`;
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
<style>${css}${article.css || ''}</style>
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
${article.sections(t, playLink)}
<section class="parents">
<div class="column">
<h2>${esc(t.parents.heading)}</h2>
${t.parents.items.map(([question, answer]) => `<h3>${esc(question)}</h3>\n<p>${esc(answer)}</p>`).join('\n')}
${t.parents.join ? `<div class="join"><a href="/parent">${esc(t.parents.join.button)}</a>\n<p>${esc(t.parents.join.text)}</p></div>` : ''}
</div>
</section>
</article>
</main>
<footer class="column"><a href="${reader}">${esc(t.issueLink)}</a></footer>
<script>${article.script}</script>
<script>${visitScript(article.slug, language)}</script>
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
