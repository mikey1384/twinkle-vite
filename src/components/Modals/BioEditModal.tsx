import React, { useState } from 'react';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import useEditPolish from '~/helpers/hooks/useEditPolish';
import { WritingPolishButton, WritingPolishPreview } from '~/components/WritingPolish';
import Input from '~/components/Texts/Input';
import { Color } from '~/constants/css';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { css } from '@emotion/css';
import { addEmoji, finalizeEmoji } from '~/helpers/stringHelpers';

const MAX_CHAR = 150;

export default function BioEditModal({
  onHide,
  onSubmit,
  ...props
}: {
  onHide: () => void;
  onSubmit: (arg: any) => void;
  firstLine?: string;
  secondLine?: string;
  thirdLine?: string;
}) {
  const { colorKey: doneColorKey } = useRoleColor('done', {
    fallback: 'blue'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [firstLine, setFirstLine] = useState(props.firstLine || '');
  const [secondLine, setSecondLine] = useState(props.secondLine || '');
  const [thirdLine, setThirdLine] = useState(props.thirdLine || '');

  const [error, setError] = useState('');
  const first = useEditPolish(firstLine, setFirstLine);
  const second = useEditPolish(secondLine, setSecondLine);
  const third = useEditPolish(thirdLine, setThirdLine);
  const reviewing = [first, second, third].some((field) => field.pending || !!field.preview);

  const footer = (
    <div>
      <Button
        variant="ghost"
        disabled={isSubmitting}
        onClick={onHide}
        style={{ marginRight: '0.7rem' }}
      >
        Cancel
      </Button>
      <Button
        color={doneColorKey && doneColorKey in Color ? doneColorKey : 'blue'}
        loading={isSubmitting}
        onClick={handleSubmit}
        disabled={
          reviewing || isSubmitting ||
          firstLine.length > MAX_CHAR ||
          secondLine.length > MAX_CHAR ||
          thirdLine.length > MAX_CHAR
        }
      >
        Submit
      </Button>
    </div>
  );

  return (
    <Modal
      modalKey="BioEditModal"
      isOpen={true}
      onClose={() => { if (!isSubmitting) onHide(); }}
      title="Edit Your Bio"
      size="md"
      footer={footer}
      className={css`
        b {
          color: ${Color.green()};
        }
        label {
          font-weight: 600;
          color: ${Color.darkerGray()};
        }
        input {
          margin-top: 0.5rem;
        }
        small {
          font-size: 1.2rem;
          color: ${Color.darkGray()};
        }
      `}
    >
      <div
        className={css`
          width: 100%;
          display: grid;
          grid-template-columns: 1fr;
          gap: 1.2rem;
        `}
      >
        <div>
          <div
            className={css`
              margin-bottom: 0.4rem;
            `}
          >
            <div
              className={css`
                font-size: 1.5rem;
                font-weight: 600;
                color: ${Color.darkerGray()};
                line-height: 1.45;
              `}
            >
              {`Write anything you want about yourself.`}
            </div>
            <div
              className={css`
                font-size: 1.25rem;
                color: ${Color.gray()};
                line-height: 1.55;
                margin-top: 0.15rem;
              `}
            >
              {`If you can't think of anything to write, use the questions below as prompts — you don't have to answer them.`}
            </div>
          </div>
          {renderLine(firstLine, setFirstLine, first, true)}
          <div
            className={css`
              margin-top: 0.6rem;
              background: ${Color.whiteGray()};
              border-left: 3px solid var(--ui-border);
              padding: 0.8rem 1rem;
              border-radius: 8px;
              color: ${Color.darkGray()};
              font-size: 1.35rem;
              line-height: 1.6;
            `}
          >
            <ul
              className={css`
                margin: 0;
                padding-left: 1.2rem;
                list-style-type: disc;
              `}
            >
              <li>{`If you're a Twinkle student: which class are you in?`}</li>
              <li>{`If you're not a Twinkle student: which English academy do you attend?`}</li>
              <li>{`What's your teacher's name?`}</li>
              <li>{`If you're not a student: what's your occupation?`}</li>
            </ul>
          </div>
        </div>
        <div>
          {renderLine(secondLine, setSecondLine, second)}
          <div
            className={css`
              margin-top: 0.6rem;
              background: ${Color.whiteGray()};
              border-left: 3px solid var(--ui-border);
              padding: 0.8rem 1rem;
              border-radius: 8px;
              color: ${Color.darkGray()};
              font-size: 1.35rem;
              line-height: 1.6;
            `}
          >
            <ul
              className={css`
                margin: 0;
                padding-left: 1.2rem;
                list-style-type: disc;
              `}
            >
              <li>{`What do you love doing?`}</li>
              <li>{`What do you usually do when you play with friends?`}</li>
              <li>{`If you could do anything all day, what would it be?`}</li>
              <li>{`Don't like these questions? Write anything you want (ideally your favorite activity).`}</li>
            </ul>
          </div>
        </div>
        <div>
          {renderLine(thirdLine, setThirdLine, third)}
          <div
            className={css`
              margin-top: 0.6rem;
              background: ${Color.whiteGray()};
              border-left: 3px solid var(--ui-border);
              padding: 0.8rem 1rem;
              border-radius: 8px;
              color: ${Color.darkGray()};
              font-size: 1.35rem;
              line-height: 1.6;
            `}
          >
            <ul
              className={css`
                margin: 0;
                padding-left: 1.2rem;
                list-style-type: disc;
              `}
            >
              <li>{`Which school do you attend? (e.g., Daechi Elementary School)`}</li>
              <li>{`What grade are you in?`}</li>
              <li>{`If you've finished school: what was the last school you attended?`}</li>
              <li>{`What's your favorite school subject?`}</li>
              <li>{`Or write anything you wish.`}</li>
            </ul>
          </div>
        </div>
        {error && <small role="alert">{error}</small>}
      </div>
    </Modal>
  );

  function renderLine(
    value: string,
    setValue: (text: string) => void,
    writing: ReturnType<typeof useEditPolish>,
    autoFocus = false
  ) {
    return (
      <>
        <Input
          autoFocus={autoFocus}
          disabled={isSubmitting}
          value={value}
          onChange={(text) => setValue(addEmoji(text))}
          placeholder="Write anything you want about yourself"
        />
        <WritingPolishPreview writing={writing} disabled={isSubmitting} />
        <div
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            flexWrap: 'wrap', marginTop: '0.6rem', gap: '0.6rem'
          }}
        >
          <WritingPolishButton writing={writing} edit disabled={isSubmitting || !!writing.preview} />
          <small style={{ color: value.length > MAX_CHAR ? 'red' : '' }}>
            {`(${value.length}/${MAX_CHAR} characters)`}
          </small>
        </div>
      </>
    );
  }

  async function handleSubmit() {
    if (isSubmitting || reviewing) return;
    setError('');
    setIsSubmitting(true);
    try {
      await onSubmit({
        firstLine: finalizeEmoji(firstLine),
        secondLine: finalizeEmoji(secondLine),
        thirdLine: finalizeEmoji(thirdLine),
        polishedLines: [!!first.original, !!second.original, !!third.original]
      });
    } catch {
      setError('Could not save your bio. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }
}
