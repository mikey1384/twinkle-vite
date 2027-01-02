import React, { useState } from 'react';
import Modal from '~/components/Modal';
import ModalFooter from '~/components/Modal/Footer';
import Button from '~/components/Button';
import { useAppContext, useKeyContext } from '~/contexts';
import { chatFormClass, chatFormModalClass } from '~/containers/Chat/Modals/chatFormStyles';
import TeamPostingSettings, {
  teamPostingDraftChanged,
  teamPostingDraftOf
} from './TeamPostingSettings';
import type { TeamPosting } from './useTeamPosting';

// The same controls as Chat settings, for a branch's owner in their own room.
export default function TeamPostingModal({
  posting,
  members,
  onPosting,
  onHide
}: {
  posting: TeamPosting;
  members: any[];
  onPosting: (posting: TeamPosting) => void;
  onHide: () => void;
}) {
  const saveTeamPosting = useAppContext((v) => v.requestHelpers.saveTeamPosting);
  const doneColor = useKeyContext((v) => v.theme.done.color);
  const [draft, setDraft] = useState(() => teamPostingDraftOf(posting));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  return (
    <Modal
      modalKey="TeamPostingModal"
      isOpen
      aria-label="Who can post in this branch"
      onClose={() => { if (!saving) onHide(); }}
      hasHeader={false}
      bodyPadding={0}
      className={chatFormModalClass}
      size="md"
      closeOnBackdropClick={false}
      closeOnEscape={!saving}
      showCloseButton={!saving}
    >
      <section className={chatFormClass}>
        <header>
          <h2>Who can post in this branch</h2>
          <p className="description">This is your branch’s chat, so you decide.</p>
        </header>
        <main>
          <TeamPostingSettings
            posting={posting}
            draft={draft}
            members={members}
            disabled={saving}
            onDraft={setDraft}
            onPosting={onPosting}
          />
          {error && <p role="alert" className="error">{error}</p>}
        </main>
        <ModalFooter>
          <Button variant="ghost" disabled={saving} onClick={onHide}>Cancel</Button>
          <Button
            color={doneColor}
            loading={saving}
            disabled={saving || !teamPostingDraftChanged(draft, posting)}
            onClick={handleSave}
          >
            Save changes
          </Button>
        </ModalFooter>
      </section>
    </Modal>
  );

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      onPosting(
        await saveTeamPosting({
          channelId: posting.channelId,
          subchannelId: posting.subchannelId,
          mode: draft.mode,
          posterIds: draft.posters.map(({ id }) => id),
          slowMode: draft.slowMode
        })
      );
      onHide();
    } catch (error: any) {
      setError(error?.message || 'Couldn’t save this. Your choices are kept. Please try again.');
      setSaving(false);
    }
  }
}
