import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function readSource(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
}


const internalComponentSource = readSource(
  'src/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/index.tsx'
);
const previewPrimitivesSource = readSource(
  'src/containers/Home/Stories/FeedCard/Body/PreviewPrimitives.tsx'
);
const homeFeedInternalEmbedBranch = previewPrimitivesSource.slice(
  previewPrimitivesSource.indexOf("if (embed.type === 'internal')"),
  previewPrimitivesSource.indexOf("if (embed.type === 'youtube')")
);

assert.match(
  internalComponentSource,
  /if \(linkType === 'missions' && contentId\)[\s\S]*<MissionComponent/
);
assert.match(
  internalComponentSource,
  /<DefaultComponent linkType={linkType} src={src} isPreview \/>/
);
assert.match(previewPrimitivesSource, /home-feed-card__rich-embed-internal/);
assert.match(previewPrimitivesSource, /<InternalComponent[\s\S]*isPreview/);
// Navigation moved from a local useNavigate() to an injected onNavigate
// callback (HomeFeedNestedNavigate); clicking an internal embed still routes
// to its internalSrc, which is what this guards.
assert.match(previewPrimitivesSource, /onNavigate: HomeFeedNestedNavigate/);
assert.match(homeFeedInternalEmbedBranch, /data-internal-src={internalSrc}/);
assert.match(
  homeFeedInternalEmbedBranch,
  /onClick={handleInternalPreviewClick}/
);
assert.match(previewPrimitivesSource, /function handleInternalPreviewClick/);
assert.match(
  previewPrimitivesSource,
  /if \(internalSrc\) onNavigate\(internalSrc,/
);
assert.doesNotMatch(homeFeedInternalEmbedBranch, /stopFeedCardNestedClick/);

console.log('Default internal embed preview guard passed.');
