// Stories published as finished pages by scripts/magazineArticles.
const articles: Record<string, readonly string[]> = {
  '1': ['alzebra', 'word-battle', 'grammarbles']
};

export function isMagazineArticle(issue?: string, story?: string) {
  return Boolean(issue && story && articles[issue]?.includes(story));
}
