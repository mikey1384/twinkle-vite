import SettingsUnlocks, { type ProfileUnlock } from './SettingsUnlocks';
import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import SurfaceCard from '~/components/SurfaceCard';
import EmptyStateMessage from '~/components/EmptyStateMessage';
import FilterBar from '~/components/FilterBar';
import Loading from '~/components/Loading';
import ProgressBar from '~/components/ProgressBar';
import Icon from '~/components/Icon';
import AchievementItem from '~/components/AchievementItem';
import MissionProgress from '../Home/Activities/MissionProgress';
import BroughtFriends from './BroughtFriends';
import BridgeStories from '../Home/BridgeStories';
import { BROUGHT_FRIENDS_ANCHOR_ID, readReferrals } from '~/components/BroughtFriendsBadge/tiers';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { useUserLevel } from '~/helpers/hooks';
import { holdsStaffRole } from '~/helpers/contentPermissions';
import { addCommasToNumber } from '~/helpers/stringHelpers';

type AchievementFilter = 'all' | 'unlocked' | 'in_progress';

interface ProfileAchievementEntry {
  id: number;
  type: string;
  title: string;
  description: string;
  unlockMessage: string;
  ap: number;
  orderNumber?: number;
  isUnlocked: boolean;
  unlockedAt?: number | null;
  milestones?: { name: string; completed: boolean }[] | null;
  progressObj?: {
    label: string;
    currentValue: number;
    targetValue: number;
  } | null;
  phases?: {
    label: string;
    type?: 'bar' | 'check';
    currentValue?: number;
    targetValue?: number;
    floor?: number;
    completed: boolean;
  }[] | null;
}

const NON_STANDARD_ACHIEVEMENT_TYPES = new Set([
  'mentor',
  'sage',
  'twinkle_founder'
]);

function isNonStandardAchievement(type?: string) {
  return Boolean(type && NON_STANDARD_ACHIEVEMENT_TYPES.has(type));
}

function hasProgressValue(item: ProfileAchievementEntry): boolean {
  if (item.isUnlocked) return false;
  if (item.progressObj && item.progressObj.currentValue > 0) return true;
  if (item.milestones && item.milestones.some((m) => m.completed)) return true;
  if (
    item.phases &&
    item.phases.some(
      (p) =>
        p.completed ||
        (typeof p.currentValue === 'number' &&
          p.currentValue > (p.floor || 0))
    )
  ) {
    return true;
  }
  return false;
}

