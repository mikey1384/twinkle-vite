import React from 'react';
import { unavailableDefinition } from '~/helpers/wordDefinitions';
import PosBlock from './PosBlock';
import type { SpinDefinitions } from './EmptyDictionary/BonusRoulette';
import EmptyDictionary from './EmptyDictionary';
import Button from '~/components/Button';
import ModalFooter from '~/components/Modal/Footer';
import ErrorBoundary from '~/components/ErrorBoundary';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

const dictionaryBodyCls = css`
  display: grid;
  gap: 1.6rem;
  width: 100%;
  min-width: 0;
  padding: 1.8rem 2.4rem 2.2rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.4rem 1.6rem 1.8rem;
  }
`;

const definitionsCls = css`
  display: grid;
  gap: 1.8rem;
  min-width: 0;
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
  firstDiscoverer = false,
  onWordMasterBreak,
  onContinueToBattle,
  header,
  footerNote,
  lookingUp = false,
  concealed = false
}: {
  header?: React.ReactNode;
  footerNote?: React.ReactNode;
  // A re-hunt is open over this word: its definitions stay out of sight
  // (space kept) until it ends.
  lookingUp?: boolean;
  concealed?: boolean;
  deletedDefIds: number[];
  definitionOrder: { [key: string]: number[] };
  onClose: () => void;
  onAIDefinitionsGenerated: (data: SpinDefinitions) => void;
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
  firstDiscoverer?: boolean;
  onContinueToBattle: () => void;
  onWordMasterBreak?: (status: any) => void;
}) {
  return (
    <ErrorBoundary componentPath="Chat/Body/Collect/Vocabulary/WordModal/DictionaryTab">
      <div className={dictionaryBodyCls}>
        {header}
        <div
          className={definitionsCls}
          style={concealed ? { visibility: 'hidden' } : undefined}
          aria-hidden={concealed || undefined}
        >
          {!posOrder.length && (
            <p role="status" style={{ fontSize: '1.5rem' }}>
              {lookingUp ? 'Looking up the definition…' : unavailableDefinition}
            </p>
          )}
          {posOrder.map((pos) => (
            <PosBlock
              key={pos}
              partOfSpeech={pos}
              contentObj={posObj[pos]}
              deletedDefIds={deletedDefIds}
              definitionIds={definitionOrder?.[pos]}
            />
          ))}
          {footerNote}
          {/* Docked under the definitions while the first spin is unused;
              the full card when the word has no definitions yet. */}
          {bonusRouletteOpen && (
            <EmptyDictionary
              word={word}
              variant={posOrder.length > 0 ? 'dock' : 'card'}
              firstDiscoverer={firstDiscoverer}
              onContinueToBattle={onContinueToBattle}
              alreadySpun={bonusRouletteSpun}
              onAIDefinitionsGenerated={onAIDefinitionsGenerated}
              onWordMasterBreak={onWordMasterBreak}
            />
          )}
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
