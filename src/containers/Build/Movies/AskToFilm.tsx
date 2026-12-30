import React from 'react';
import * as team from '~/components/Build/ProjectChannel/styles';
import Icon from '~/components/Icon';
import type { ShotRequest } from './api';

// Under a member's shot: ask the Twinkle team to film it, or take that back.
// The words must never promise a film.
export default function AskToFilm({
  request,
  ready,
  open,
  written,
  busy,
  mine,
  error,
  ask,
  takeBack
}: {
  request?: ShotRequest;
  ready: boolean;
  open: boolean;
  written: boolean;
  busy: boolean;
  // The request being sent, or its error, is about this shot.
  mine: boolean;
  error: string;
  ask: () => void;
  takeBack: (request: ShotRequest) => void;
}) {
  if (!ready) return <small role="status">Checking this shot…</small>;
  if (!open)
    return <small>Asking is closed right now. You can keep writing.</small>;
  const waiting =
    request && ['pending', 'approved'].includes(request.status)
      ? request
      : undefined;
  return (
    <>
      {request?.status === 'returned' && (
        <small role="status">
          <b>This shot came back.</b>{' '}
          {request.producerNote
            ? '“' + request.producerNote + '”'
            : 'Change the words, then ask again if you like.'}
        </small>
      )}
      {waiting && (
        <b role="status">
          <Icon icon="check" /> Sent!
        </b>
      )}
      <button
        type="button"
        className={
          waiting ? team.secondaryActionBtnClass : team.approvePrimaryBtnClass
        }
        disabled={busy || (!waiting && !written)}
        onClick={() => (waiting ? takeBack(waiting) : ask())}
      >
        {!waiting && <Icon icon="film" />}
        {waiting
          ? busy && mine
            ? 'Taking it back…'
            : 'Take it back'
          : busy && mine
            ? 'Asking…'
            : 'Ask to film this'}
      </button>
      {error && mine ? (
        <small role="alert">{error}</small>
      ) : (
        <small>
          {waiting
            ? 'You can keep writing your other shots.'
            : 'A grown-up on the Twinkle team picks which shots get filmed.'}
        </small>
      )}
    </>
  );
}
