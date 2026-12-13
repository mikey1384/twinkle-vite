import PrivateEntry from './PrivateEntry';
import React, { useState, useMemo } from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import WordModal from '../WordModal';
import { dictionaryView } from '../WordModal/wordShape';
import { unavailableDefinition } from '~/helpers/wordDefinitions';
import PosBlock from './PosBlock';
import WordBattleGate, {
  BattleExamples,
  BattleTrophy,
  isBattleLocked,
  wordIdOf
} from '../WordBattle';
import { css } from '@emotion/css';

export default function Definition({
  style,
  wordObj: givenWordObj,
  isNewWord,
  canHit,
  onWordMasterBreak
}: {
  style?: React.CSSProperties;
  wordObj: any;
  isNewWord?: boolean;
  canHit?: boolean;
  onWordMasterBreak?: (status: any) => void;
}) {
  const [wordModalShown, setWordModalShown] = useState(false);
  // A word battle hands its definitions over here when it ends.
  const [unlocked, setUnlocked] = useState<Record<string, any> | null>(null);
  // A re-hunt opened from the RAN AWAY card hides the definitions meanwhile.
  const [hunting, setHunting] = useState(false);
  const wordObj = useMemo(
    () =>
      // A form-of word (running) unlocks its lemma's (run) definitions.
      unlocked && Number(unlocked.id) === wordIdOf(givenWordObj)
        ? {
            ...givenWordObj,
            ...unlocked,
            content: givenWordObj.content,
            id: givenWordObj.id ?? unlocked.id
          }
        : givenWordObj,
    [givenWordObj, unlocked]
  );
  const battleLocked = isBattleLocked(wordObj);
  const editButtonShown = useMemo(
    () => Boolean(wordObj.id) && !isNewWord && !canHit && !battleLocked,
    [wordObj.id, isNewWord, canHit, battleLocked]
  );
  const { parts, order, posOrder } = useMemo(() => dictionaryView(wordObj), [wordObj]);

  if (givenWordObj.dictionaryOnly) {
    return <PrivateEntry entry={givenWordObj} style={{ padding: '1rem', position: 'relative', ...style }} />;
  }
  if (givenWordObj.needsPrivateLookup) {
    return <p style={{ padding: '1rem', ...style }}>{givenWordObj.nonCollectibleReason}</p>;
  }
  if (battleLocked) {
    return (
      <div style={{ padding: '1rem', position: 'relative', ...style }}>
        <WordBattleGate wordObj={wordObj} onUnlocked={setUnlocked} />
      </div>
    );
  }

  return (
    <div
      style={{
        padding: '1rem',
        position: 'relative',
        ...style
      }}
    >
      <BattleTrophy wordObj={wordObj} onHuntingChange={setHunting} onUnlocked={setUnlocked} />
      {editButtonShown && (
        <div style={{ position: 'absolute', top: 0, right: 0 }}>
          <Button
            className={css`
              opacity: 0.8;
              @media (hover: hover) and (pointer: fine) {
                &:hover {
                  opacity: 1;
                }
              }
            `}
            variant="soft"
            tone="raised"
            onClick={() => setWordModalShown(true)}
          >
            {posOrder.length > 0 ? (
              <>
                <Icon icon="pencil-alt" />
                <span style={{ marginLeft: '0.7rem' }}>Edit</span>
              </>
            ) : 'Details'}
          </Button>
        </div>
      )}
      <div style={hunting ? { visibility: 'hidden' } : undefined} aria-hidden={hunting || undefined}>
        {posOrder.length === 0 ? (
          <p style={{ fontSize: '1.5rem', padding: '1rem 0' }}>
            {(wordObj.isNew || wordObj.canCollect) && !wordObj.id
              ? wordObj.collectOnly
                ? 'Collect this phrase to unlock its meaning.'
                : 'Submit this word to unlock its meaning.'
              : unavailableDefinition}
          </p>
        ) : (
          <>
            {posOrder.map((pos) => (
              <PosBlock key={pos} wordObj={{ ...parts, definitionOrder: order }} pos={pos} />
            ))}
            <BattleExamples examples={wordObj.examples} word={wordObj.content} />
          </>
        )}
      </div>
      {wordModalShown && (
        <WordModal
          key={wordObj.content}
          onHide={() => setWordModalShown(false)}
          word={wordObj.content}
          onWordMasterBreak={onWordMasterBreak}
        />
      )}
    </div>
  );
}
