const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');

function read(relPath) {
  return readFileSync(path.join(root, relPath), 'utf8');
}

test('chat surfaces never render Edited or AI-polished badges while preserving AI edited-by-user notice', () => {
  assert.equal(
    existsSync(path.join(root, 'src/containers/Chat/Message/MessageBody/MessageEditMetadata.tsx')),
    false
  );

  const chatSurfaces = [
    'src/containers/Chat/Message/MessageBody/Content.tsx',
    'src/containers/Chat/Message/MessageBody/TargetMessage/TextMessage/index.tsx',
    'src/containers/Chat/Modals/SubjectMsgsModal/Message.tsx',
    'src/containers/Chat/Modals/TopicSelectorModal/TopicItem.tsx'
  ];

  for (const rel of chatSurfaces) {
    const source = read(rel);
    assert.doesNotMatch(source, /MessageEditMetadata/, `${rel} must not render MessageEditMetadata`);
    assert.doesNotMatch(source, /EditedBadge/, `${rel} must not render EditedBadge`);
    assert.doesNotMatch(source, /AiPolishedBadge/, `${rel} must not render AiPolishedBadge`);
  }

  // Tamper-evident notice when a user edits an AI's chat reply stays intact.
  const textMessage = read('src/containers/Chat/Message/MessageBody/TextMessage/index.tsx');
  assert.match(textMessage, /isAIMessage && isAIEdited && !isCurrentlyStreaming/);
  assert.match(textMessage, /edited by user/);
});

test('comment and reward-linked provenance surfaces still render Edited and AI-polished badges', () => {
  const provenance = read('src/components/WritingProvenanceBadge.tsx');
  assert.match(provenance, /<AiPolishedBadge/);
  assert.match(provenance, /<EditedBadge editedAt=\{editedAt\} \/>/);

  const embedPreview = read('src/components/Comments/CompactCommentEmbedPreview.tsx');
  assert.match(embedPreview, /<EditedBadge editedAt=\{liveComment\.editedAt\} \/>/);

  const feedCardBody = read('src/containers/Home/Stories/FeedCard/Body/index.tsx');
  assert.match(feedCardBody, /<EditedBadge editedAt=\{comment\.editedAt\} \/>/);
});
