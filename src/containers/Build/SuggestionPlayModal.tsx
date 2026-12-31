import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Loading from '~/components/Loading';
import Modal from '~/components/Modal';
import { useAppContext } from '~/contexts';
import { normalizeAllowedBuildPreviewFrameSrc } from '~/helpers/buildPreviewOriginHelpers';
import PreviewPanel from './PreviewPanel';
import type { Build } from './PreviewPanel/types';
import type { BuildCapabilitySnapshot } from './types/capabilityTypes';

// The frame loads the files itself; the panel only needs something to run.
const RUNNABLE_PLACEHOLDER_FILES = [{ path: '/index.html', content: '' }];

// Plays exactly the version that was suggested, whatever was built since. The
// app gets no reward grant, so nothing is paid or charged in here.
export default function SuggestionPlayModal({
  rootBuildId,
  branchBuildId,
  messageId,
  onClose
}: {
  rootBuildId: number;
  branchBuildId: number;
  // Left out: the author's own branch, before sending it.
  messageId?: number;
  onClose: () => void;
}) {
  const openPlay = useAppContext((v) => v.requestHelpers.openBuildSuggestionPlay);
  const [opened, setOpened] = useState<{
    build: Build;
    previewPath: string;
    capabilitySnapshot: BuildCapabilitySnapshot | null;
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setOpened(null);
    setError('');
    openPlay({
      buildId: rootBuildId,
      contributionBuildId: branchBuildId,
      suggestionMessageId: messageId
    })
      .then((result: any) => {
        if (!active) return;
        const previewPath = normalizeAllowedBuildPreviewFrameSrc(
          String(result?.previewPath || '')
        );
        if (previewPath && result?.build?.id)
          setOpened({ ...result, previewPath });
        else setError('Couldn’t open this version right now.');
      })
      .catch((err: any) => {
        if (active)
          setError(err?.message || 'Couldn’t open this version right now.');
      });
    return () => {
      active = false;
    };
  }, [openPlay, rootBuildId, branchBuildId, messageId]);

  return (
    <Modal
      modalKey="BuildSuggestionPlay"
      isOpen
      size="fullscreen"
      bodyPadding={0}
      onClose={onClose}
      title={opened?.build.title || (messageId ? 'Suggested version' : 'Your version')}
    >
      <div className={stageClass}>
        {error ? (
          <p className={errorClass} role="alert">
            {error}
          </p>
        ) : opened ? (
          <PreviewPanel
            build={opened.build}
            code={null}
            projectFiles={RUNNABLE_PLACEHOLDER_FILES}
            isOwner={false}
            codeWorkspaceAvailable={false}
            runtimeOnly
            capabilitySnapshot={opened.capabilitySnapshot}
            previewSrcOverride={opened.previewPath}
            onReplaceCode={() => {}}
            onApplyRestoredProjectFiles={() => {}}
            onSaveProjectFiles={async () => ({ success: false })}
          />
        ) : (
          <Loading text="Opening it..." />
        )}
      </div>
    </Modal>
  );
}

const stageClass = css`
  width: 100%;
  height: 100%;
  min-height: 0;
  display: grid;
  position: relative;
  overflow: hidden;
  background: #fff;
`;

const errorClass = css`
  align-self: center;
  justify-self: center;
  max-width: 36rem;
  padding: 1.5rem;
  color: #334155;
  font-size: 1.5rem;
  line-height: 1.45;
  text-align: center;
`;
