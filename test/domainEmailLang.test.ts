import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ADDRESS_TEXT, PARENT_TEXT } from '../src/components/Build/AppAddress/text';
import { MANAGE_TEXT } from '../src/containers/DomainManage/text';

const HANGUL_RE = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/;
const BARE_TWINKLE_KO_RE = /트윈클(?!닷컴)/;

function collectStrings(obj: Record<string, any>): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      out.push([key, value]);
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => {
        if (typeof item === 'string') out.push([`${key}[${index}]`, item]);
      });
    } else if (typeof value === 'function') {
      try {
        const sample =
          key === 'breakdown' || key === 'breakdownSetup'
            ? value({ registry: '$11.81', card: '$0.92', twinkle: '$1.26', total: '$13.99' })
            : value('sample.com', '$13.99', '2027-12-01', '4242');
        if (typeof sample === 'string') out.push([key, sample]);
      } catch {
        // Skip functions requiring complex structured arguments
      }
    }
  }
  return out;
}

test('English checkout, parent page, and manage text contain zero Hangul', () => {
  for (const [surface, table] of [
    ['ADDRESS_TEXT.en', ADDRESS_TEXT.en],
    ['PARENT_TEXT.en', PARENT_TEXT.en],
    ['MANAGE_TEXT.en', MANAGE_TEXT.en]
  ] as const) {
    for (const [key, text] of collectStrings(table as Record<string, any>)) {
      assert.doesNotMatch(text, HANGUL_RE, `${surface}.${key} leaked Hangul: ${text}`);
    }
  }
});

test('Korean checkout, parent page, and manage text never use bare 트윈클 or leaked English UI words', () => {
  for (const [surface, table] of [
    ['ADDRESS_TEXT.ko', ADDRESS_TEXT.ko],
    ['PARENT_TEXT.ko', PARENT_TEXT.ko],
    ['MANAGE_TEXT.ko', MANAGE_TEXT.ko]
  ] as const) {
    for (const [key, text] of collectStrings(table as Record<string, any>)) {
      assert.doesNotMatch(text, BARE_TWINKLE_KO_RE, `${surface}.${key} must use 트윈클닷컴 (not bare 트윈클): ${text}`);
    }
  }
  assert.doesNotMatch(ADDRESS_TEXT.ko.pageLoadBody, /\bTwinkle\b/);
  assert.doesNotMatch(ADDRESS_TEXT.ko.verifyNudge(5), /\bVerify\b/);
  assert.doesNotMatch(ADDRESS_TEXT.ko.verifyNudgeToday, /\bVerify\b/);
});

test('parent consent page sends active mode as lang on approve/decline and resume', () => {
  const parentPage = readFileSync(new URL('../src/containers/DomainParentConsent/index.tsx', import.meta.url), 'utf8');
  assert.match(parentPage, /decideDomainParentOrder\(\{[\s\S]{0,400}lang:\s*mode\b/);
  assert.match(parentPage, /resumeDomainParentCheckout\(\{[\s\S]{0,250}lang:\s*mode\b/);
});

test('adult checkout sends active checkoutLang (en by default, ko when ?lang=ko) on create, resume, and email code', () => {
  const checkoutPage = readFileSync(
    new URL('../src/components/Build/AppAddress/DomainCheckoutPage.tsx', import.meta.url),
    'utf8'
  );
  assert.match(checkoutPage, /export\s+function\s+parseCheckoutLang\(/);
  assert.match(checkoutPage, /const\s+checkoutLang:\s*AddressLang\s*=\s*explicitCheckoutLang\s*\?\?\s*'en';/);
  assert.match(checkoutPage, /startSelfDomainOrder\(\{[\s\S]{0,600}lang:\s*checkoutLang\b/);
  assert.match(checkoutPage, /resumeDomainCheckout\(\{[\s\S]{0,250}lang:\s*checkoutLang\b/);
  assert.match(checkoutPage, /requestPurchaseEmailCode\(\{[\s\S]{0,150}lang:\s*checkoutLang\b/);
  assert.match(
    checkoutPage,
    /onTryAgain=\{\(\)\s*=>\s*\{[\s\S]{0,300}explicitCheckoutLang[\s\S]{0,120}\?lang=\$\{explicitCheckoutLang\}/
  );
});

test('build request helpers forward lang and stay registered in requestHelpers/index.ts', () => {
  const buildHelpers = readFileSync(new URL('../src/contexts/requestHelpers/build.ts', import.meta.url), 'utf8');
  const registry = readFileSync(new URL('../src/contexts/requestHelpers/index.ts', import.meta.url), 'utf8');

  for (const fnName of [
    'startSelfDomainOrder',
    'resumeDomainCheckout',
    'decideDomainParentOrder',
    'resumeDomainParentCheckout',
    'requestPurchaseEmailCode'
  ]) {
    assert.ok(registry.includes(fnName), `${fnName} must stay registered in requestHelpers/index.ts`);
    assert.match(buildHelpers, new RegExp(`async\\s+${fnName}\\([^)]*\\blang\\b`), `${fnName} must accept lang`);
  }
});
