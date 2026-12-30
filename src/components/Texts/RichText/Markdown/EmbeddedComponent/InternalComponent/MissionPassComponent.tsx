import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import TargetPassContent from '~/components/ContentPanel/TargetPassContent';
import CompactMissionEmbedPreview from '~/components/CompactMissionEmbedPreview';
import Loading from '~/components/Loading';
import MissionPoster from '~/components/MissionPoster';
import { borderRadius } from '~/constants/css';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { useContentState } from '~/helpers/hooks';
import EmbedLoadError from '../EmbedLoadError';
import InvalidContent from '../InvalidContent';

// A link to a mission somebody finished
export default function MissionPassComponent({
  src,
  isPreview
}: {
  src: string;
  isPreview?: boolean;
}) {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const loadContent = useAppContext((v) => v.requestHelpers.loadContent);
  const onInitContent = useContentContext((v) => v.actions.onInitContent);
  const passId = Number(src.split(/[?#]/)[0].split('/')[2]);
  const isValidPassId = Number.isSafeInteger(passId) && passId > 0;
  const pass = useContentState({ contentType: 'pass', contentId: passId });
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${passId}:${userId}:${attempt}`;
  const [failure, setFailure] = useState({ key: '', notFound: false });

  useEffect(() => {
    if (pass.loaded || !isValidPassId) return;
    let cancelled = false;
    load();
    return () => {
      cancelled = true;
    };

    async function load() {
      try {
        const data = await loadContent({
          contentId: passId,
          contentType: 'pass',
          rootType: 'mission'
        });
        if (cancelled) return;
        if (data?.notFound) {
          setFailure({ key: requestKey, notFound: true });
          return;
        }
        if (!data?.rootObj) throw new Error('Mission pass is incomplete');
        onInitContent({ ...data, contentType: 'pass', contentId: passId });
      } catch {
        if (!cancelled) setFailure({ key: requestKey, notFound: false });
      }
    }
  }, [
    pass.loaded,
    passId,
    isValidPassId,
    requestKey,
    loadContent,
    onInitContent
  ]);

  if (!isValidPassId) return <InvalidContent />;
  if (!pass.loaded) {
    if (failure.key !== requestKey) {
      return (
        <Loading
          text="Loading mission"
          innerStyle={{ fontSize: 'calc(14 * var(--px))' }}
        />
      );
    }
    return failure.notFound ? (
      <InvalidContent />
    ) : (
      <EmbedLoadError onRetry={() => setAttempt((value) => value + 1)} />
    );
  }
  if (pass.rootType !== 'mission' || !pass.rootObj?.id) {
    return <InvalidContent />;
  }

  if (isPreview && pass.rootObj.isTask) {
    return (
      <CompactMissionEmbedPreview
        mission={pass.rootObj}
        missionLink={`/mission-passes/${passId}`}
      />
    );
  }
  if (isPreview) {
    return (
      <button
        type="button"
        className={previewButton}
        aria-label={`Mission complete: ${pass.rootObj.title}`}
        onClick={(event) => {
          event.stopPropagation();
          navigate(`/mission-passes/${passId}`);
        }}
      >
        <MissionPoster
          mission={pass.rootObj}
          by={pass.uploader?.username}
          variant="slot"
        />
      </button>
    );
  }
  return (
    <TargetPassContent
      passContent={{ ...pass, id: passId } as any}
      style={{ width: '100%', maxWidth: '60rem', borderRadius }}
    />
  );
}

const previewButton = css`
  display: block;
  width: 100%;
  height: 100%;
  min-height: 110px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  text-align: left;
  cursor: pointer;
`;
