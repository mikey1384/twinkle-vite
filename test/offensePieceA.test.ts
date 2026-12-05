import test from 'node:test';
import assert from 'node:assert/strict';
import { PASS_COPY } from '../src/containers/LuminePass/copy';
import { isLuminePassPagePath } from '../src/helpers/appAddressLinks';

test('Offense Piece A copy guardrails: zero 5x multiplier claims, Arena explicitly excluded, Stage5 named in legal copy, USD billing, zero-card trial stated, zero dev jargon', () => {
  const koBlob = JSON.stringify(PASS_COPY.ko);
  const enBlob = JSON.stringify(PASS_COPY.en);

  // No misleading "5×" or "5x" multiplier claims anywhere
  assert.equal(/5\s*[x×]/i.test(koBlob), false, 'Korean copy must not contain 5x multiplier claims');
  assert.equal(/5\s*[x×]/i.test(enBlob), false, 'English copy must not contain 5x multiplier claims');

  // Never mention gpt-6.1-terra fallback
  assert.equal(/gpt-6\.1-terra/i.test(koBlob + enBlob), false);

  // Stage5 Tools LLC (legal footer), USD billing, 14-day zero-card trial, and explicit Arena exclusion present
  assert.match(koBlob, /Stage5 Tools LLC/);
  assert.match(koBlob, /해외 원화결제 차단/);
  assert.match(koBlob, /Arena/);
  assert.match(koBlob, /카드.*없이.*14일|14일 무료 체험/);

  assert.match(enBlob, /Stage5 Tools LLC/);
  assert.match(enBlob, /USD|US dollars/);
  assert.match(enBlob, /Arena/);
  assert.match(enBlob, /zero credit card|No card/i);

  // V6 parent copy: zero dev jargon (model names, DCC acronyms, unit/price internals, grandfather jargon)
  const jargon = /Haiku|GPT-6|Luna|Frontier|DCC-safe|DCC 차단|\(DCC\)|AI compute|grandfathered|\b750k\b|\b2\.5M\b|\$0\.75|\$0\.08|micros|트윈클 아카데미/i;
  const legalKeys = new Set(['consentCheckbox', 'withdrawalCheckbox', 'parentConsentCheckbox', 'parentWithdrawalCheckbox']);
  for (const lang of ['ko', 'en'] as const) {
    for (const [key, value] of Object.entries(PASS_COPY[lang])) {
      if (legalKeys.has(key) || typeof value === 'function') continue;
      assert.equal(jargon.test(JSON.stringify(value)), false, `${lang}.${key} must not contain dev jargon`);
    }
  }
});

test('isLuminePassPagePath matches Piece A routes only', () => {
  assert.equal(isLuminePassPagePath('/lumine-pass'), true);
  assert.equal(isLuminePassPagePath('/pass'), true);
  assert.equal(isLuminePassPagePath('/lumine-pass/parent'), true);
  assert.equal(isLuminePassPagePath('/lumine-pass/success'), true);
  assert.equal(isLuminePassPagePath('/billing/manage'), true);
  assert.equal(isLuminePassPagePath('/term-pass'), true);

  assert.equal(isLuminePassPagePath('/'), false);
  assert.equal(isLuminePassPagePath('/arena'), false);
  assert.equal(isLuminePassPagePath('/videos/42'), false);
  assert.equal(isLuminePassPagePath('/showcase'), false);
});
