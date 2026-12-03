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
  isBattleLocked
} from '../WordBattle';
import { useChatContext } from '~/contexts';
import {
  buildPosObj,
  definitionsByPos,
  DefinitionOrder,
  normalizeDefinitionOrder,
  normalizePosOrder
} from './wordShape';

const modalBodyCls = css`
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
`;

const gateWrapCls = css`
  width: 100%;
  padding: 1.8rem 2rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.2rem 1.5rem;
  }
`;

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
  const onEditWord = useChatContext((v) => v.actions.onEditWord);
  const onApplyAIGeneratedDefinitions = useChatContext(
    (v) => v.actions.onApplyAIGeneratedDefinitions
  );
  const onSetWordsObj = useChatContext((v) => v.actions.onSetWordsObj);
  const [selectedTab, setSelectedTab] = useState<'dictionary' | 'edit'>(
    'dictionary'
  );
  // A re-hunt opened from the RAN AWAY card hides the definitions meanwhile.
  const [hunting, setHunting] = useState(false);
  const [pendingAIDefinitions, setPendingAIDefinitions] = useState<{
    partOfSpeechOrder: string[];
    partOfSpeeches: any;
  } | null>(null);
  const wordObj = useMemo(() => {
    return wordsObj[word] || {};
  }, [word, wordsObj]);

  const {
    deletedDefIds: rawDeletedDefIds,
    definitionOrder: rawDefinitionOrder,
    bonusRouletteOpen = false,
    partOfSpeechOrder: rawPartOfSpeechOrder
  } = wordObj;
  const deletedDefIds = useMemo<number[]>(
    () => (Array.isArray(rawDeletedDefIds) ? rawDeletedDefIds : []),
    [rawDeletedDefIds]
  );
  // Every shape read defensively (wordShape.ts): a part of speech, an order
  // or a definition list that is missing or malformed is skipped.
  const partOfSpeeches = useMemo(() => definitionsByPos(wordObj), [wordObj]);
  const posObj = useMemo(() => buildPosObj(partOfSpeeches), [partOfSpeeches]);
  // Follows the word as it changes while the modal is open (a battle's
  // unlocked definitions arrive after the first render).
  const definitionOrder = useMemo(
    () => normalizeDefinitionOrder(rawDefinitionOrder, partOfSpeeches),
    [rawDefinitionOrder, partOfSpeeches]
  );
  const posOrder = useMemo(
    () =>
      normalizePosOrder(rawPartOfSpeechOrder).filter(
        (pos) => Object.keys(posObj[pos] || {}).length > 0
      ),
    [rawPartOfSpeechOrder, posObj]
  );

  useEffect(() => {
    if (posOrder.length === 0 || hunting) {
      setSelectedTab('dictionary');
    }
  }, [posOrder, hunting]);

  const title = useMemo(() => {
    if (selectedTab === 'edit') return `Edit Definitions of "${word}"`;
    return word;
  }, [selectedTab, word]);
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
    if (pendingAIDefinitions) {
      // The wheel only writes definitions for a word that had none; one that
      // already had them keeps its own (and any order edits).
      if (posOrder.length === 0) {
        onApplyAIGeneratedDefinitions({
          word,
          ...pendingAIDefinitions
        });
      }
      // Spun (or found already spun): the first spin is used either way.
      onSetWordsObj({ content: word, bonusRouletteOpen: false });
    }
    onHide();
  }, [
    onApplyAIGeneratedDefinitions,
    onHide,
    onSetWordsObj,
    pendingAIDefinitions,
    posOrder.length,
    word
  ]);

  return (
    <Modal
      modalKey="WordModal"
      isOpen
      size={selectedTab === 'edit' ? 'lg' : 'md'}
      title={title}
      onClose={handleClose}
      bodyPadding={0}
    >
      <div className={modalBodyCls}>
        {posOrder.length > 0 && !hunting && (
          <FilterBar
            style={{
              marginBottom: 0,
              borderBottom: '1px solid var(--ui-border)'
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
        {selectedTab === 'dictionary' && isBattleLocked(wordObj) && (
          <>
            <div className={gateWrapCls}>
              <WordBattleGate
                wordObj={{ ...wordObj, content: typedWord || word }}
                onUnlocked={() => {}}
              />
            </div>
            <ModalFooter>
              <Button variant="ghost" onClick={handleClose}>
                Close
              </Button>
            </ModalFooter>
          </>
        )}
        {selectedTab === 'dictionary' && !isBattleLocked(wordObj) && (
          <DictionaryTab
            header={
              <BattleTrophy
                wordObj={{ ...wordObj, content: word }}
                onHuntingChange={setHunting}
              />
            }
            concealed={hunting}
            footerNote={<BattleExamples examples={wordObj.examples} />}
            deletedDefIds={deletedDefIds}
            definitionOrder={editedDefinitionOrder}
            onClose={handleClose}
            onAIDefinitionsGenerated={setPendingAIDefinitions}
            posObj={posObj}
            posOrder={posOrder}
            bonusRouletteOpen={!!bonusRouletteOpen}
            bonusRouletteSpun={Boolean(pendingAIDefinitions)}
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
