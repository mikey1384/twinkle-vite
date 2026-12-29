import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Color } from '~/constants/css';
import AchievementItem from '~/components/AchievementItem';
import UserLevelStatus from './UserLevelStatus';
import Loading from '~/components/Loading';
import SignInBanner from '~/components/SignInBanner';
import { useAppContext, useMissionContext, useKeyContext } from '~/contexts';
import HomeSectionHeader from '~/components/HomeSectionHeader';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';

export default function Achievements() {
  const myAttempts = useMissionContext((v) => v.state.myAttempts);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const [myAchievementsObj, setMyAchievementsObj] = useState<{
    [key: string]: {
      unlockedAt?: number | null;
      milestones?: { name: string; completed: boolean }[];
      progressObj?: {
        label: string;
        currentValue: number;
        targetValue: number;
      };
      phases?: {
        label: string;
        type?: 'bar' | 'check';
        currentValue?: number;
        targetValue?: number;
        completed: boolean;
      }[];
    };
  }>({});
  const userId = useKeyContext((v) => v.myState.userId);
  const isAchievementsLoaded = useKeyContext(
    (v) => v.myState.isAchievementsLoaded
  );
  const loadMyAchievements = useAppContext(
    (v) => v.requestHelpers.loadMyAchievements
  );
  const onSetIsAchievementsLoaded = useAppContext(
    (v) => v.user.actions.onSetIsAchievementsLoaded
  );
  const achievementsObj = useAppContext((v) => v.user.state.achievementsObj);
  const loadAllAchievements = useAppContext(
    (v) => v.requestHelpers.loadAllAchievements
  );
  const onSetAchievementsObj = useAppContext(
    (v) => v.user.actions.onSetAchievementsObj
  );
  const [definitionsError, setDefinitionsError] = useState(false);
  const achievementKeys = useMemo(() => {
    const result = [];
    for (const key in achievementsObj) {
      result.push(key);
    }
    return result;
  }, [achievementsObj]);
  const achievementsListRef = useRef<HTMLDivElement | null>(null);

  useScrollAnchorRestoration({
    anchorKey: 'home:achievements',
    containerRef: achievementsListRef,
    initialScroll: { type: 'top' },
    itemsReady: isAchievementsLoaded && achievementKeys.length > 0
  });

  useEffect(() => {
    if (achievementKeys.length || definitionsError) return;
    let active = true;
    async function loadDefinitions() {
      try {
        const data = await loadAllAchievements();
        if (!active) return;
        if (
          !data ||
          typeof data !== 'object' ||
          Array.isArray(data) ||
          !Object.keys(data).length
        ) {
          throw new Error('Missing achievement definitions');
        }
        onSetAchievementsObj(data);
      } catch {
        if (active) setDefinitionsError(true);
      }
    }
    void loadDefinitions();
    return () => {
      active = false;
    };
  }, [
    achievementKeys.length,
    definitionsError,
    loadAllAchievements,
    onSetAchievementsObj
  ]);

  useEffect(() => {
    if (userId) init();
    async function init() {
      const maxRetries = 3;
      const cooldown = 1000;
      let attempt = 0;
      let data;

      while (attempt < maxRetries) {
        try {
          data = await loadMyAchievements();
          const unlockedAchievementIds = [];
          for (const key in data) {
            if (data[key].isUnlocked) {
              unlockedAchievementIds.push(data[key].id);
            }
          }
          onSetUserState({ userId, newState: { unlockedAchievementIds } });
          onSetIsAchievementsLoaded(true);
          setMyAchievementsObj(data);
          break;
        } catch (error) {
          console.error(`Attempt ${attempt + 1} failed:`, error);
          attempt++;
          if (attempt < maxRetries) {
            await new Promise((resolve) => setTimeout(resolve, cooldown));
          }
        } finally {
          if (attempt >= maxRetries) {
            console.error('All retry attempts failed.');
            onSetIsAchievementsLoaded(false);
          }
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, myAttempts]);

  return (
    <div style={{ paddingBottom: '15rem' }}>
      <HomeSectionHeader title="Achievements" style={{ marginBottom: '2rem' }} />
      {achievementKeys.length === 0 ? (
        definitionsError ? (
          <button type="button" onClick={() => setDefinitionsError(false)}>
            Couldn’t load achievements. Try again.
          </button>
        ) : (
          <Loading />
        )
      ) : !userId ? (
        <div>
          <SignInBanner
            icon="trophy"
            title="Log in to track your progress and earn Twinkle badges"
            style={{ marginBottom: '2rem' }}
          />
          {achievementKeys.map((key) => (
            <AchievementItem
              key={key}
              isOwner={false}
              achievement={achievementsObj[key]}
            />
          ))}
        </div>
      ) : !isAchievementsLoaded ? (
        <Loading />
      ) : (
        <div ref={achievementsListRef}>
          {userId && (
            <div data-scroll-anchor-id="home-achievements:level-status" data-twinkle-guide="achievements-level">
              <UserLevelStatus
                style={{
                  marginBottom: '4rem',
                  ['--home-panel-color' as any]: Color.darkerGray(),
                  ['--home-panel-heading' as any]: Color.black(),
                }}
              />
            </div>
          )}
          {achievementKeys.map((key) => (
            <div
              key={key}
              data-scroll-anchor-id={`home-achievement:${key}`}
              data-scroll-anchor-secondary-id={String(achievementsObj[key]?.id || key)}
              data-scroll-anchor-content-key={`achievement:${achievementsObj[key]?.id || key}`}
            >
              <AchievementItem
                achievement={{
                  ...achievementsObj[key],
                  unlockedAt: myAchievementsObj[key]?.unlockedAt,
                  milestones: myAchievementsObj[key]?.milestones,
                  progressObj: myAchievementsObj[key]?.progressObj,
                  phases: myAchievementsObj[key]?.phases
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
