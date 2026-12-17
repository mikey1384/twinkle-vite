import PrivateEntry, { NotCollectibleBadge } from '../Definition/PrivateEntry';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import ModalFooter from '~/components/Modal/Footer';
import FilterBar from '~/components/FilterBar';
import DictionaryTab from './DictionaryTab';
import EditTab from './EditTab';
import Button from '~/components/Button';
import { mobileMaxWidth } from '~/constants/css';
import WordBattleGate, {
  BattleExamples,
  BattleTrophy,
  DiscovererMeta,
  isBattleLocked
} from '../WordBattle';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { wordLevelHash } from '~/constants/defaultValues';
import type { SpinDefinitions } from './DictionaryTab/EmptyDictionary/BonusRoulette';
import EmptyDictionary from './DictionaryTab/EmptyDictionary';
import {
  buildPosObj,
  dictionaryView,
  DefinitionOrder
} from './wordShape';

const modalBodyCls = css`
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
`;

const gateWrapCls = css`
  width: 100%;
  display: grid;
  gap: 1.6rem;
  padding: 1.8rem 2.4rem 2.2rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.4rem 1.6rem 1.8rem;
  }
`;

const headerCls = css`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  flex-wrap: wrap;
  min-width: 0;
`;

const headerWordCls = css`
  font-size: 2.6rem;
  line-height: 1.15;
  font-weight: 800;
  letter-spacing: -0.025em;
  color: #0f172a;
  overflow-wrap: anywhere;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 2.2rem;
  }
`;

const discoverLineCls = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  font-size: 1.3rem;
  color: #64748b;
  b {
    color: #334155;
    font-weight: 700;
  }
  &::before {
    content: '';
    flex: none;
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 2px;
    background: #f5b800;
    box-shadow: 0 0 0 3px #fff3c4;
  }
