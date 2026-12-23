import React, { useEffect, useRef, useState } from 'react';
import request from 'axios';
import URL from '~/constants/URL';
import { useAppContext, useInputContext } from '~/contexts';
import {
  addEmoji,
  finalizeEmoji,
  renderText,
  replaceFakeAtSymbol
} from '~/helpers/stringHelpers';
import { getCanonicalProfileStatus } from '~/helpers/profileCanonicalState';

export type SavedStatus = ReturnType<typeof getCanonicalProfileStatus>;

// The owner's status draft and its save / remove calls, for every place a
// member can edit their status (Profile page, member card).
export default function useStatusEdit({
  profile,
  readOnly,
  submitBlocked,
  userId,
  onSaved,
  onRemoved
}: {
  profile: any;
  readOnly?: boolean;
  submitBlocked?: boolean;
  userId?: number;
  onSaved?: (status: SavedStatus) => void;
  onRemoved?: (status: SavedStatus) => void;
}) {
  const auth = useAppContext((v) => v.requestHelpers.auth);
  const editedStatusColor = useInputContext((v) => v.state.editedStatusColor);
  const editedStatusMsg = useInputContext((v) => v.state.editedStatusMsg);
  const onSetEditedStatusColor = useInputContext(
    (v) => v.actions.onSetEditedStatusColor
  );
  const onSetEditedStatusMsg = useInputContext(
    (v) => v.actions.onSetEditedStatusMsg
  );
  const [submitting, setSubmitting] = useState(false);
  const inputRef: React.RefObject<any> = useRef(null);
  useEffect(() => {
    if (!readOnly) onSetEditedStatusColor('');
    // onSetEditedStatusColor is a stable context action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, readOnly]);

  return {
    editedStatusColor,
    editedStatusMsg,
    inputProps: {
      innerRef: inputRef,
      profile,
      editedStatusMsg,
      submitting,
      setColor: onSetEditedStatusColor,
      onTextChange: handleTextChange,
      onCancel: clearDraft,
      onStatusSubmit: handleSubmit
    },
    onEdit: handleEdit,
    onRemove: handleRemove
  };

  function clearDraft() {
    onSetEditedStatusMsg('');
    onSetEditedStatusColor('');
  }

  function handleTextChange(text: string) {
    onSetEditedStatusMsg(addEmoji(renderText(text)));
    if (!text) onSetEditedStatusColor('');
  }

  function handleEdit() {
    onSetEditedStatusMsg(replaceFakeAtSymbol(profile.statusMsg || ''));
    inputRef.current?.focus();
  }

  async function handleRemove() {
    const { data } = await request.delete(`${URL}/user/statusMsg`, auth());
    onRemoved?.(getCanonicalProfileStatus(data));
  }

  async function handleSubmit(isAiPolished: boolean) {
    if (submitBlocked || submitting) return;
    setSubmitting(true);
    try {
      const { data } = await request.post(
        `${URL}/user/statusMsg`,
        {
          statusMsg: finalizeEmoji(editedStatusMsg),
          statusColor: editedStatusColor || profile.statusColor,
          isAiPolished
        },
        auth()
      );
      onSaved?.(getCanonicalProfileStatus(data));
      clearDraft();
    } catch (error) {
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  }
}
