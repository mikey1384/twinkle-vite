import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import Loading from '~/components/Loading';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import AppReferralProgress, { type AppReferrals } from './AppReferralProgress';
import KarmaExplanationModal from './KarmaExplanationModal';
import ShareAnalyticsPanel from './ShareAnalyticsPanel';
import type { PromoterFocusRequest } from './ShareAnalyticsView';
import {
  parsePromoterAnalyticsFocus,
  stripPromoterAnalyticsParams
} from './shareAnalytics';
import { describeReferralLaunchpadOffer } from '~/helpers/lumineCampaignPayout';
import { homePanelClass } from '~/theme/homePanels';
import { useHomePanelVars } from '~/theme/hooks/useHomePanelVars';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { formatPicksLeft, type PicksStatus } from '~/helpers/picksStore';

export interface KarmaLaunchpadProgress {
  recommendNotes: { today: number; dailyCap: number; kpPerAction: number };
  peerHelper: { today: number; dailyCap: number; kpPerAction: number };
  creatorRipple: { today: number; dailyCap: number; kpPerAction: number };
  appReferrals: AppReferrals;
}

export interface KarmaV2Breakdown {
  legacyKarma: number;
  scoutKarma: number;
  creatorKarma: number;
  sponsorKarma: number;
  welcomeScoutKarma: number;
  recommendNoteKarma: number;
  peerHelperKarma: number;
  creatorRippleKarma: number;
  appReferralKarma: number;
  thoughtfulNoteCount: number;
  peerHelperCount: number;
  creatorRippleCount: number;
  appReferralCount: number;
  adjustmentKarma: number;
  picks: PicksStatus | null;
  pendingPicks: number;
  launchpad?: KarmaLaunchpadProgress | null;
}

const karmaCardClass = css`
  border-radius: 14px;
  font-family: var(--tw-font-ui);
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 0;
  }
`;

const headerRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.8rem 1rem;
`;

const balanceTitleClass = css`
  font-size: 2.0rem;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.015em;
  color: var(--tw-ink, #0f172a);
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.8rem;
  }
`;

const subMetaRowClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 0.5rem;
`;

const picksChipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.3rem 0.9rem;
  border-radius: 9999px;
  font-size: 1.25rem;
  font-weight: 600;
  white-space: nowrap;
  background: var(--tw-karma-bg, #fffbeb);
  border: 1px solid var(--tw-karma-border, #fde68a);
  color: var(--tw-karma-ink, #78350f);
`;

const sectionLabelClass = css`
  margin-top: 1.6rem;
  margin-bottom: 0.75rem;
  font-size: 1.25rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
`;

const launchpadListClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const launchpadRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.15rem 1.3rem;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
  &:hover {
    border-color: #cbd5e1;
    background: #ffffff;
  }
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    align-items: stretch;
    gap: 0.8rem;
  }
`;

const launchpadLeftClass = css`
  display: flex;
  align-items: flex-start;
  gap: 0.95rem;
  min-width: 0;
  flex: 1 1 auto;
`;

const launchpadIconClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3.4rem;
  height: 3.4rem;
  flex-shrink: 0;
  border-radius: 10px;
  font-size: 1.45rem;
`;

const launchpadTitleRowClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.55rem;
`;

const launchpadTitleClass = css`
  font-size: 1.5rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.3;
`;

const kpPillClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.18rem 0.65rem;
  border-radius: 9999px;
  font-size: 1.2rem;
  font-weight: 700;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  font-variant-numeric: tabular-nums;
`;

const progressMetaClass = css`
  font-size: 1.2rem;
  font-weight: 500;
  color: #64748b;
  font-variant-numeric: tabular-nums;
`;

const shareSectionClass = css`
  scroll-margin-top: 6rem;
`;

const launchpadDescClass = css`
  margin-top: 0.25rem;
  font-size: 1.35rem;
  line-height: 1.45;
  color: #475569;
`;

export default function KarmaStatus({
  karmaPoints,
  level,
  loading,
  numApprovedRecommendations,
  numPostsRewarded,
  numRecommended,
  numTwinklesRewarded,
  numSponsoredBuildHandoffs = 0,
  karmaV2 = null,
  title,
  userId,
  userType
}: {
  karmaPoints: number;
  level: number;
  loading: boolean;
  numApprovedRecommendations: number;
  numPostsRewarded: number;
  numRecommended: number;
  numTwinklesRewarded: number;
  numSponsoredBuildHandoffs?: number;
  karmaV2?: KarmaV2Breakdown | null;
  title: string;
  userId: number;
  userType: string;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [karmaExplanationShown, setKarmaExplanationShown] = useState(false);
  const [sharePanelOpen, setSharePanelOpen] = useState(false);
  const [promoterFocus, setPromoterFocus] =
    useState<PromoterFocusRequest | null>(null);
  // The viewer that owns the open panel and its focus. Another account
  // (a switch, not the first sign-in resolve) never inherits either.
  const [panelOwnerId, setPanelOwnerId] = useState(userId);
  if (panelOwnerId !== userId) {
    setPanelOwnerId(userId);
    if (panelOwnerId > 0) {
      setSharePanelOpen(false);
      setPromoterFocus(null);
    }
  }
  const urlOwnerRef = useRef(userId);
  const urlFocus = parsePromoterAnalyticsFocus(location.search, location.state);
  const urlFocusPromoterId = urlFocus?.promoterUserId ?? null;
  const urlFocusBuildId = urlFocus?.buildId ?? null;
  const hasUrlFocus = !!urlFocus;
  const homeMenuItemActiveRole = useRoleColor('homeMenuItemActive', {
    fallback: 'logoBlue'
  });
  const accentColor = useMemo(
    () => homeMenuItemActiveRole.getColor() || Color.logoBlue(),
    [homeMenuItemActiveRole]
  );
  const { panelVars, themeStyles, headingColor } = useHomePanelVars(0.08, {
    neutralSurface: true
  });
  const karmaPanelVars = useMemo(
    () =>
      ({
        ...panelVars,
        ['--home-panel-surface' as const]: '#ffffff',
        ['--home-panel-tint' as const]:
          themeStyles.hoverBg ||
          homeMenuItemActiveRole.getColor(0.14) ||
          Color.logoBlue(0.14),
        ['--home-panel-border' as const]: '#e2e8f0',
        ['--home-panel-heading' as const]: headingColor,
        ['--home-panel-accent' as const]: accentColor,
        ['--home-panel-color' as const]: Color.darkerGray(),
        ['--home-panel-gap' as const]: '1.2rem',
        ['--home-panel-padding' as const]: '1.9rem 2.2rem',
        ['--home-panel-mobile-padding' as const]: '1.5rem 1.4rem'
      }) as React.CSSProperties,
    [accentColor, headingColor, panelVars, homeMenuItemActiveRole, themeStyles.hoverBg]
  );

  const displayedKarmaPoints = useMemo(() => {
    if (karmaPoints) {
      return addCommasToNumber(karmaPoints);
    }
    return '0';
  }, [karmaPoints]);

  // An account switch on /settings?panel=promoters&... drops the previous
  // account's target from the URL and router state too.
  useEffect(() => {
    const prevOwner = urlOwnerRef.current;
    urlOwnerRef.current = userId;
    if (!prevOwner || prevOwner === userId || !hasUrlFocus) return;
    navigate(
      {
        pathname: location.pathname,
        search: stripPromoterAnalyticsParams(location.search)
      },
      { replace: true, state: null }
    );
  }, [hasUrlFocus, location.pathname, location.search, navigate, userId]);

  // ?panel=promoters (a promotion.started notification, or a reload of
  // one) opens Promoter Analytics. Each navigation has its own key, so a
  // second tap while already on /settings re-focuses. Leaving it (browser
  // Back to plain /settings) clears the consumed focus so URL and state
  // agree. Scrolling to the target belongs to ShareAnalyticsView alone,
  // once the report read for this focus has arrived.
  useEffect(() => {
    if (!hasUrlFocus) {
      setPromoterFocus(null);
      return;
    }
    setSharePanelOpen(true);
    setPromoterFocus({
      promoterUserId: urlFocusPromoterId,
      buildId: urlFocusBuildId,
      token: location.key
    });
  }, [hasUrlFocus, location.key, urlFocusBuildId, urlFocusPromoterId]);

  if (!userId) return null;

  const launchpad = karmaV2?.launchpad || null;
  const referrals = launchpad?.appReferrals;
  // Server rates only: an omitted launchpad or a rollback (all zero) shows
  // neutral copy, never a guessed amount.
  const referralOffer = describeReferralLaunchpadOffer(referrals);

  return (
    <div className={cx(homePanelClass, karmaCardClass)} style={karmaPanelVars}>
      {loading ? (
        <Loading style={{ height: '10rem' }} />
      ) : (
        <div>
          <div className={headerRowClass}>
            <span className={balanceTitleClass}>
              You have {displayedKarmaPoints} Karma Points
            </span>
            <Button
              variant="outline"
              tone="raised"
              shape="rounded"
              size="sm"
              color="neutral"
              trailingIcon="arrow-right"
              onClick={() => setKarmaExplanationShown(true)}
            >
              How Karma works
            </Button>
          </div>

          {karmaV2?.picks && (
            <div className={subMetaRowClass}>
              <span className={picksChipClass}>
                <Icon icon="heart" style={{ color: '#d97706' }} />
                <span>{formatPicksLeft(karmaV2.picks)}</span>
              </span>
            </div>
          )}

          <div className={sectionLabelClass}>Ways to Earn Karma</div>
          <div className={launchpadListClass} data-testid="karma-launchpad">
            <div className={launchpadRowClass}>
              <div className={launchpadLeftClass}>
                <span
                  className={launchpadIconClass}
                  style={{
                    background: '#fff1f2',
                    border: '1px solid #fecdd3',
                    color: '#e11d48'
                  }}
                >
                  <Icon icon="heart" />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className={launchpadTitleRowClass}>
                    <span className={launchpadTitleClass}>
                      Praise a Great Post
                    </span>
                    <span className={kpPillClass}>+{launchpad?.recommendNotes?.kpPerAction ?? 100} KP</span>
                    <span className={progressMetaClass}>
                      {launchpad?.recommendNotes?.today ?? 0} /{' '}
                      {launchpad?.recommendNotes?.dailyCap ?? 30} today
                    </span>
                  </div>
                  <div className={launchpadDescClass}>
                    Recommend a post and write a short, specific note explaining
                    why it stood out.
                  </div>
                </div>
              </div>
              <Button
                variant="outline"
                color="neutral"
                shape="rounded"
                size="sm"
                trailingIcon="arrow-right"
                onClick={() => navigate('/')}
              >
                Browse Home
              </Button>
            </div>

            <div className={launchpadRowClass}>
              <div className={launchpadLeftClass}>
                <span
                  className={launchpadIconClass}
                  style={{
                    background: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    color: '#059669'
                  }}
                >
                  <Icon icon="rocket" />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className={launchpadTitleRowClass}>
                    <span className={launchpadTitleClass}>
                      Share Your Lumine App
                    </span>
                    {referralOffer.pill && (
                      <span className={kpPillClass}>{referralOffer.pill}</span>
                    )}
                  </div>
                  <div className={launchpadDescClass}>
                    {referralOffer.description}
                  </div>
                  {referrals && (
                    <AppReferralProgress referrals={referrals} className={launchpadDescClass} />
                  )}
                </div>
              </div>
              <Button
                variant={sharePanelOpen ? 'soft' : 'outline'}
                color="neutral"
                shape="rounded"
                size="sm"
                trailingIcon={sharePanelOpen ? 'chevron-up' : 'chart-line'}
                aria-expanded={sharePanelOpen}
                onClick={handleToggleSharePanel}
              >
                {sharePanelOpen ? 'Hide links & stats' : 'Links & stats'}
              </Button>
            </div>
          </div>

          {/* Keyed by viewer: another account never inherits this panel. */}
          <div className={shareSectionClass}>
            {sharePanelOpen && panelOwnerId === userId && (
              <ShareAnalyticsPanel
                key={userId}
                viewerId={userId}
                initialTab={promoterFocus ? 'promoters' : undefined}
                promoterFocus={promoterFocus}
              />
            )}
          </div>

          {karmaExplanationShown && (
            <KarmaExplanationModal
              userLevel={level}
              displayedKarmaPoints={displayedKarmaPoints}
              numApprovedRecommendations={numApprovedRecommendations}
              numPostsRewarded={numPostsRewarded}
              numRecommended={numRecommended}
              numTwinklesRewarded={numTwinklesRewarded}
              numSponsoredBuildHandoffs={numSponsoredBuildHandoffs}
              karmaV2={karmaV2}
              onHide={() => setKarmaExplanationShown(false)}
              userType={userType}
              userTitle={title}
            />
          )}
        </div>
      )}
    </div>
  );

  function handleToggleSharePanel() {
    if (!sharePanelOpen) {
      setSharePanelOpen(true);
      return;
    }
    // Hiding ends a notification focus: drop it (and its URL params) so
    // "Links & stats" reopens My Campaigns as usual.
    setSharePanelOpen(false);
    setPromoterFocus(null);
    if (hasUrlFocus) {
      navigate(
        {
          pathname: location.pathname,
          search: stripPromoterAnalyticsParams(location.search)
        },
        { replace: true, state: null }
      );
    }
  }
}
