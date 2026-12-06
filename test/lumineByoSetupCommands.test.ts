import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLumineCliSetupPrompt,
  getLumineCliSetupSteps,
  LUMINE_CLI_INSTALL_COMMAND,
  LUMINE_CLI_NPX_PREFIX,
  LUMINE_CLI_PULL_DIR_COMMAND,
  LUMINE_CLI_SAVE_COMMAND,
  LUMINE_MCP_CONNECTIONS_PATH,
  LUMINE_REMOTE_MCP_URL
} from '../src/components/LumineCliHighlight/commands';

test('Hosted Remote MCP URL and connections path match production contract', () => {
  assert.equal(LUMINE_REMOTE_MCP_URL, 'https://api.twinkle.network/mcp');
  assert.equal(LUMINE_MCP_CONNECTIONS_PATH, '/mcp/connections');
  assert.equal(LUMINE_CLI_PULL_DIR_COMMAND, 'lumine pull --dir .');
});

test('getLumineCliSetupSteps targets specific buildId when valid, bare lumine otherwise', () => {
  const withBuild = getLumineCliSetupSteps(456, 'en');
  assert.equal(withBuild.length, 3);
  assert.equal(withBuild[0].command, LUMINE_CLI_INSTALL_COMMAND);
  assert.equal(withBuild[1].command, 'lumine login');
  assert.equal(withBuild[2].command, 'lumine pull 456');

  for (const invalid of [undefined, null, 0, -5, 1.5, Number.NaN]) {
    const withoutBuild = getLumineCliSetupSteps(invalid, 'en');
    assert.equal(withoutBuild[2].command, 'lumine');
  }
});

test('getLumineCliSetupSteps supports Korean labels without banned academy term', () => {
  const koSteps = getLumineCliSetupSteps(42, 'ko');
  assert.equal(koSteps.length, 3);
  assert.equal(koSteps[2].command, 'lumine pull 42');
  for (const step of koSteps) {
    assert.ok(!step.label.includes('아카데미'));
  }
});

test('buildLumineCliSetupPrompt preserves lumine pull --dir . and backup recovery guidance', () => {
  const prompt = buildLumineCliSetupPrompt({
    buildId: 789,
    origin: 'https://www.twinkle.network'
  });
  assert.ok(prompt.includes('https://www.twinkle.network/build/789'));
  assert.ok(prompt.includes(LUMINE_CLI_INSTALL_COMMAND));
  assert.ok(prompt.includes(LUMINE_CLI_NPX_PREFIX));
  assert.ok(prompt.includes(LUMINE_CLI_SAVE_COMMAND));
  assert.ok(prompt.includes('lumine pull --dir .'));
  assert.ok(prompt.includes('.twinkle/removed/'));
  assert.ok(!prompt.includes('keeps my local edits'));
});
