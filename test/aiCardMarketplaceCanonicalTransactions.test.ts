import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

function readSource(path: string) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
}

test('asset transfer sockets apply canonical balances instead of coin deltas', () => {
  const source = readSource(
    'src/containers/App/Header/hooks/useAPISocket/useAICardSocket.ts'
  );

  assert.match(source, /reconcileCurrentUserCoins\(fromCoins\)/);
  assert.match(source, /reconcileCurrentUserCoins\(toCoins\)/);
  assert.doesNotMatch(source, /currentTwinkleCoins\s*[+-]\s*coins/);
});

test('offer cancellation applies the canonical requester card from the relay', () => {
  const source = readSource(
    'src/containers/App/Header/hooks/useAPISocket/useAICardSocket.ts'
  );

  assert.match(source, /onUpdateAICard\(\{ cardId, newState: card \}\)/);
  assert.doesNotMatch(
    source,
    /onUpdateAICard\(\{\s*cardId,\s*newState: \{ myOffer: null \}/
  );
});

test('marketplace relays apply canonical balances in every affected tab', () => {
  const source = readSource(
    'src/containers/App/Header/hooks/useAPISocket/useAICardSocket.ts'
  );

  assert.match(source, /'canonical_coin_balance_updated'/);
  assert.match(source, /handleCanonicalCoinBalanceUpdate/);
  assert.match(source, /reconcileCurrentUserCoins\(coins\)/);
  assert.match(source, /applyCanonicalCoinsAndReconcile\(\{/);
});

test('transactions retain a client request id until the server confirms them', () => {
  const modal = readSource(
    'src/containers/Chat/Modals/TransactionModal/index.tsx'
  );
  const requestIdentity = readSource(
    'src/containers/Chat/Modals/TransactionModal/pendingTransactionRequest.ts'
  );
  const requestHelper = readSource('src/contexts/requestHelpers/chat.ts');

  assert.match(modal, /getTransactionClientRequestId\(/);
  assert.match(modal, /clearPendingTransactionRequest\(/);
  assert.match(requestIdentity, /getPendingRequestStorageKey/);
  assert.match(requestIdentity, /window\.localStorage/);
  assert.doesNotMatch(requestIdentity, /sessionStorage/);
  assert.match(
    requestHelper,
    /\{ type, wanted, offered, targetId, clientRequestId \}/
  );
});

test('trade cancellation UI follows the canonical HTTP result and cannot relay terminal state', () => {
  const buttons = readSource(
    'src/containers/Chat/Modals/TransactionModal/TransactionHandler/ButtonsContainer/index.tsx'
  );

  assert.match(buttons, /const result = await closeTransaction\(/);
  assert.match(buttons, /const confirmedCancelReason = result\.cancelReason/);
  assert.doesNotMatch(buttons, /socket\.emit\(/);
});

test('trade acceptance closes only after the canonical request succeeds', () => {
  const buttons = readSource(
    'src/containers/Chat/Modals/TransactionModal/TransactionHandler/ButtonsContainer/TradeButtons.tsx'
  );

  assert.match(buttons, /if \(isDisabled\) \{[\s\S]*?return;[\s\S]*?\}/);
  // closes at the end of the successful path; a failed request throws past
  // it to the confirm modal (no catch since 10-09)
  const accept = buttons.slice(buttons.indexOf('async function handleAcceptClick()'));
  assert.match(
    accept,
    /await acceptTrade\([\s\S]*?setReviewSnapshot\(null\);\s+(?:trackEvent\('trade_action',\s*\{\s*action:\s*'accept'\s*\}\);\s+)?onAcceptTrade\(\);\s+\} finally \{\s*setAccepting\(false\);/
  );
  assert.doesNotMatch(
    buttons,
    // bounded to one finally block (an unbounded span crossed functions)
    /finally \{[^}]*onAcceptTrade\(\);/
  );
});
