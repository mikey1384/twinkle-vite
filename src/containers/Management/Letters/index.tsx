import React, { useEffect, useState } from 'react';
import Button from '~/components/Button';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { ADMIN_USER_ID } from '~/constants/defaultValues';
import { useAppContext, useKeyContext } from '~/contexts';
import LetterCard, { cardClass } from './LetterCard';
import LetterEditor from './LetterEditor';
import { Letter, LetterDraft, placeholdersIn, readDraft } from './helpers';

const BLANK: LetterDraft = { title: '', note: '', subject: '', body: '' };

export default function Letters() {
  const userId = useKeyContext((v) => v.myState.userId);
  const { loadLetters, addLetter, saveLetter, setLetterDeleted } =
    useAppContext((v) => v.requestHelpers);
  const isMikey = userId === ADMIN_USER_ID;
  const [letters, setLetters] = useState<Letter[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(() => !!readDraft(0));
  // What he fills in is about one parent, so it is never saved anywhere.
  const [values, setValues] = useState<Record<string, string>>({});
  const [removed, setRemoved] = useState<Letter | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [undoError, setUndoError] = useState(false);

  useEffect(() => {
    if (isMikey) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMikey]);

  if (!isMikey) return <InvalidPage />;
  if (failed)
    return (
      <div className={pageClass}>
        <p>The letters didn’t load.</p>
        <Button color="theme" onClick={load}>
          Try again
        </Button>
      </div>
    );
  if (!letters) return <Loading />;
  const allPlaceholders = placeholdersIn(
    ...letters.flatMap((letter) => [letter.subject, letter.body])
  );
  const anyFilled = Object.values(values).some((value) => value.trim());

  return (
    <div className={pageClass}>
      <div className="top">
        <p>
          Fill in the parts in [brackets], then copy. What you fill in carries
          over to every letter and isn’t saved. Nothing is sent from here.
        </p>
        <div className="buttons">
          {anyFilled && (
            <Button
              variant="outline"
              color="neutral"
              onClick={() => setValues({})}
            >
              Clear what I filled in
            </Button>
          )}
          {!adding && (
            <Button color="theme" icon="plus" onClick={() => setAdding(true)}>
              New letter
            </Button>
          )}
        </div>
      </div>
      {removed && (
        <div className="removed" role="status">
          <span>
            {undoError
              ? 'It didn’t come back. Please try again.'
              : `Removed “${removed.title}”.`}
          </span>
          <Button
            size="sm"
            variant="outline"
            color="neutral"
            disabled={undoing}
            onClick={handleUndo}
          >
            Undo
          </Button>
        </div>
      )}
      {adding && (
        <section className={cardClass}>
          <LetterEditor
            letterId={0}
            initial={readDraft(0) || BLANK}
            placeholders={allPlaceholders}
            onCancel={() => setAdding(false)}
            onSave={async (draft) => {
              const { letter } = await addLetter(draft);
              setLetters((all) => [...(all || []), letter]);
              setAdding(false);
            }}
          />
        </section>
      )}
      {letters.map((letter) => (
        <LetterCard
          key={letter.id}
          letter={letter}
          allPlaceholders={allPlaceholders}
          values={values}
          onChangeValue={(name, value) =>
            setValues((all) => ({ ...all, [name]: value }))
          }
          onSave={async (draft) => {
            const { letter: saved } = await saveLetter(letter.id, draft);
            replace(saved);
          }}
          onDelete={async () => {
            await setLetterDeleted(letter.id, true);
            setLetters((all) =>
              (all || []).filter(({ id }) => id !== letter.id)
            );
            setUndoError(false);
            setRemoved(letter);
          }}
        />
      ))}
    </div>
  );

  function replace(saved: Letter) {
    setLetters((all) =>
      [...(all || []).filter(({ id }) => id !== saved.id), saved].sort(
        (a, b) => a.id - b.id
      )
    );
  }

  async function load() {
    setFailed(false);
    try {
      const data = await loadLetters();
      setLetters(data.letters);
    } catch {
      setFailed(true);
    }
  }

  async function handleUndo() {
    if (!removed || undoing) return;
    setUndoing(true);
    try {
      const { letter } = await setLetterDeleted(removed.id, false);
      replace(letter);
      setRemoved(null);
    } catch {
      setUndoError(true);
    } finally {
      setUndoing(false);
    }
  }
}

const pageClass = css`
  padding-bottom: 5rem;
  font-size: calc(15 * var(--px));
  .top,
  .removed {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: calc(12 * var(--px));
    padding: 0 1.8rem;
    @media (max-width: ${mobileMaxWidth}) {
      padding: 0 1.4rem;
    }
    p {
      flex: 1 1 calc(300 * var(--px));
      max-width: calc(620 * var(--px));
      margin: 0;
      line-height: 1.5;
      color: ${Color.darkerGray()};
    }
  }
  .removed {
    justify-content: flex-start;
    margin-top: calc(14 * var(--px));
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: calc(8 * var(--px));
  }
`;