export default function Achievements({
  profile,
  selectedTheme
}: {
  profile: any;
  selectedTheme: string;
}) {
  const location = useLocation();
  const viewerId = useKeyContext((v) => v.myState.userId);
  const loadProfileAchievements = useAppContext(
    (v) => v.requestHelpers.loadProfileAchievements
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const achievementsObj = useAppContext((v) => v.user.state.achievementsObj);

  const profileId = Number(profile?.id) || 0;
  const username = String(profile?.username || '');
  const isOwnProfile = Boolean(viewerId && profileId && viewerId === profileId);

  const [loading, setLoading] = useState(true);
  const [unlocks, setUnlocks] = useState<ProfileUnlock[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<AchievementFilter>('all');
  const [profileAchievementsObj, setProfileAchievementsObj] = useState<
    Record<string, ProfileAchievementEntry>
  >({});
  const [serverSummary, setServerSummary] = useState<{
    achievementPoints: number;
    twinkleXP: number;
    karmaPoints: number;
  } | null>(null);
  const [bridgeStoryCount, setBridgeStoryCount] = useState(0);

  const effectiveProfileForLevel = useMemo(
    () => ({
      ...profile,
      achievementPoints:
        serverSummary?.achievementPoints ??
        Number(profile?.achievementPoints || 0)
    }),
    [profile, serverSummary?.achievementPoints]
  );
  const userLevel = useUserLevel(effectiveProfileForLevel);
  const isStaff = holdsStaffRole(profile);
  const canonicalAP =
    serverSummary?.achievementPoints ??
    Number(profile?.achievementPoints || 0);
  const canonicalXP =
    serverSummary?.twinkleXP ?? Number(profile?.twinkleXP || 0);

  const levelProgress = useMemo(() => {
    if (!userLevel.nextLevelAp || userLevel.nextLevelAp <= userLevel.ap) {
      return 100;
    }
    return Math.min(
      100,
      Math.max(
        0,
        Math.floor(
          ((canonicalAP - userLevel.ap) * 100) /
            (userLevel.nextLevelAp - userLevel.ap)
        )
      )
    );
  }, [canonicalAP, userLevel.ap, userLevel.nextLevelAp]);

  const referrals = readReferrals(profile?.referrals);
  const referralCount = referrals?.count || 0;

  useEffect(() => {
    if (!profileId) return;
    let active = true;
    setLoading(true);
    setUnlocks([]);
    setLoadError(false);

    async function fetchProfileAchievements() {
      try {
        const data = await loadProfileAchievements(profileId);
        if (!active) return;
        const map: Record<string, ProfileAchievementEntry> =
          data?.achievements && typeof data.achievements === 'object'
            ? data.achievements
            : {};
        setProfileAchievementsObj(map);
        setUnlocks(data?.unlocks || []);
        if (data?.summary) {
          setServerSummary(data.summary);
        }
        const unlockedIds: number[] = [];
        for (const key in map) {
          if (map[key]?.isUnlocked && map[key]?.id) {
            unlockedIds.push(map[key].id);
          }
        }
        if (unlockedIds.length > 0 || Object.keys(map).length > 0) {
          onSetUserState({
            userId: profileId,
            newState: {
              unlockedAchievementIds: unlockedIds,
              ...(data?.summary
                ? {
                    achievementPoints: data.summary.achievementPoints,
                    twinkleXP: data.summary.twinkleXP
                  }
                : {})
            }
          });
        }
      } catch (error) {
        console.error('Failed to load profile achievements:', error);
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchProfileAchievements();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  useEffect(() => {
    if (loading) return;
    if (location.hash !== `#${BROUGHT_FRIENDS_ANCHOR_ID}`) return;
    const target = document.getElementById(BROUGHT_FRIENDS_ANCHOR_ID);
    if (!target) return;
    const timer = setTimeout(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => clearTimeout(timer);
  }, [loading, location.hash, referralCount]);

  const allAchievements = useMemo<ProfileAchievementEntry[]>(() => {
    const entries: ProfileAchievementEntry[] = [];
    const seenTypes = new Set<string>();

    for (const key in profileAchievementsObj) {
      const serverItem = profileAchievementsObj[key];
      if (!serverItem || !serverItem.type) continue;
      seenTypes.add(serverItem.type);
      entries.push({
        ...(achievementsObj?.[key] || {}),
        ...serverItem,
        isUnlocked: Boolean(serverItem.isUnlocked)
      });
    }

    if (entries.length === 0 && achievementsObj) {
      const unlockedSet = new Set<number>(
        Array.isArray(profile?.unlockedAchievementIds)
          ? profile.unlockedAchievementIds
          : []
      );
      for (const key in achievementsObj) {
        const meta = achievementsObj[key];
        if (!meta || seenTypes.has(meta.type)) continue;
        entries.push({
          ...meta,
          isUnlocked: unlockedSet.has(meta.id)
        });
      }
    }

    return entries
      .filter((item) => item.isUnlocked || !isNonStandardAchievement(item.type))
      .sort(
        (a, b) => Number(a.orderNumber ?? a.id) - Number(b.orderNumber ?? b.id)
      );
  }, [achievementsObj, profile?.unlockedAchievementIds, profileAchievementsObj]);

  const trackableAchievements = useMemo(
    () => allAchievements.filter((item) => !isNonStandardAchievement(item.type)),
    [allAchievements]
  );

  const unlockedAchievements = useMemo(
    () => allAchievements.filter((item) => item.isUnlocked),
    [allAchievements]
  );

  const inProgressAchievements = useMemo(
    () =>
      trackableAchievements
        .filter((item) => !item.isUnlocked)
        .sort((a, b) => Number(hasProgressValue(b)) - Number(hasProgressValue(a))),
    [trackableAchievements]
  );

  const visibleAchievements = useMemo(() => {
    if (filter === 'unlocked') return unlockedAchievements;
    if (filter === 'in_progress') return inProgressAchievements;
    return allAchievements;
  }, [allAchievements, filter, inProgressAchievements, unlockedAchievements]);

  const regularMissions = useMemo(
    () =>
      Array.isArray(profile?.missions)
        ? profile.missions.filter((m: any) => !m.isHidden)
        : [],
    [profile?.missions]
  );
  const completedRegularMissions = useMemo(
    () => regularMissions.filter((m: any) => m.status === 'pass'),
    [regularMissions]
  );

  const showCommunityHeader = referralCount > 0 || bridgeStoryCount > 0;

  return (
    <ErrorBoundary
      componentPath="Profile/Body/Achievements/index"
      className={css`
        width: 70vw;
        max-width: 960px;
        padding: 0 0 2rem;
        @media (max-width: ${mobileMaxWidth}) {
          width: 100%;
          padding: 0;
        }
      `}
    >
      <div
        className={css`
          display: flex;
          flex-direction: column;
          gap: 2.2rem;
          width: 100%;
        `}
      >
        {unlocks.length > 0 && (
          <SettingsUnlocks
            items={unlocks}
            visitor={!isOwnProfile}
            otherMember={isOwnProfile ? undefined : username}
          />
        )}
        {/* Summary Header */}
        <SurfaceCard
          mobileBleed
          padding="2rem 2.2rem"
          mobilePadding="1.6rem 1.4rem"
        >
          <div
            className={css`
              display: flex;
              flex-direction: column;
              gap: 1.6rem;
            `}
          >
            <div
              className={css`
                display: flex;
                flex-wrap: wrap;
                align-items: baseline;
                justify-content: space-between;
                gap: 0.6rem 1.4rem;
              `}
            >
              <div>
                <h1
                  className={css`
                    margin: 0;
                    font-size: 2.2rem;
                    font-weight: 700;
                    color: var(--tw-ink, #0f172a);
                    line-height: 1.2;
                  `}
                >
                  Achievements &amp; Progress
                </h1>
                <p
                  className={css`
                    margin: 0.4rem 0 0;
                    font-size: 1.4rem;
                    color: var(--tw-muted, #64748b);
                  `}
                >
                  {isOwnProfile
                    ? 'Every Twinkle milestone, mission, and community step in one place.'
                    : `${username}'s milestones, missions, and community progress across Twinkle.`}
                </p>
              </div>
            </div>

            <div
              className={css`
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 1rem;
                @media (max-width: ${mobileMaxWidth}) {
                  grid-template-columns: repeat(2, minmax(0, 1fr));
                  gap: 0.8rem;
                }
              `}
            >
              <StatTile
                icon="trophy"
                iconColor="var(--tw-accent-ink, #2563eb)"
                label="Achievements"
                value={loading ? '—' : String(unlockedAchievements.length)}
                sublabel={loading ? 'Loading…' : 'Unlocked'}
              />
              <StatTile
                icon="award"
                iconColor="var(--tw-karma-star, #f59e0b)"
                label={isStaff ? 'Achievement Points' : 'User Level'}
                value={
                  isStaff
                    ? addCommasToNumber(canonicalAP)
                    : `Level ${userLevel.level}`
                }
                sublabel={
                  isStaff ? 'AP earned' : `${addCommasToNumber(canonicalAP)} AP`
                }
              />
              <StatTile
                icon="bolt"
                iconColor={Color.green()}
                label="Total XP"
                value={addCommasToNumber(canonicalXP)}
                sublabel="XP earned"
                valueColor={Color.green()}
              />
              <StatTile
                icon="tasks"
                iconColor="var(--tw-ink-2, #1e293b)"
                label="Missions"
                value={
                  profile?.missionsLoaded
                    ? `${completedRegularMissions.length} / ${regularMissions.length}`
                    : '—'
                }
                sublabel={
                  profile?.missionsLoaded ? 'Completed' : 'Loading…'
                }
              />
            </div>

            {!isStaff && userLevel.nextLevelAp && (
              <div
                className={css`
                  padding-top: 0.4rem;
                  border-top: 1px solid var(--tw-line, #e2e8f0);
                `}
              >
                <div
                  className={css`
                    display: flex;
                    justify-content: space-between;
                    align-items: baseline;
                    gap: 1rem;
                    font-size: 1.3rem;
                    color: var(--tw-muted, #64748b);
                    margin-bottom: 0.2rem;
                  `}
                >
                  <span>
                    Progress to Level {userLevel.level + 1}
                  </span>
                  <span
                    className={css`
                      font-weight: 700;
                      color: var(--tw-ink-2, #1e293b);
                      font-variant-numeric: tabular-nums;
                    `}
                  >
                    {addCommasToNumber(canonicalAP)} /{' '}
                    {addCommasToNumber(userLevel.nextLevelAp)} AP
                  </span>
                </div>
                <ProgressBar
                  theme={selectedTheme}
                  progress={levelProgress}
                  startLabel={`${addCommasToNumber(userLevel.ap || 0)} AP`}
                  endLabel={`${addCommasToNumber(userLevel.nextLevelAp)} AP`}
                />
              </div>
            )}
          </div>
        </SurfaceCard>

        {/* Section 1: All Twinkle Achievements & Progress */}
        <section aria-label="Twinkle Achievements">
          <div
            className={css`
              display: flex;
              flex-wrap: wrap;
              align-items: center;
              justify-content: space-between;
              gap: 1rem;
              margin-bottom: 1.2rem;
              @media (max-width: ${mobileMaxWidth}) {
                padding: 0 1.4rem;
              }
            `}
          >
            <div>
              <h2
                className={css`
                  margin: 0;
                  font-size: 1.9rem;
                  font-weight: 700;
                  color: var(--tw-ink, #0f172a);
                `}
              >
                Twinkle Achievements
              </h2>
              <p
                className={css`
                  margin: 0.25rem 0 0;
                  font-size: 1.35rem;
                  color: var(--tw-muted, #64748b);
                `}
              >
                Unlocked badges, requirements, and live progress bars
              </p>
            </div>
          </div>

          <div
            className={css`
              margin-bottom: 1.2rem;
            `}
          >
            <FilterBar
              bordered
              variant="segmented"
              color={selectedTheme}
              style={{ marginBottom: 0 }}
            >
              <nav
                className={filter === 'all' ? 'active' : ''}
                onClick={() => setFilter('all')}
              >
                All ({allAchievements.length})
              </nav>
              <nav
                className={filter === 'unlocked' ? 'active' : ''}
                onClick={() => setFilter('unlocked')}
              >
                Unlocked ({unlockedAchievements.length})
              </nav>
              <nav
                className={filter === 'in_progress' ? 'active' : ''}
                onClick={() => setFilter('in_progress')}
              >
                In Progress ({inProgressAchievements.length})
              </nav>
            </FilterBar>
          </div>

          {loading ? (
            <Loading text="Loading achievements..." />
          ) : loadError && allAchievements.length === 0 ? (
            <div
              className={css`
                @media (max-width: ${mobileMaxWidth}) {
                  padding: 0 1.4rem;
                }
              `}
            >
              <EmptyStateMessage
                theme={selectedTheme}
                caption="Please try again in a moment."
              >
                Could not load achievement progress right now.
              </EmptyStateMessage>
            </div>
          ) : visibleAchievements.length === 0 ? (
            <div
              className={css`
                @media (max-width: ${mobileMaxWidth}) {
                  padding: 0 1.4rem;
                }
              `}
            >
              <EmptyStateMessage
                theme={selectedTheme}
                caption={
                  filter === 'unlocked' && isOwnProfile
                    ? 'Open In Progress to see how each one is earned.'
                    : undefined
                }
              >
                {filter === 'unlocked'
                  ? isOwnProfile
                    ? 'No achievements unlocked yet.'
                    : `${username} has not unlocked any achievements yet.`
                  : isOwnProfile
                    ? 'You have unlocked every Twinkle achievement!'
                    : `${username} has unlocked every Twinkle achievement!`}
              </EmptyStateMessage>
            </div>
          ) : (
            <div
              className={css`
                display: flex;
                flex-direction: column;
                gap: 0.4rem;
              `}
            >
              {visibleAchievements.map((achievement) => (
                <AchievementItem
                  key={achievement.type}
                  achievement={achievement as any}
                  isOwner={isOwnProfile}
                  hideAchievers
                />
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Missions & Learning Progress */}
        <section aria-label="Missions and Learning Progress">
          <MissionProgress
            title="Missions & Learning Progress"
            missionsLoaded={Boolean(profile?.missionsLoaded)}
            missions={profile?.missions || []}
            userId={profileId}
            username={username}
            selectedTheme={selectedTheme}
            selectedMissionListTab={
              profile?.selectedMissionListTab || 'complete'
            }
            style={{ marginBottom: 0 }}
          />
        </section>

        {/* Section 3: Community & Invites */}
        <section aria-label="Community and Invites">
          {showCommunityHeader && (
            <div
              className={css`
                margin-bottom: 1.2rem;
                @media (max-width: ${mobileMaxWidth}) {
                  padding: 0 1.4rem;
                }
              `}
            >
              <h2
                className={css`
                  margin: 0;
                  font-size: 1.9rem;
                  font-weight: 700;
                  color: var(--tw-ink, #0f172a);
                `}
              >
                Community &amp; Invites
              </h2>
              <p
                className={css`
                  margin: 0.25rem 0 0;
                  font-size: 1.35rem;
                  color: var(--tw-muted, #64748b);
                `}
              >
                Friends welcomed to Twinkle and Bridge Builder stories
              </p>
            </div>
          )}
          <div
            className={css`
              display: flex;
              flex-direction: column;
              gap: 1.4rem;
            `}
          >
            <BroughtFriends profile={profile} />
            <BridgeStories
              profileId={profileId}
              onLoadedCount={setBridgeStoryCount}
            />
          </div>
        </section>

        <div
          className={css`
            display: block;
            height: 7rem;
            @media (max-width: ${mobileMaxWidth}) {
              height: calc(var(--mobile-nav-total-height) + 2.5rem);
            }
          `}
        />
      </div>
    </ErrorBoundary>
  );
}

function StatTile({
  icon,
  iconColor,
  label,
  value,
  sublabel,
  valueColor
}: {
  icon: string;
  iconColor: string;
  label: string;
  value: string;
  sublabel: string;
  valueColor?: string;
}) {
  return (
    <div
      className={css`
        padding: 1.2rem 1.4rem;
        border-radius: var(--tw-radius-md, 12px);
        background: var(--tw-well, #f8fafc);
        border: 1px solid var(--tw-line, #e2e8f0);
        min-width: 0;
      `}
    >
      <div
        className={css`
          display: flex;
          align-items: center;
          gap: 0.55rem;
          font-size: 1.2rem;
          font-weight: 600;
          color: var(--tw-muted, #64748b);
          margin-bottom: 0.45rem;
        `}
      >
        <Icon icon={icon} style={{ color: iconColor }} />
        <span>{label}</span>
      </div>
      <div
        style={valueColor ? { color: valueColor } : undefined}
        className={css`
          font-size: 1.9rem;
          font-weight: 700;
          color: var(--tw-ink, #0f172a);
          line-height: 1.2;
          font-variant-numeric: tabular-nums;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        `}
      >
        {value}
      </div>
      <div
        className={css`
          margin-top: 0.25rem;
          font-size: 1.2rem;
          color: var(--tw-muted, #64748b);
          font-variant-numeric: tabular-nums;
        `}
      >
        {sublabel}
      </div>
    </div>
  );
}
