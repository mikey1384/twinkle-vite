import React from 'react';
import PosBlock from './PosBlock';
import EmptyDictionary from './EmptyDictionary';
import Button from '~/components/Button';
import ModalFooter from '~/components/Modal/Footer';
import ErrorBoundary from '~/components/ErrorBoundary';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

const dictionaryBodyCls = css`
  display: block;
  width: 100%;
  min-width: 0;
  padding: 1.8rem 2rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.2rem 1.5rem;
  }
`;

export default function DictionaryTab({
  deletedDefIds,
  definitionOrder,
  onClose,
  onAIDefinitionsGenerated,
  posObj,
  posOrder,
  bonusRouletteOpen,
  bonusRouletteSpun = false,
  word,
  onWordMasterBreak,
  header,
  footerNote,
  concealed = false
}: {
  header?: React.ReactNode;
  footerNote?: React.ReactNode;
  // A re-hunt is open over this word: its definitions stay out of sight
  // (space kept) until it ends.
  concealed?: boolean;
  deletedDefIds: number[];
  definitionOrder: { [key: string]: number[] };
  onClose: () => void;
  onAIDefinitionsGenerated: (data: {
    partOfSpeechOrder: string[];
    partOfSpeeches: any;
  }) => void;
  posObj: { [key: string]: { [key: number]: { title: string } } };
  posOrder: string[];
  // The word's first Bonus Chance spin is unused although it has definitions
  // (they came free at discovery): the roulette stays on offer.
  bonusRouletteOpen: boolean;
  // Set once the member has spun in this modal session so returning from Edit
  // never re-shows the "Bonus Chance (500)" button while keeping an active
  // BonusRoulette mounted for its full spin + outcome display.
  bonusRouletteSpun?: boolean;
  word: string;
  onWordMasterBreak?: (status: any) => void;
}) {
  // Its own spin changes neither until the modal closes (WordModal.handleClose).
  const bonusChanceShown = posOrder.length === 0 || bonusRouletteOpen;

  return (
    <ErrorBoundary componentPath="Chat/Body/Collect/Vocabulary/WordModal/DictionaryTab">
      <div className={dictionaryBodyCls}>
        {header}
        <div
          style={concealed ? { visibility: 'hidden' } : undefined}
          aria-hidden={concealed || undefined}
        >
          {posOrder.map((pos, index) => {
            return (
              <PosBlock
                key={pos}
                partOfSpeech={pos}
                contentObj={posObj[pos]}
                deletedDefIds={deletedDefIds}
                definitionIds={definitionOrder?.[pos]}
                style={{ marginTop: index > 0 ? '1.8rem' : 0 }}
              />
            );
          })}
          {bonusChanceShown && (
            <div style={{ marginTop: posOrder.length > 0 ? '2rem' : 0 }}>
              <EmptyDictionary
                word={word}
                alreadySpun={bonusRouletteSpun}
                onAIDefinitionsGenerated={onAIDefinitionsGenerated}
                onWordMasterBreak={onWordMasterBreak}
              />
            </div>
          )}
          {footerNote}
        </div>
      </div>
      <ModalFooter>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </ModalFooter>
    </ErrorBoundary>
  );
}
