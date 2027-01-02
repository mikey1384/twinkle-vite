import React from 'react';
import { css, cx, keyframes } from '@emotion/css';
import { useAppContext } from '~/contexts';
import { TactileActionButton } from '~/components/ContentActions';
import type useWritingProvenance from '~/helpers/hooks/useWritingProvenance';

interface Props {
  writing: ReturnType<typeof useWritingProvenance>;
  disabled?: boolean;
  edit?: boolean;
}

// The same tactile toolbar button as Attach and Wand, so ✨ Polish always
// sits in a composer's toolbar row rather than floating on its own.
const polishBtnCls = css`
  && {
    gap: calc(5 * var(--px));
  }
`;
const polishAppear = keyframes`
  from { opacity: 0; }
`;
// A Polish button that can't be used yet is not seen, focused or announced,
// but keeps its space: its arrival never moves Send or changes a row's height.
export const polishVisibilityCls = css`
  && {
    animation: ${polishAppear} 0.18s ease;
    &[data-polish-idle] {
      visibility: hidden;
      animation: none;
    }
    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }
`;
const strip = css`
  background: #f7f7fc;
  color: #424052;
  border: 1px solid #ebeaf5;
  border-radius: 10px;
  font-size: 1.35rem;
  line-height: 1.5;
  padding: 0.8rem 1rem;
  margin: 0.5rem 0;
  & p {
    margin: 0 0 0.6rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    max-height: 18rem;
    overflow: auto;
  }
  .polish-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
`;

export function WritingPolishButton({ writing, disabled, edit }: Props) {
  const request = useAppContext((v) => v.requestHelpers.polishWriting);
  // Words added after a polish can be polished too, so Polish comes back beside
  // Undo until they are (Mikey 2027-01-02).
  const again =
    writing.polished && writing.changedSincePolish && writing.canPolish;
  const undo = writing.polished && (
    <TactileActionButton
      variant="neutral"
      className={polishBtnCls}
      disabled={disabled}
      onClick={writing.revert}
    >
      {!again && <span aria-hidden="true">✨</span>}
      {edit || again ? (
        <span>Undo</span>
      ) : (
        <span>
          {/* Narrow composers hide the status prefix first ("✨ Revert"),
              keeping the action word itself readable. */}
          <span data-polish-status>AI-polished · </span>
          <span data-polish-action>Revert</span>
        </span>
      )}
    </TactileActionButton>
  );
  if (undo && !again) return undo;
  // Edit forms settle an open suggestion before polishing again.
  const usable = writing.canPolish && !(edit && writing.preview);
  const polish = (
    <TactileActionButton
      variant="neutral"
      className={cx(polishBtnCls, polishVisibilityCls)}
      data-polish-idle={!usable && !writing.pending ? '' : undefined}
      title="Polish with AI"
      aria-label="Polish with AI"
      loading={writing.pending}
      disabled={disabled || !usable || writing.pending}
      onClick={() => void writing.polish(request)}
    >
      {!writing.pending && <span aria-hidden="true">✨</span>}
      <span data-polish-label>Polish</span>
    </TactileActionButton>
  );
  return undo ? (
    <>
      {polish}
      {undo}
    </>
  ) : (
    polish
  );
}

export function WritingPolishPreview({ writing, disabled }: Props) {
  if (!writing.preview && !writing.notice) return null;
  return (
    <div className={strip} aria-live="polite">
      {writing.preview ? (
        <>
          <p>{writing.preview}</p>
          <div className="polish-actions">
            <TactileActionButton
              variant="accent"
              size="compact"
              disabled={disabled}
              onClick={writing.accept}
            >
              Use polished
            </TactileActionButton>
            <TactileActionButton
              variant="neutral"
              size="compact"
              onClick={writing.dismiss}
            >
              Keep original
            </TactileActionButton>
          </div>
        </>
      ) : (
        writing.notice
      )}
    </div>
  );
}
