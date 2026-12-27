import React, { useState } from 'react';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';
import ChoiceRound from './ChoiceRound';
import { Head, LevelPicker, messageOf } from './shared';
import type { StartedRound } from './types';

export default function Grammar() {
  const startLearnerRound = useAppContext(
    (v) => v.requestHelpers.startLearnerRound
  );
  const [level, setLevel] = useState(1);
  const [round, setRound] = useState<StartedRound | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  return (
    <>
      <Head title="Grammar" />
      {round ? (
        <ChoiceRound
          key={round.roundId}
          round={round}
          againLabel="Do another round"
          onAgain={() => setRound(null)}
        />
      ) : (
        <>
          <LevelPicker level={level} disabled={busy} onPick={setLevel} />
          {error && <p role="alert">{error}</p>}
          <Button color="logoBlue" loading={busy} disabled={busy} onClick={handleStart}>
            Start
          </Button>
        </>
      )}
    </>
  );

  async function handleStart() {
    setBusy(true);
    setError('');
    try {
      setRound(await startLearnerRound({ part: 'grammar', level }));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }
}
