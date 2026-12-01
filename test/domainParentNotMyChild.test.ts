import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { PARENT_TEXT } from '../src/components/Build/AppAddress/text';

const viteRoot = fileURLToPath(new URL('..', import.meta.url));

test('PARENT_TEXT includes formal Korean (합니다체) and English copy for "This isn\'t my child"', () => {
  // Korean formal 합니다체
  assert.equal(
    PARENT_TEXT.ko.notMyChildLink,
    '제 자녀의 요청이 아니거나 예상하지 못한 요청입니다'
  );
  assert.ok(PARENT_TEXT.ko.notMyChildConfirmTitle.includes('제 자녀의 요청이 아니거나'));
  assert.ok(PARENT_TEXT.ko.notMyChildConfirmBody('star.com').includes('star.com'));
  assert.ok(PARENT_TEXT.ko.notMyChildConfirmBody('star.com').includes('없습니다'));
  assert.ok(PARENT_TEXT.ko.notMyChildConfirmAction.length > 0);
  assert.ok(PARENT_TEXT.ko.notMyChildConfirmBack.length > 0);
  assert.ok(PARENT_TEXT.ko.notMyChildDoneTitle.includes('취소'));
  assert.ok(PARENT_TEXT.ko.notMyChildDoneBody.includes('없습니다'));

  // English
  assert.ok(/isn.t my child/i.test(PARENT_TEXT.en.notMyChildLink));
  assert.ok(PARENT_TEXT.en.notMyChildConfirmBody('star.com').includes('star.com'));
  assert.ok(/nothing has been charged/i.test(PARENT_TEXT.en.notMyChildConfirmBody('star.com')));
  assert.ok(PARENT_TEXT.en.notMyChildConfirmAction.length > 0);
  assert.ok(PARENT_TEXT.en.notMyChildConfirmBack.length > 0);
  assert.ok(/cancelled/i.test(PARENT_TEXT.en.notMyChildDoneTitle));
  assert.ok(/nothing was charged/i.test(PARENT_TEXT.en.notMyChildDoneBody));
});

test('DomainParentConsent shows confirmation screen before POSTing and supports ko/en/both modes', () => {
  const indexSrc = readFileSync(
    path.join(viteRoot, 'src/containers/DomainParentConsent/index.tsx'),
    'utf8'
  );
  const viewSrc = readFileSync(
    path.join(viteRoot, 'src/containers/DomainParentConsent/ParentConsentView.tsx'),
    'utf8'
  );

  // Reads notMyChild=1 to open confirmation screen, never auto-POSTs in useEffect
  assert.match(indexSrc, /notMyChild/);
  assert.match(indexSrc, /reportDomainParentNotMyChild/);
  assert.match(indexSrc, /ParentNotMyChildConfirmView/);

  // Quiet link + confirmation view use both(...) so ko, en, and both modes render
  assert.match(viewSrc, /notMyChildLink/);
  assert.match(viewSrc, /export\s+function\s+ParentNotMyChildConfirmView\b/);
  assert.match(viewSrc, /<span>\s*\{both\(\(t\)\s*=>\s*t\.notMyChildLink\)\}\s*<\/span>/);
  assert.match(viewSrc, /notMyChildRowClass[\s\S]*?@media\s*\(pointer:\s*coarse\)[\s\S]*?min-height:\s*44px/);
  assert.match(viewSrc, /both\(\(t\)\s*=>\s*t\.notMyChildConfirmTitle\)/);
  assert.match(viewSrc, /both\(\(t\)\s*=>\s*t\.notMyChildConfirmBody\(/);
  // Action buttons stay single-language (matching ParentConsentView) so ko+en labels never overlap
  assert.match(viewSrc, /<StepActions\s+back=\{!submitting\s*\?\s*\{\s*label:\s*main\.notMyChildConfirmBack\b/);
  assert.match(viewSrc, /<PrimaryButton\s+[^>]*>\s*\{main\.notMyChildConfirmAction\}\s*<\/PrimaryButton>/);
  assert.doesNotMatch(viewSrc, /PARENT_TEXT\.ko\.notMyChildConfirmBack/);
  assert.doesNotMatch(viewSrc, /PARENT_TEXT\.ko\.notMyChildConfirmAction/);
});

test('reportDomainParentNotMyChild helper is defined in build.ts and registered in requestHelpers/index.ts', () => {
  const buildSrc = readFileSync(
    path.join(viteRoot, 'src/contexts/requestHelpers/build.ts'),
    'utf8'
  );
  const indexSrc = readFileSync(
    path.join(viteRoot, 'src/contexts/requestHelpers/index.ts'),
    'utf8'
  );

  assert.match(buildSrc, /async\s+reportDomainParentNotMyChild\s*\(/);
  assert.match(buildSrc, /\/build\/domain-orders\/parent\/not-my-child/);
  assert.match(indexSrc, /'reportDomainParentNotMyChild'/);
});

test('Management Approvals parses and displays domainGuardian unusual reasons', () => {
  const approvalsSrc = readFileSync(
    path.join(viteRoot, 'src/containers/Management/Main/Approvals.tsx'),
    'utf8'
  );
  const modalSrc = readFileSync(
    path.join(viteRoot, 'src/containers/Management/Modals/ApproveModal/index.tsx'),
    'utf8'
  );

  assert.match(approvalsSrc, /export\s+function\s+parseGuardianItem\b/);
  assert.match(approvalsSrc, /Array\.isArray\(data\??\.reasons\)/);
  assert.match(approvalsSrc, /itemData\.reasons\.length/);
  assert.match(approvalsSrc, /<td\s+title=\{displayedItemContent\}/);
  assert.match(approvalsSrc, /white-space:\s*normal/);
  assert.match(approvalsSrc, /guardianItem\.reasons\.length\s*>\s*0/);
  assert.match(modalSrc, /item\.reasons\.length\s*>\s*0/);
  assert.match(modalSrc, /item\.reasons\.map\(/);
});
