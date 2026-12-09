import React, { useEffect, useState } from 'react';
import ContentLink from '~/components/ContentLink';
import { useAppContext, useMissionContext } from '~/contexts';
import { resolveRecommendationResponseTarget } from '~/helpers/recommendationAuthorResponses';

// The target of a recommendationResponse News row. The API sends only
// `{ id, contentType }`; a profile needs its username and a mission its
// route key, so those are resolved (from cache, else one read) before the
// link is drawn. Until then, or if they cannot be found, the label shows as
// plain text: never "(Deleted)" for a live profile, never the missions index
// for a specific mission.
export default function RecommendationResponseTargetLink({
  targetObj,
  label
}: {
  targetObj: { id?: number; contentType?: string; passType?: string };
  label: string;
}) {
  const targetId = Number(targetObj?.id) || 0;
  const contentType = String(targetObj?.contentType || '');
  const cachedUsername = useAppContext((v) =>
    contentType === 'user'
      ? v.user.state.userObj?.[targetId]?.username
      : undefined
  );
  const loadProfile = useAppContext((v) => v.requestHelpers.loadProfile);
  const loadMissionTypeIdHash = useAppContext(
    (v) => v.requestHelpers.loadMissionTypeIdHash
  );
  const missionTypeIdHash = useMissionContext(
    (v) => v.state.missionTypeIdHash
  );
  const onLoadMissionTypeIdHash = useMissionContext(
    (v) => v.actions.onLoadMissionTypeIdHash
  );
  const [loadedUsername, setLoadedUsername] = useState('');

  const resolved = resolveRecommendationResponseTarget({
    targetObj,
    username: cachedUsername || loadedUsername,
    missionTypeIdHash
  });
  const needs = resolved.status === 'pending' ? resolved.needs : null;

  useEffect(() => {
    if (!needs || !targetId) return;
    let cancelled = false;
    (async () => {
      try {
        if (needs === 'username') {
          const profile = await loadProfile(targetId);
          if (!cancelled && profile?.username) {
            setLoadedUsername(String(profile.username));
          }
        } else {
          const hash = await loadMissionTypeIdHash();
          if (!cancelled && hash) onLoadMissionTypeIdHash(hash);
        }
      } catch {
        // the plain-text label stays
      }
    })();
    return () => {
      cancelled = true;
    };
    // Context request/action helpers have stable identities by contract.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needs, targetId]);

  if (resolved.status === 'none') return null;
  if (resolved.status === 'pending') {
    return (
      <span style={{ fontWeight: 'bold' }} data-recommendation-target-pending="">
        {label.trim()}
      </span>
    );
  }
  return (
    <ContentLink
      contentType={contentType}
      rootType={targetObj.passType}
      content={{ ...resolved.content, title: label }}
      label={contentType === 'user' ? '' : undefined}
    />
  );
}
