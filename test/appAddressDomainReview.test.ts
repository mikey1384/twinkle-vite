import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ADDRESS_TEXT } from '../src/components/Build/AppAddress/text';

function readSrc(relPath: string) {
  return readFileSync(new URL(`../src/${relPath}`, import.meta.url), 'utf8');
}

test('AppAddress keys on build.id in Header and guards async mutations against buildId switches', () => {
  const header = readSrc('containers/Build/Editor/Header.tsx');
  assert.match(
    header,
    /<AppAddress\s+key=\{Number\(build\.id\)\}\s+buildId=\{Number\(build\.id\)\}/
  );

  const appAddress = readSrc('components/Build/AppAddress/index.tsx');
  assert.match(
    appAddress,
    /const\s+hereRef\s*=\s*useRef\(\{\s*buildId,\s*userId,\s*pathname:\s*location\.pathname,\s*mounted:\s*true\s*\}\)/
  );
  assert.match(
    appAddress,
    /sameScope:\s*\(\)\s*=>\s*hereRef\.current\.mounted\s*&&\s*hereRef\.current\.buildId\s*===\s*targetBuildId\s*&&\s*hereRef\.current\.userId\s*===\s*targetUserId/
  );
  assert.match(appAddress, /const\s+info\s*=\s*readScopedBuildData\(infoState,\s*buildId,\s*userId\)/);
  assert.match(appAddress, /if\s*\(fresh\s*&&\s*action\.sameScope\(\)\)\s*\{\s*setInfoState\(/);

  const checkout = readSrc('components/Build/AppAddress/DomainCheckoutPage.tsx');
  assert.match(
    checkout,
    /current:\s*\(\)\s*=>\s*flowGenRef\.current\s*===\s*gen\s*&&\s*stepRef\.current\s*===\s*from/
  );
});

test('removeDomain, changeAutoRenew, openBilling, and useHere isolate errors from checkout and surface failures during Rename', () => {
  const appAddress = readSrc('components/Build/AppAddress/index.tsx');
  const menuActions = appAddress.slice(
    appAddress.indexOf('async function removeDomain('),
    appAddress.indexOf('async function saveRename(')
  );
  assert.ok(menuActions.length > 0);
  assert.doesNotMatch(menuActions, /\bsetError\(/);
  assert.equal(
    (menuActions.match(/if\s*\(action\.sameScope\(\)\)\s*setLeaveError\(e\?\.message\s*\|\|\s*t\.actionFailed\);/g) || []).length,
    4
  );
  assert.match(
    appAddress,
    /\{\(leaving\s*\|\|\s*leaveError\)\s*&&\s*\([\s\S]*?<div\s+className=\{leaveNoticeClass\}\s+role=\{leaveError\s*\?\s*'alert'\s*:\s*'status'\}\s+data-tone=\{leaveError\s*\?\s*'error'\s*:\s*undefined\}>/
  );
  assert.match(
    appAddress,
    /const\s+leaveNoticeClass\s*=\s*css`[\s\S]*?z-index:\s*10002000;/
  );
});

test('HeaderMenu notifies onOpenChange on every close/open path and AddressMenuView clears confirming', () => {
  const headerChip = readSrc('components/Build/HeaderChip.tsx');
  assert.match(headerChip, /onOpenChange\?:\s*\(open:\s*boolean\)\s*=>\s*void/);
  assert.match(headerChip, /function\s+setMenuContext\(/);
  assert.match(headerChip, /if\s*\(event\.key\s*===\s*'Escape'\)\s*setMenuContext\(null\)/);
  assert.match(headerChip, /function\s+handleHide\(\)\s*\{[\s\S]*?setMenuContext\(null\)/);

  const views = readSrc('components/Build/AppAddress/views.tsx');
  assert.match(
    views,
    /<HeaderMenu\s+items=\{items\}\s+label=\{shownHost\}\s+onOpenChange=\{\(\)\s*=>\s*setConfirming\(0\)\}/
  );
});

test('openOwnFlow relies on the guarded useEffect instead of issuing a duplicate loadDomainPurchase call', () => {
  const checkout = readSrc('components/Build/AppAddress/DomainCheckoutPage.tsx');
  const openOwnFlowMatch = checkout.match(/function\s+openOwnFlow\(\)\s*\{([\s\S]*?)\n  \}/);
  assert.ok(openOwnFlowMatch, 'openOwnFlow must exist');
  assert.doesNotMatch(openOwnFlowMatch[1], /loadDomainPurchase/);
  assert.match(
    checkout,
    /useEffect\(\(\)\s*=>\s*\{\s*if\s*\(step\?\.kind\s*!==\s*'intro'\s*\|\|\s*purchase\)\s*return;\s*let\s+cancelled\s*=\s*false;\s*loadDomainPurchase\(\{\s*buildId\s*\}\)/
  );
});

test('SelectBuildsModal and TransactionModal preserve async initialBuild.domains across selection', () => {
  const selectBuilds = readSrc('containers/Chat/Modals/TransactionModal/SelectBuildsModal.tsx');
  assert.match(
    selectBuilds,
    /useEffect\(\(\)\s*=>\s*\{[\s\S]*?selected[\s\S]*?setSelection\(/
  );

  const txModal = readSrc('containers/Chat/Modals/TransactionModal/index.tsx');
  assert.match(txModal, /function\s+mergeInitialBuildDomains\(/);
  assert.match(
    txModal,
    /<SelectBuildsModal[\s\S]*?onDone=\{\(builds\)\s*=>\s*\{\s*const\s+merged\s*=\s*mergeInitialBuildDomains\(builds\)/
  );
});

test('AddressMenuView omits domains on other owned apps and never renders destructive remove buttons for other apps', () => {
  assert.equal(ADDRESS_TEXT.en.removeFrom('Space', 'a.com'), 'Remove a.com from Space');
  assert.equal(ADDRESS_TEXT.en.removeFrom('', 'a.com'), 'Remove a.com from that app');
  assert.equal(ADDRESS_TEXT.en.readyToUse, 'Ready to use');
  assert.equal(ADDRESS_TEXT.en.stillYours, 'Still yours');
  assert.equal(ADDRESS_TEXT.en.takeBackTitle('a.com'), 'Take back a.com?');

  const views = readSrc('components/Build/AppAddress/views.tsx');
  assert.doesNotMatch(views, /onRemoveElsewhere/);
  assert.doesNotMatch(views, /removeFromConfirm/);
  assert.match(views, /const\s+readyToUseDomains\s*=\s*\(otherDomains\s*\|\|\s*\[\]\)\.filter\(\(domain\)\s*=>\s*!domain\.domainId\)/);
  assert.match(views, /const\s+transferredDomains\s*=\s*\(otherDomains\s*\|\|\s*\[\]\)\.filter\(\(domain\)\s*=>\s*Boolean\(domain\.domainId\)\s*&&\s*!domain\.appIsYours\)/);
  assert.match(views, /onManageTransferred/);
});

test('Item 7: Porkbun "I confirmed the email" uses inline micro-confirm, canonical server update, and EN/KO copy', () => {
  assert.equal(ADDRESS_TEXT.en.confirmEmailButton(false), 'I confirmed the email');
  assert.equal(ADDRESS_TEXT.en.confirmEmailButton(true), 'My parent confirmed it');
  assert.equal(ADDRESS_TEXT.en.confirmEmailQuestion(false), 'Did you tap the link in Porkbun’s email?');
  assert.equal(ADDRESS_TEXT.en.confirmEmailQuestion(true), 'Did your parent tap the link in Porkbun’s email?');
  assert.equal(ADDRESS_TEXT.en.confirmEmailYes(false), 'Yes, I tapped it');
  assert.equal(ADDRESS_TEXT.en.confirmEmailYes(true), 'Yes, they did');
  assert.equal(ADDRESS_TEXT.en.confirmEmailNotYet, 'Not yet');
  assert.equal(ADDRESS_TEXT.en.confirmEmailSuccess('themathlab.app'), 'All set — themathlab.app is fully yours.');
  assert.doesNotMatch(ADDRESS_TEXT.en.confirmEmailHelper, /day 18|polling|api/i);

  assert.equal(ADDRESS_TEXT.ko.confirmEmailButton(false), '이메일 확인했어요');
  assert.equal(ADDRESS_TEXT.ko.confirmEmailButton(true), '부모님이 확인했어요');
  assert.equal(ADDRESS_TEXT.ko.confirmEmailNotYet, '아직이요');
  assert.match(ADDRESS_TEXT.ko.confirmEmailSuccess('themathlab.app'), /themathlab\.app/);

  const helperIndex = readSrc('contexts/requestHelpers/index.ts');
  assert.match(helperIndex, /'confirmDomainVerification'/);
  const buildHelper = readSrc('contexts/requestHelpers/build.ts');
  assert.match(buildHelper, /async\s+confirmDomainVerification\(/);
  assert.match(buildHelper, /\/verification\/confirm/);

  const steps = readSrc('components/Build/AppAddress/checkout/steps.tsx');
  assert.match(steps, /\{isPorkbun && onConfirmVerification \?/);
  assert.match(steps, /t\.confirmEmailQuestion\(parentClicks\)/);
  assert.match(steps, /t\.confirmEmailNotYet/);
  const orderStatusSlice = steps.slice(steps.indexOf('export function OrderStatusView('));
  const pausedIdx = orderStatusSlice.indexOf("order.stage === 'paused_verification'");
  const liveVerifiedIdx = orderStatusSlice.indexOf("['one_step_left', 'live'].includes(order.stage)");
  assert.ok(pausedIdx > 0 && liveVerifiedIdx > pausedIdx, 'paused_verification must win over stale verified progress');

  const checkout = readSrc('components/Build/AppAddress/DomainCheckoutPage.tsx');
  assert.match(checkout, /confirmDomainVerification\(\{\s*buildId,\s*orderId:\s*targetOrderId\s*\}\)/);
  assert.match(checkout, /if\s*\(result\?\.status\s*===\s*'verified'\)/);
  assert.match(checkout, /refreshDomainProgress\(buildId\)/);
});
