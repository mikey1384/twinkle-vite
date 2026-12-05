import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openWandEditState, openWandPresetKey } from '../src/helpers/sponsoredHelp';

// The author's Edit on a posted open wand card: Save stays off until a valid
// change; the words sent are the ones the server will store.
const CARD = { task: 'explain user what wand button does', persona: 'zero' as const, sponsorCap: 10 };

test('edit: nothing changed (or only spacing) keeps Save off', () => {
  assert.equal(openWandEditState(CARD, { ...CARD }).canSave, false);
  const spaced = openWandEditState(CARD, { ...CARD, task: '  explain user   what wand button does ' });
  assert.deepEqual({ changed: spaced.changed, canSave: spaced.canSave }, { changed: false, canSave: false });
});

test('edit: fixed words, Zero/Ciel or the sponsor count each turn Save on', () => {
  const fixed = openWandEditState(CARD, { ...CARD, task: 'Explain  to the user what the wand button does' });
  assert.deepEqual(
    { task: fixed.task, taskChanged: fixed.taskChanged, canSave: fixed.canSave },
    { task: 'Explain to the user what the wand button does', taskChanged: true, canSave: true }
  );
  const recast = openWandEditState(CARD, { ...CARD, persona: 'ciel' });
  assert.deepEqual({ taskChanged: recast.taskChanged, canSave: recast.canSave }, { taskChanged: false, canSave: true });
  assert.equal(openWandEditState(CARD, { ...CARD, sponsorCap: 0 }).canSave, true);
});

test('edit: too-short words or an out-of-range count keep Save off', () => {
  assert.equal(openWandEditState(CARD, { ...CARD, task: 'hi' }).canSave, false);
  assert.equal(openWandEditState(CARD, { ...CARD, task: '   ' }).canSave, false);
  assert.equal(openWandEditState(CARD, { ...CARD, sponsorCap: 51 }).canSave, false);
  assert.equal(openWandEditState(CARD, { ...CARD, sponsorCap: 20 }, 15).canSave, false);
  assert.equal(openWandEditState(CARD, { ...CARD, sponsorCap: -1 }).canSave, false);
});

test('edit: a pick’s words map to its key so the server fixes its task', () => {
  const pick = openWandEditState(CARD, { ...CARD, task: 'Make your first game with Lumine' });
  assert.equal(openWandPresetKey(pick.task), 'first_game');
  assert.equal(openWandPresetKey(openWandEditState(CARD, { ...CARD, task: 'Quiz me' }).task), '');
});
