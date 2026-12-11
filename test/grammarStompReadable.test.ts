import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { cache } from '@emotion/css';
import MultiTapQuestion from '../src/containers/Home/GrammarGameModal/Quest/MultiTapQuestion';
import type {
  QuestAnswer,
  QuestQuestion
} from '../src/containers/Home/GrammarGameModal/Quest/types';

// Mikey 12-12: a stomped or wrong sentence was crossed out with a thick
// line, so it couldn't be read back against the explanation.

const cls = {
  question: 'prompt',
  choices: 'choices',
  choice: 'choice',
  key: 'key',
  right: 'right',
  wrong: 'wrong'
};
const question = {
  position: 0,
  format: 'stomp',
  manualSubmit: true,
  question: '',
  choices: ['One.', 'Two.', 'Three.', 'Four.'],
  skill: 'agreement',
  skillName: 'Agreement'
} as unknown as QuestQuestion;

function render(props: Partial<React.ComponentProps<typeof MultiTapQuestion>>) {
  return renderToStaticMarkup(
    React.createElement(MultiTapQuestion, {
      question,
      disabled: false,
      cls,
      describedBy: 'rule-sign',
      onPick: () => {},
      ...props
    })
  );
}
// every emotion style the markup uses, as the CSS text it registered
function stylesOf(html: string) {
  const names = new Set(
    [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/))
  );
  return [...names]
    .map((name) => cache.registered[name] || '')
    .filter(Boolean)
    .join('\n');
}
function buttonFor(html: string, sentence: string) {
  const button = html
    .split('<button')
    .find((part) => part.includes(`${sentence}<`));
  assert.ok(button, `no card for ${sentence}`);
  return button!;
}

test('Stomp sentences are never struck through while choosing', () => {
  const html = render({});
  assert.doesNotMatch(stylesOf(html), /line-through/);
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /aria-describedby="rule-sign"/);
  for (const sentence of question.choices) assert.match(html, new RegExp(`>${sentence}<`));
});

test('settled Stomp keeps every sentence readable and tags the wrong ones', () => {
  // sentences 2 and 4 are wrong (mask 10); the learner stomped 2 and 3
  const answer: QuestAnswer = {
    position: 0,
    isCorrect: false,
    selectedIndex: 6,
    correctIndex: 10
  };
  const html = render({
    answer,
    disabled: true,
    reviewIndices: [1, 2, 3],
    activeReviewIndex: 3,
    onSelectReview: () => {}
  });
  const styles = stylesOf(html);
  assert.doesNotMatch(styles, /line-through/, 'no sentence is crossed out');
  assert.doesNotMatch(styles, /saturate\(/, 'no sentence is washed out');
  // the wrong one the learner stomped: tagged, not green or red
  const two = buttonFor(html, 'Two.');
  assert.match(two, /✗ Wrong/);
  assert.doesNotMatch(two, /class="[^"]*\b(right|wrong)\b/);
  // a right one stays green, untagged
  const one = buttonFor(html, 'One.');
  assert.match(one, /class="[^"]*\bright\b/);
  assert.doesNotMatch(one, /✗ Wrong|Stomped/);
  // the misses stay red with the learner's own call
  const three = buttonFor(html, 'Three.');
  assert.match(three, /class="[^"]*\bwrong\b/);
  assert.match(three, /You stomped it/);
  const four = buttonFor(html, 'Four.');
  assert.match(four, /class="[^"]*\bwrong\b/);
  assert.match(four, /You left it standing/);
  // the inspected sentence is marked current; review keeps the rule sign
  assert.match(four, /aria-current="true"/);
  assert.doesNotMatch(two, /aria-current/);
  assert.doesNotMatch(html, /aria-pressed/);
  assert.equal(html.match(/aria-describedby="rule-sign"/g)?.length, 4);
});
