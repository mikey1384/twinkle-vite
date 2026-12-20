import React, { useId, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import { useAppContext } from '~/contexts';
import { mobileMaxWidth } from '~/constants/css';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { QuestNote } from '~/containers/BridgeBuilderQuest/StepCard';
import type { Classroom } from './shared';

export default function CreateClassForm({
  suggestions,
  onCreated,
  onBusyChange,
  label = 'Make class'
}: {
  suggestions: string[];
  onCreated: (room: Classroom) => void | Promise<void>;
  onBusyChange?: (busy: boolean) => void;
  label?: string;
}) {
  const listId = useId();
  const createClassroom = useAppContext(
    (v) => v.requestHelpers.createClassroom
  );
  const [className, setClassName] = useState('');
  const [creating, setCreating] = useState(false);
  // Enter and the button can both submit: one request only
  const creatingRef = useRef(false);
  const [createError, setCreateError] = useState('');
  return (
    <>
      <form className={formClass} onSubmit={handleCreate}>
        <Input
          value={className}
          maxLength={40}
          placeholder="Class name (for example Lions 3)"
          list={listId}
          disabled={creating}
          aria-label="Class name"
          onChange={(text: string) => {
            setCreateError('');
            setClassName(text);
          }}
        />
        <datalist id={listId}>
          {suggestions.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <Button
          color="logoBlue"
          loading={creating}
          disabled={!className.trim()}
          type="submit"
        >
          {label}
        </Button>
      </form>
      {createError && <QuestNote tone="warning">{createError}</QuestNote>}
    </>
  );
  async function handleCreate(event?: React.SyntheticEvent) {
    event?.preventDefault();
    const name = className.trim();
    if (!name || creatingRef.current) return;
    creatingRef.current = true;
    setCreating(true);
    onBusyChange?.(true);
    setCreateError('');
    try {
      const { classroom } = await createClassroom(name);
      setClassName('');
      await onCreated(classroom);
    } catch (err) {
      setCreateError(
        getErrorMessage(
          err,
          'Could not make the class. Check My classes before trying again.'
        )
      );
    } finally {
      creatingRef.current = false;
      setCreating(false);
      onBusyChange?.(false);
    }
  }
}
const formClass = css`
  display: flex;
  gap: 0.8rem;
  margin-top: 1.2rem;
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
  }
`;
