import React, { useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import { refusalText } from '~/components/FriendshipCard/model';
import { useAppContext } from '~/contexts';

export default function TeacherNameModal({
  teacherName,
  onHide
}: {
  teacherName: string;
  onHide: () => void;
}) {
  const saveTeacherName = useAppContext(
    (v) => v.requestHelpers.saveTeacherName
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const [name, setName] = useState(teacherName);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState('');
  return (
    <Modal
      modalKey="TeacherNameModal"
      isOpen
      onClose={onHide}
      title="Your teacher name"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onHide}>
            Cancel
          </Button>
          <Button
            style={{ marginLeft: '0.7rem' }}
            color="blue"
            loading={saving}
            disabled={name.trim() === teacherName}
            onClick={handleSave}
          >
            Save
          </Button>
        </>
      }
    >
      <div
        className={css`
          width: 100%;
          font-size: 1.4rem;
          line-height: 1.5;
          p {
            margin: 0 0 1rem;
          }
        `}
      >
        <p>
          What students call you, like “Ms. Kim”. Members who are signed in see
          it on your profile and in private chats. Leave it empty to show none.
        </p>
        <Input
          autoFocus
          aria-label="Teacher name"
          maxLength={30}
          value={name}
          onChange={setName}
        />
        {failed && (
          <p role="alert" style={{ margin: '1rem 0 0', color: '#b42318' }}>
            {failed}
          </p>
        )}
      </div>
    </Modal>
  );

  async function handleSave() {
    setSaving(true);
    setFailed('');
    try {
      const { userId, identityMarks } = await saveTeacherName(name);
      onSetUserState({ userId, newState: { identityMarks } });
      onHide();
    } catch (error: any) {
      setFailed(
        refusalText(
          error,
          'Your teacher name wasn’t saved. Please try again.'
        )
      );
      setSaving(false);
    }
  }
}