`;

// The word's level from wordLevelHash, with one star per level (Epic = 5).
export function WordLevelBadge({ level }: { level: number }) {
  const safeLevel = Math.max(1, Math.min(5, Math.round(Number(level) || 0)));
  if (!Number(level)) return null;
  const { label } = wordLevelHash[safeLevel] || wordLevelHash[1];
  const fill = LEVEL_FILLS[safeLevel] || LEVEL_FILLS[1];
  return (
    <span
      data-word-level={safeLevel}
      className={css`
        display: inline-flex;
        align-items: center;
        gap: 0.7rem;
        height: 2.6rem;
        padding: 0 0.9rem 0 1rem;
        border-radius: 8px;
        background: ${fill.bg};
        color: ${fill.ink};
        font-size: 1.1rem;
        font-weight: 800;
        letter-spacing: 0.09em;
        text-transform: uppercase;
        white-space: nowrap;
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.35),
          inset 0 -2px 0 ${fill.lip},
          0 1px 2px rgba(15, 23, 42, 0.2);
      `}
    >
      {label}
      <span aria-label={`${safeLevel} stars`} style={{ letterSpacing: '1px' }}>
        {'★'.repeat(safeLevel)}
      </span>
    </span>
  );
}

const LEVEL_FILLS: Record<number, { bg: string; ink: string; lip: string }> = {
  1: { bg: '#418ceb', ink: '#ffffff', lip: '#2f6fc4' },
  2: { bg: '#ec4899', ink: '#ffffff', lip: '#be3a7b' },
  3: { bg: '#f97316', ink: '#ffffff', lip: '#c75a10' },
  4: { bg: '#e11d48', ink: '#ffffff', lip: '#b3173a' },
  5: { bg: '#f5b800', ink: '#2b1d00', lip: '#d99b00' }
};

export default function WordModal({
  onHide,
  word,
  typedWord,
  onWordMasterBreak
}: {
  onHide: () => void;
  word: string;
  // The form the member saw when it differs from the word (a Wordle answer
  // ACIDS opens "acid"): the battle's spelling bee never asks for it.
  typedWord?: string;
  onWordMasterBreak?: (status: any) => void;
}) {
  const wordsObj = useChatContext((v) => v.state.wordsObj);
  const lookUpWord = useAppContext((v) => v.requestHelpers.lookUpWord);
  const onApplyServerWordObj = useChatContext((v) => v.actions.onApplyServerWordObj);
  const [privateEntry, setPrivateEntry] = useState<Record<string, any> | null>(null);
  const [lookupFinishedFor, setLookupFinishedFor] = useState('');
  const onEditWord = useChatContext((v) => v.actions.onEditWord);
  const onApplyAIGeneratedDefinitions = useChatContext(
    (v) => v.actions.onApplyAIGeneratedDefinitions
  );
  const onSetWordsObj = useChatContext((v) => v.actions.onSetWordsObj);
  const myUserId = useKeyContext((v) => v.myState.userId);
  const myUsername = useKeyContext((v) => v.myState.username);
  const [selectedTab, setSelectedTab] = useState<'dictionary' | 'edit'>(
    'dictionary'
  );
  // A re-hunt opened from the RAN AWAY card hides the definitions meanwhile.
  const [hunting, setHunting] = useState(false);
  const [pendingAIDefinitions, setPendingAIDefinitions] = useState<{
    partOfSpeechOrder: string[];
    partOfSpeeches: any;
  } | null>(null);
  // Spun in this modal session (by this member, or found already spun).
  const [pendingBattle, setPendingBattle] = useState<SpinDefinitions['battle']>();
  const [bonusSpun, setBonusSpun] = useState(false);
  // "Next · Battle <word>" was pressed: the roulette steps aside and the
  // gate starts the battle at once (Option A).
  const [battleRequested, setBattleRequested] = useState(false);
  const wordObj = useMemo(() => {
    return wordsObj[word] || {};
  }, [word, wordsObj]);

  const {
    deletedDefIds: rawDeletedDefIds,
    bonusRouletteOpen = false
  } = wordObj;
  const deletedDefIds = useMemo<number[]>(
    () => (Array.isArray(rawDeletedDefIds) ? rawDeletedDefIds : []),
    [rawDeletedDefIds]
  );
  // Every shape read defensively (wordShape.ts): a part of speech, an order
  // or a definition list that is missing or malformed is skipped.
  const { parts, order: definitionOrder, posOrder } = useMemo(
    () => dictionaryView(wordObj),
    [wordObj]
  );
  const posObj = useMemo(() => buildPosObj(parts), [parts]);
  const locked = isBattleLocked(wordObj);
  // A feed or Den snapshot can predate a repair. Opening it should never
  // record another search strike, start a spin or disclose a locked answer.
  const needsLookup = Boolean(
    lookUpWord && !locked && !posOrder.length && lookupFinishedFor !== word
  );
  useEffect(() => {
    if (!needsLookup) return;
    let cancelled = false;
    void lookUpWord(word, { dictionaryOnly: true })
      .then((entry: any) => {
        if (!cancelled && entry?.content === word && !entry.isNew) {
          if (entry.dictionaryOnly) setPrivateEntry(entry);
          else onApplyServerWordObj(entry);
        }
      })
      .catch(() => {
        // Keep the existing word and show the unavailable message.
      })
      .finally(() => {
        if (!cancelled) setLookupFinishedFor(word);
      });
    return () => { cancelled = true; };
    // Context helpers change identity on unrelated chat updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsLookup, word]);

  useEffect(() => {
    if (posOrder.length === 0 || hunting) {
      setSelectedTab('dictionary');
    }
  }, [posOrder, hunting]);

  const wordLevel = wordObj.dictionaryUnavailable
    ? 0
    : Number(wordObj.wordLevel || wordObj.battle?.wordLevel) || 0;
  // First-discoverer credit lasts across years. Only a registration is new.
  const isJustDiscovered = Boolean(
    wordObj.action === 'register' && myUserId && wordObj.userId === myUserId
  );
  const isFirstDiscoverer = Boolean(
    isJustDiscovered ||
      (myUserId && wordObj.wordCollectorId === myUserId) ||
      (myUsername && wordObj.discoverer?.username === myUsername)
  );
  const discoverer = wordObj.discoverer || (
    isFirstDiscoverer ? { username: myUsername, timeStamp: wordObj.wordDiscoveredAt } : null
  );
  const canSpin = bonusRouletteOpen && !wordObj.dictionaryUnavailable && !battleRequested;
  const header = useMemo(() => {
    if (selectedTab === 'edit') return `Edit Definitions of "${word}"`;
    return (
      <span className={headerCls}>
        <span className={headerWordCls}>{word}</span>
        <WordLevelBadge level={wordLevel} />
      </span>
    );
  }, [selectedTab, word, wordLevel]);
  // The member's reorder in the Edit tab; until then, the word's own order.
  const [definitionOrderEdit, setDefinitionOrderEdit] =
    useState<DefinitionOrder | null>(null);
  const editedDefinitionOrder = definitionOrderEdit ?? definitionOrder;
  const handleSetEditedDefinitionOrder = useCallback(
    (next: DefinitionOrder | ((prev: DefinitionOrder) => DefinitionOrder)) =>
      setDefinitionOrderEdit((prev) =>
        typeof next === 'function' ? next(prev ?? definitionOrder) : next
      ),
    [definitionOrder]
  );

  // Flush any Bonus Chance AI definitions regardless of how the modal closes
  // (footer Close, header ×, Escape, or backdrop click).
  const handleClose = useCallback(() => {
    // The wheel only writes definitions for a word that had none; one that
    // already had them keeps its own (and any order edits).
    if (pendingAIDefinitions && posOrder.length === 0) {
      onApplyAIGeneratedDefinitions({
        word,
        ...pendingAIDefinitions
      });
    }
    // Spun (or found already spun): the first spin is used either way.
    if (bonusSpun) {
      onSetWordsObj({
        content: word,
        bonusRouletteOpen: false,
        ...(pendingBattle ? { battle: pendingBattle } : {})
      });
    }
    onHide();
    // Context helpers change identity on unrelated chat updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    bonusSpun,
    onHide,
    pendingAIDefinitions,
    pendingBattle,
    posOrder.length,
    word
  ]);

  // A locked word's spin carries no definitions (they stay on the server
  // until its battle): nothing to apply, only the spin to remember.
  const handleAIDefinitionsGenerated = useCallback(
    ({ battle, ...data }: SpinDefinitions) => {
      setBonusSpun(true);
      // An empty legacy dictionary can become battle-locked when the spin
      // creates its first definitions. Keep the wheel mounted through payout.
      if (battle && !locked) setPendingBattle(battle);
      const hasDefinitions =
        data?.partOfSpeeches &&
        typeof data.partOfSpeeches === 'object' &&
        Object.values(data.partOfSpeeches).some(
          (list) => Array.isArray(list) && list.length > 0
        );
      if (hasDefinitions) setPendingAIDefinitions(data);
    },
    [locked]
  );

  const handleContinueToBattle = useCallback(() => {
    if (pendingBattle) {
      onSetWordsObj({ content: word, battle: pendingBattle, bonusRouletteOpen: false });
      setPendingBattle(undefined);
    }
    setBattleRequested(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingBattle, word]);

  const entry = privateEntry?.content === word ? privateEntry : wordObj;
  if (entry.dictionaryOnly) {
    return (
      <Modal
        modalKey="WordModal"
        isOpen
        size="md"
        header={
          <span className={headerCls}>
            <span className={headerWordCls}>{word}</span>
            <NotCollectibleBadge />
          </span>
        }
        onClose={onHide}
      >
        <PrivateEntry entry={entry} showBadge={false} />
        <ModalFooter>
          <Button variant="ghost" onClick={onHide}>Close</Button>
        </ModalFooter>
      </Modal>
    );
  }

  return (
    <Modal
      modalKey="WordModal"
      isOpen
      size={selectedTab === 'edit' ? 'lg' : 'md'}
      header={header}
      onClose={handleClose}
      bodyPadding={0}
    >
      <div className={modalBodyCls}>
        {posOrder.length > 0 && !hunting && (
          <FilterBar
            variant="underline"
            style={{
              marginBottom: 0
            }}
          >
            <nav
              className={selectedTab === 'dictionary' ? 'active' : ''}
              onClick={() => setSelectedTab('dictionary')}
            >
              Dictionary
            </nav>
            <nav
              className={selectedTab === 'edit' ? 'active' : ''}
              onClick={() => setSelectedTab('edit')}
            >
              Edit
            </nav>
          </FilterBar>
        )}
        {selectedTab === 'dictionary' && locked && (
          <>
            <div className={gateWrapCls}>
              {isJustDiscovered ? (
                <div className={discoverLineCls}>
                  <span>
                    <b>New word discovered.</b> You&apos;re the first to find it.
                  </span>
                </div>
              ) : (
                <DiscovererMeta discoverer={discoverer} align="left" />
              )}
              {/* Option A: the word's open Bonus Chance sits above its
                  monster; after the spin, Next battles it at once. */}
              {(canSpin || (bonusSpun && !battleRequested)) && (
                <EmptyDictionary
                  word={word}
                  variant="card"
                  firstDiscoverer={isFirstDiscoverer}
                  battleWord={String(wordObj.battle?.word || word)}
                  battleLevel={wordLevel || 3}
                  onAIDefinitionsGenerated={handleAIDefinitionsGenerated}
                  onWordMasterBreak={onWordMasterBreak}
                  onContinueToBattle={handleContinueToBattle}
                />
              )}
              <WordBattleGate
                wordObj={{ ...wordObj, content: typedWord || word }}
                onUnlocked={() => {}}
                autoStartBattle={battleRequested}
              />
            </div>
            <ModalFooter>
              <Button variant="ghost" onClick={handleClose}>
                Close
              </Button>
            </ModalFooter>
          </>
        )}
        {selectedTab === 'dictionary' && !locked && (
          <DictionaryTab
            header={
              wordObj.battle?.status === 'won' || wordObj.battle?.status === 'lost' ? (
                <BattleTrophy
                  wordObj={{ ...wordObj, content: word }}
                  onHuntingChange={setHunting}
                />
              ) : discoverer?.username ? (
                <DiscovererMeta discoverer={discoverer} align="left" />
              ) : null
            }
            lookingUp={needsLookup}
            concealed={hunting}
            footerNote={posOrder.length > 0 && <BattleExamples examples={wordObj.examples} word={word} />}
            deletedDefIds={deletedDefIds}
            definitionOrder={editedDefinitionOrder}
            onClose={handleClose}
            onAIDefinitionsGenerated={handleAIDefinitionsGenerated}
            posObj={posObj}
            posOrder={posOrder}
            bonusRouletteOpen={!!canSpin && !needsLookup}
            onContinueToBattle={handleContinueToBattle}
            bonusRouletteSpun={bonusSpun}
            firstDiscoverer={isFirstDiscoverer}
            word={word}
            onWordMasterBreak={onWordMasterBreak}
          />
        )}
        {selectedTab === 'edit' && (
          <EditTab
            deletedDefIds={deletedDefIds}
            originalDefinitionOrder={definitionOrder}
            editedDefinitionOrder={editedDefinitionOrder}
            onEditWord={onEditWord}
            onHide={handleClose}
            originalPosOrder={posOrder}
            posObj={posObj}
            onSetEditedDefinitionOrder={handleSetEditedDefinitionOrder}
            word={word}
          />
        )}
      </div>
    </Modal>
  );
}
