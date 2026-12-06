import React, { useEffect, useRef, useState } from 'react';
import LumineRescueEntry from '~/components/LumineRescueEntry';
import LumineCliHighlight from '~/components/LumineCliHighlight';
import { useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import Modal from '~/components/Modal';
import RechargeAiEnergyConfirmModal from '~/components/Modals/RechargeAiEnergyConfirmModal';
import { Color } from '~/constants/css';
import {
  useAppContext,
  useHomeContext,
  useKeyContext,
  useNotiContext
} from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { getAiEnergyDisplay } from '~/helpers/aiEnergyDisplay';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import Community from './Community';
import {
  defaultDonorData,
  defaultFundStats,
  errorHasActualCommunityFundsBalance,
  FULL_RECHARGE_COST,
  getSectionMeta,
  isCommunityRechargeRequirement
} from './helpers';
import Leaderboard from './Leaderboard';
import Overview from './Overview';
import UsageHistory from './UsageHistory';
import {
  bodyCls,
  headerIconCls,
  headerSubtitleCls,
  headerTextWrapCls,
  headerTitleCls,
  headerWrapCls,
  loadingCls,
  overviewPageCls,
  sectionNavCls
} from './styles';
import type {
  AiEnergyDashboardModalProps,
  AiUsagePolicy,
  DashboardSection,
  DonorLeaderboard,
  FundStats
} from './types';

export default function AiEnergyDashboardModal({
  onHide,
  modalLevel
}: AiEnergyDashboardModalProps) {
  const navigate = useNavigate();
  const liveAiUsagePolicy = useNotiContext(
    (v) => v.state.todayStats?.aiUsagePolicy
  ) as AiUsagePolicy | null | undefined;
  const livePolicyRef = useRef(liveAiUsagePolicy);
  livePolicyRef.current = liveAiUsagePolicy;
  const mountedRef = useRef(true);
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  const myId = useKeyContext((v) => v.myState.userId);
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const communityFunds = useKeyContext((v) => v.myState.communityFunds);
  const communityFundsLoaded = useKeyContext(
    (v) => v.myState.communityFundsLoaded
  );
  const loadCommunityFunds = useAppContext(
    (v) => v.requestHelpers.loadCommunityFunds
  );
  const loadCommunityFundStats = useAppContext(
    (v) => v.requestHelpers.loadCommunityFundStats
  );
  const loadDonorLeaderboard = useAppContext(
    (v) => v.requestHelpers.loadDonorLeaderboard
  );
  const getAiEnergyPolicy = useAppContext(
    (v) => v.requestHelpers.getAiEnergyPolicy
  );
  const purchaseAiEnergyRecharge = useAppContext(
    (v) => v.requestHelpers.purchaseAiEnergyRecharge
  );
  const onSetChessPuzzleModalShown = useHomeContext(
    (v) => v.actions.onSetChessPuzzleModalShown
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onSetCommunityFunds = useAppContext(
    (v) => v.user.actions.onSetCommunityFunds
  );
  const energyAccentRole = useRoleColor('button', {
    themeName: profileTheme,
    fallback: profileTheme || 'logoBlue'
  });

  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] =
    useState<DashboardSection>('overview');
  const [userMenuShown, setUserMenuShown] = useState(false);
  const [communityFundsConfirmed, setCommunityFundsConfirmed] = useState(false);
  const [fundStats, setFundStats] = useState<FundStats>(defaultFundStats);
  const [donorData, setDonorData] =
    useState<DonorLeaderboard>(defaultDonorData);
  const [aiUsagePolicy, setAiUsagePolicy] = useState<AiUsagePolicy | null>(
    null
  );
  const [chargeLoading, setChargeLoading] = useState(false);
  const [chargeError, setChargeError] = useState('');
  const [paidChargeConfirmShown, setPaidChargeConfirmShown] = useState(false);
  const [refillRefreshLoading, setRefillRefreshLoading] = useState(false);
  const [refillRefreshError, setRefillRefreshError] = useState('');

  const energyAccentColor = energyAccentRole.getColor();
  const energyAccentSoft = energyAccentRole.getColor(0.1);
  const energyAccentBorder = energyAccentRole.getColor(0.18);
  const communityAccentColor = Color.rose();
  const communityAccentSoft = Color.rose(0.1);
  const leaderboardAccentColor = Color.gold();
  const leaderboardAccentSoft = Color.gold(0.15);
  const sectionMeta = getSectionMeta(activeSection);
  const rechargeCost = Math.max(
    1,
    aiUsagePolicy?.resetCost || FULL_RECHARGE_COST
  );
  const formattedRechargeCost = addCommasToNumber(rechargeCost);
  const availableCoins = Math.max(0, Number(twinkleCoins || 0));
  const totalCommunityFunds = Math.max(0, Number(communityFunds || 0));
  const communityFundBalanceKnown =
    communityFundsConfirmed || communityFundsLoaded || totalCommunityFunds > 0;
  const energySegments = Math.max(
    1,
    Number(aiUsagePolicy?.energySegments || 5)
  );
  const allRequirements =
    aiUsagePolicy?.communityFundResetEligibility?.requirements || [];
  const requirements = allRequirements.filter(isCommunityRechargeRequirement);
  const completedRequirementCount = requirements.filter(
    (requirement) => requirement.done
  ).length;
  const requirementCount = requirements.length;
  const communityRechargeCoinsRemaining = Math.max(
    0,
    Number(aiUsagePolicy?.communityFundRechargeCoinsRemaining || 0)
  );
  const communityRechargeDailyCap = Math.max(
    0,
    Number(aiUsagePolicy?.communityFundRechargeCoinsDailyCap || 0)
  );
  const communitySponsoredChargeUnlocked =
    !!aiUsagePolicy?.communityFundResetEligibility?.eligible;
  const communityRequirementsComplete =
    requirementCount > 0 && completedRequirementCount >= requirementCount;
  const communityDailyCapAvailable =
    communityRechargeCoinsRemaining >= rechargeCost;
  const communityFundHasEnoughCoins =
    !communityFundBalanceKnown || totalCommunityFunds >= rechargeCost;
  const shouldUseCommunityFundsForCharge =
    communitySponsoredChargeUnlocked &&
    communityDailyCapAvailable &&
    communityFundHasEnoughCoins;
  const communityRechargeReady = shouldUseCommunityFundsForCharge;
  const energyDepleted =
    typeof aiUsagePolicy?.energyRemaining === 'number' &&
    aiUsagePolicy.energyRemaining <= 0;
  // Recharging opens under 5% (Mikey 11-28), not only at empty; an older API
  // without the field keeps the old empty-only rule.
  const canRecharge =
    typeof aiUsagePolicy?.canRecharge === 'boolean'
      ? aiUsagePolicy.canRecharge
      : energyDepleted;
  const batteryState = energyDepleted ? 'Battery empty.' : 'Battery low.';
  const freeChargeAvailable =
    canRecharge && shouldUseCommunityFundsForCharge;
  const chargeButtonVariant = freeChargeAvailable ? 'gold' : 'orange';
  let chargeButtonMeta = `${formattedRechargeCost} coins`;
  if (freeChargeAvailable) {
    chargeButtonMeta = communityFundBalanceKnown
      ? 'Free now via community fund.'
      : 'Community fund balance is syncing. Sponsored recharge will be tried first.';
  } else if (
    canRecharge &&
    communityRequirementsComplete &&
    !communitySponsoredChargeUnlocked
  ) {
    chargeButtonMeta =
      availableCoins >= rechargeCost
        ? `Today's sponsored recharges are already used. Paid recharge: ${formattedRechargeCost} coins.`
        : `Today's sponsored recharges are already used. You have ${addCommasToNumber(availableCoins)} coins.`;
  } else if (
    canRecharge &&
    communitySponsoredChargeUnlocked &&
    !communityDailyCapAvailable
  ) {
    chargeButtonMeta =
      availableCoins >= rechargeCost
        ? `Sponsored limit used up today. Paid recharge: ${formattedRechargeCost} coins.`
        : `Sponsored limit used up today. You have ${addCommasToNumber(availableCoins)} coins.`;
  } else if (
    canRecharge &&
    !communityFundHasEnoughCoins
  ) {
    chargeButtonMeta =
      availableCoins >= rechargeCost
        ? `Community fund is below ${formattedRechargeCost} coins right now. Paid recharge: ${formattedRechargeCost} coins.`
        : `Community fund is below ${formattedRechargeCost} coins right now. You have ${addCommasToNumber(availableCoins)} coins.`;
  } else if (
    canRecharge &&
    requirementCount > 0 &&
    !communityRequirementsComplete
  ) {
    chargeButtonMeta =
      availableCoins >= rechargeCost
        ? `Paid recharge: ${formattedRechargeCost} coins. Or finish the tasks below for a sponsored charge.`
        : `Need ${formattedRechargeCost} coins, or finish the tasks below for a sponsored charge.`;
  } else if (availableCoins < rechargeCost) {
    chargeButtonMeta = `${formattedRechargeCost} coins required. You have ${addCommasToNumber(availableCoins)}.`;
  }
  const currentModeLabel = aiUsagePolicy
    ? aiUsagePolicy.currentMode === 'low_energy'
      ? 'Lite Mode'
      : 'Max Mode'
    : 'Unavailable';
  let overviewDescription = 'Battery and sponsored recharges.';
  if (freeChargeAvailable) {
    overviewDescription = communityFundBalanceKnown
      ? `${batteryState} A free sponsored recharge is ready now.`
      : `${batteryState} Sponsored recharge is available and the fund balance is syncing.`;
  } else if (
    canRecharge &&
    communityRequirementsComplete &&
    !communitySponsoredChargeUnlocked
  ) {
    overviewDescription =
      `${batteryState} Today's sponsored recharges are already used.`;
  } else if (
    canRecharge &&
    communitySponsoredChargeUnlocked &&
    !communityDailyCapAvailable
  ) {
    overviewDescription =
      `${batteryState} Today's sponsored recharge limit is already used up.`;
  } else if (
    canRecharge &&
    communitySponsoredChargeUnlocked &&
    !communityFundHasEnoughCoins
  ) {
    overviewDescription =
      `${batteryState} Community tasks are done, but the shared fund is too low right now.`;
  } else if (canRecharge && !energyDepleted) {
    overviewDescription =
      "Battery low. Recharging adds a full battery, and you keep what's left.";
  } else if (!communityFundHasEnoughCoins) {
    overviewDescription =
      'Community fund needs more coins before another sponsored recharge is available.';
  } else if (communityRechargeReady) {
    overviewDescription =
      'You still have AI Energy. A sponsored recharge is ready when it drops under 5%.';
  }
  const communityStatusLabel =
    requirementCount > 0
      ? communityRechargeReady
        ? 'Sponsored ready'
        : communityRequirementsComplete && !communitySponsoredChargeUnlocked
          ? 'Used today'
          : communitySponsoredChargeUnlocked && !communityDailyCapAvailable
            ? 'Daily cap used'
            : !communityFundHasEnoughCoins
            ? 'Fund too low'
            : `${completedRequirementCount}/${requirementCount} complete`
      : 'Tasks unavailable';

  // The battery, recharge options and sponsored-recharge tasks as shown.
  useAgentScreenState(
    'aiEnergy',
    !loading && aiUsagePolicy
      ? {
          section: activeSection,
          energy: getAiEnergyDisplay(aiUsagePolicy).label,
          mode: currentModeLabel,
          status: overviewDescription,
          resetCost: rechargeCost,
          rechargeButton: canRecharge
            ? { free: freeChargeAvailable, note: chargeButtonMeta }
            : null,
          paidRechargeAffordable: availableCoins >= rechargeCost,
          canUseCommunityFunds: shouldUseCommunityFundsForCharge,
          community: {
            eligible: communitySponsoredChargeUnlocked,
            status: communityStatusLabel,
            requirements: requirements.map(
              ({ label, done, current, required }) => ({
                label,
                done,
                current,
                required
              })
            ),
            dailyCapCoinsLeft: communityRechargeCoinsRemaining,
            dailyCap: communityRechargeDailyCap,
            fundBalance: totalCommunityFunds
          }
        }
      : null
  );

  useEffect(() => {
    let cancelled = false;
    mountedRef.current = true;

    init();

    return () => {
      cancelled = true;
      mountedRef.current = false;
    };

    async function init() {
      const policyAtRequest = livePolicyRef.current;
      try {
        const [
          fundsResponse,
          statsResponse,
          donorResponse,
          aiUsagePolicyResponse
        ] = await Promise.all([
          loadCommunityFunds().catch((error: any) => {
            console.error('Failed to load community fund balance:', error);
            return null;
          }),
          loadCommunityFundStats().catch((error: any) => {
            console.error('Failed to load community fund stats:', error);
            return defaultFundStats;
          }),
          loadDonorLeaderboard().catch((error: any) => {
            console.error('Failed to load donor leaderboard:', error);
            return defaultDonorData;
          }),
          getAiEnergyPolicy().catch((error: any) => {
            console.error('Failed to load AI Energy policy:', error);
            return null;
          })
        ]);

        if (cancelled) return;

        if (typeof fundsResponse?.totalFunds === 'number') {
          onSetCommunityFunds(Number(fundsResponse.totalFunds || 0));
          setCommunityFundsConfirmed(true);
        }
        setFundStats({
          ...defaultFundStats,
          ...(statsResponse || {})
        });
        setDonorData({
          ...defaultDonorData,
          ...(donorResponse || {})
        });
        // A live usage/recharge event arriving during this read wins over a
        // potentially older HTTP snapshot. Never roll back the shared balance.
        if (
          aiUsagePolicyResponse?.aiUsagePolicy &&
          livePolicyRef.current === policyAtRequest
        ) {
          setAiUsagePolicy(aiUsagePolicyResponse.aiUsagePolicy);
          onUpdateTodayStats({
            newStats: { aiUsagePolicy: aiUsagePolicyResponse.aiUsagePolicy }
          });
        }
      } catch (error) {
        console.error('Failed to load AI Energy dashboard data:', error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setUserMenuShown(false);
  }, [activeSection]);

  useEffect(() => {
    if (!liveAiUsagePolicy) return;
    setAiUsagePolicy((currentPolicy) => ({
      ...liveAiUsagePolicy,
      ...(currentPolicy?.communityFundResetEligibility &&
      !liveAiUsagePolicy.communityFundResetEligibility &&
      (!liveAiUsagePolicy.dayIndex ||
        liveAiUsagePolicy.dayIndex === currentPolicy.dayIndex)
        ? {
            communityFundResetEligibility:
              currentPolicy.communityFundResetEligibility
          }
        : {})
    }));
  }, [liveAiUsagePolicy]);

  return (
    <>
      <Modal
        modalKey="AiEnergyDashboardModal"
        isOpen
        onClose={onHide}
        closeOnBackdropClick={!userMenuShown}
        modalLevel={modalLevel}
        size="lg"
        bodyPadding={0}
        header={
          <div className={headerWrapCls}>
            <div
              className={headerIconCls}
              style={{
                color:
                  activeSection === 'community'
                    ? communityAccentColor
                    : activeSection === 'leaderboard'
                      ? leaderboardAccentColor
                      : energyAccentColor,
                background:
                  activeSection === 'community'
                    ? communityAccentSoft
                    : activeSection === 'leaderboard'
                      ? leaderboardAccentSoft
                      : energyAccentSoft
              }}
            >
              <Icon icon={sectionMeta.icon} />
            </div>
            <div className={headerTextWrapCls}>
              <div className={headerTitleCls}>{sectionMeta.title}</div>
              <div className={headerSubtitleCls}>{sectionMeta.subtitle}</div>
            </div>
          </div>
        }
        footer={
          <Button variant="ghost" onClick={onHide}>
            Close
          </Button>
        }
      >
        {loading ? (
          <Loading className={loadingCls} />
        ) : (
          <div className={bodyCls}>
            <div className={sectionNavCls}>
              <Button
                color="logoBlue"
                variant={activeSection === 'overview' ? 'solid' : 'soft'}
                tone="flat"
                size="sm"
                shape="pill"
                uppercase={false}
                onClick={() => setActiveSection('overview')}
              >
                Overview
              </Button>
              <Button
                color="green"
                variant={activeSection === 'usage' ? 'solid' : 'soft'}
                tone="flat"
                size="sm"
                shape="pill"
                uppercase={false}
                onClick={() => setActiveSection('usage')}
              >
                Usage
              </Button>
              <Button
                color="rose"
                variant={activeSection === 'community' ? 'solid' : 'soft'}
                tone="flat"
                size="sm"
                shape="pill"
                uppercase={false}
                onClick={() => setActiveSection('community')}
              >
                Community
              </Button>
              <Button
                color="orange"
                variant={activeSection === 'leaderboard' ? 'solid' : 'soft'}
                tone="flat"
                size="sm"
                shape="pill"
                uppercase={false}
                onClick={() => setActiveSection('leaderboard')}
              >
                Leaderboard
              </Button>
            </div>

            {activeSection === 'overview' && (
              <div className={overviewPageCls}>
                <LumineRescueEntry
                  eventType="aiEnergy"
                  active={energyDepleted}
                  onRedeemed={handleRescueRedeemed}
                  style={{ marginBottom: '1rem' }}
                />
                <Overview
                  chargeButtonDisabled={
                    chargeLoading ||
                    refillRefreshLoading ||
                    (!freeChargeAvailable && availableCoins < rechargeCost)
                  }
                  chargeButtonLoading={chargeLoading}
                  chargeButtonMeta={chargeButtonMeta}
                  chargeButtonShiny={freeChargeAvailable}
                  chargeButtonVariant={chargeButtonVariant}
                  onCharge={handleChargeClick}
                  showChargeButton={canRecharge}
                  chargeError={chargeError}
                  currentModeLabel={currentModeLabel}
                  energyAccentColor={energyAccentColor}
                  energyAccentSoft={energyAccentSoft}
                  energyBorderColor={energyAccentBorder}
                  energyPolicy={aiUsagePolicy}
                  onRefreshBalance={handleRefreshBalance}
                  refillRefreshLoading={refillRefreshLoading || chargeLoading}
                  refillRefreshError={refillRefreshError}
                  energySegments={energySegments}
                  heroDescription={overviewDescription}
                />
                <LumineCliHighlight onNavigateAway={onHide} />
                <Community
                  communityAccentColor={communityAccentColor}
                  communityAccentSoft={communityAccentSoft}
                  communityRechargeDailyCap={communityRechargeDailyCap}
                  communityRechargeCoinsRemaining={
                    communityRechargeCoinsRemaining
                  }
                  communityDailyCapAvailable={communityDailyCapAvailable}
                  communityFundHasEnoughCoins={communityFundHasEnoughCoins}
                  communityRequirementsComplete={communityRequirementsComplete}
                  communityRechargeReady={communityRechargeReady}
                  communityStatusLabel={communityStatusLabel}
                  communitySponsoredChargeUnlocked={
                    communitySponsoredChargeUnlocked
                  }
                  energyAccentColor={energyAccentColor}
                  fundStats={fundStats}
                  onOpenChessPuzzle={handleOpenChessPuzzle}
                  onOpenLumineBuild={handleOpenLumineBuild}
                  rechargeCost={rechargeCost}
                  requirements={requirements}
                  totalFunds={totalCommunityFunds}
                />
                <Leaderboard
                  communityAccentColor={communityAccentColor}
                  donorData={donorData}
                  fundStats={fundStats}
                  myId={myId}
                  setUserMenuShown={setUserMenuShown}
                />
              </div>
            )}

            {activeSection === 'usage' && (
              <UsageHistory
                accentColor={energyAccentColor}
                accentSoft={energyAccentSoft}
                energyUsedToday={
                  typeof aiUsagePolicy?.energyUsed === 'number'
                    ? aiUsagePolicy.energyUsed
                    : null
                }
                energyPolicy={aiUsagePolicy}
              />
            )}

            {activeSection === 'community' && (
              <Community
                communityAccentColor={communityAccentColor}
                communityAccentSoft={communityAccentSoft}
                communityRechargeDailyCap={communityRechargeDailyCap}
                communityRechargeCoinsRemaining={communityRechargeCoinsRemaining}
                communityDailyCapAvailable={communityDailyCapAvailable}
                communityFundHasEnoughCoins={communityFundHasEnoughCoins}
                communityRequirementsComplete={communityRequirementsComplete}
                communityRechargeReady={communityRechargeReady}
                communityStatusLabel={communityStatusLabel}
                communitySponsoredChargeUnlocked={
                  communitySponsoredChargeUnlocked
                }
                energyAccentColor={energyAccentColor}
                fundStats={fundStats}
                onOpenChessPuzzle={handleOpenChessPuzzle}
                onOpenLumineBuild={handleOpenLumineBuild}
                rechargeCost={rechargeCost}
                requirements={requirements}
                totalFunds={totalCommunityFunds}
              />
            )}

            {activeSection === 'leaderboard' && (
              <Leaderboard
                communityAccentColor={communityAccentColor}
                donorData={donorData}
                fundStats={fundStats}
                myId={myId}
                setUserMenuShown={setUserMenuShown}
              />
            )}
          </div>
        )}
      </Modal>
      {paidChargeConfirmShown && (
        <RechargeAiEnergyConfirmModal
          modalLevel={(modalLevel ?? 1) + 1}
          cost={rechargeCost}
          loading={chargeLoading}
          onHide={() => setPaidChargeConfirmShown(false)}
          onConfirm={handleConfirmPaidCharge}
        />
      )}
    </>
  );

  function handleOpenChessPuzzle() {
    onHide();
    navigate('/');
    onSetChessPuzzleModalShown(true);
  }

  async function handleRefreshBalance() {
    if (refillRefreshLoading || chargeLoading) return;
    const policyAtRequest = livePolicyRef.current;
    setRefillRefreshLoading(true);
    setRefillRefreshError('');
    try {
      const result = await getAiEnergyPolicy();
      if (!mountedRef.current || livePolicyRef.current !== policyAtRequest) return;
      const nextPolicy = result?.aiUsagePolicy;
      if (!nextPolicy) throw new Error('AI Energy balance was unavailable.');
      setAiUsagePolicy(nextPolicy);
      onUpdateTodayStats({ newStats: { aiUsagePolicy: nextPolicy } });
    } catch (error) {
      if (!mountedRef.current) return;
      console.error('Failed to refresh AI Energy:', error);
      setRefillRefreshError('Could not check your balance. Please try again.');
    } finally {
      if (mountedRef.current) setRefillRefreshLoading(false);
    }
  }

  function handleOpenLumineBuild() {
    onHide();
    navigate('/build');
  }

  function handleChargeClick() {
    if (!canRecharge || chargeLoading || refillRefreshLoading) return;
    setChargeError('');
    if (shouldUseCommunityFundsForCharge || rechargeCost <= 0) {
      void handleCharge();
      return;
    }
    setPaidChargeConfirmShown(true);
  }

  async function handleConfirmPaidCharge() {
    await handleCharge();
    setPaidChargeConfirmShown(false);
  }

  function handleRescueRedeemed(result: any) {
    const nextPolicy = result?.snapshot || result?.aiUsagePolicy || null;
    if (nextPolicy) {
      setAiUsagePolicy(nextPolicy);
      onUpdateTodayStats({
        newStats: {
          aiUsagePolicy: nextPolicy
        }
      });
    }
  }

  async function handleCharge() {
    if (!canRecharge || chargeLoading || refillRefreshLoading) return;
    setChargeError('');
    setChargeLoading(true);
    try {
      const result = await purchaseAiEnergyRecharge({
        useCommunityFunds: shouldUseCommunityFundsForCharge
      });
      const nextPolicy = result?.aiUsagePolicy || null;
      if (nextPolicy) {
        setAiUsagePolicy(nextPolicy);
        onUpdateTodayStats({
          newStats: {
            aiUsagePolicy: nextPolicy
          }
        });
      }
      if (typeof result?.newBalance === 'number') {
        onSetUserState({
          userId: myId,
          newState: { twinkleCoins: result.newBalance }
        });
      }
      if (typeof result?.communityFunds === 'number') {
        onSetCommunityFunds(Number(result.communityFunds || 0));
        setCommunityFundsConfirmed(true);
      }
    } catch (error: any) {
      console.error('Failed to recharge AI Energy:', error);
      if (error?.aiUsagePolicy) {
        setAiUsagePolicy(error.aiUsagePolicy);
        onUpdateTodayStats({
          newStats: {
            aiUsagePolicy: error.aiUsagePolicy
          }
        });
      }
      if (
        typeof error?.currentCommunityFunds === 'number' &&
        errorHasActualCommunityFundsBalance(error)
      ) {
        const normalizedCommunityFunds = Math.max(
          0,
          Number(error.currentCommunityFunds || 0)
        );
        onSetCommunityFunds(normalizedCommunityFunds);
        setCommunityFundsConfirmed(true);
      }
      setChargeError(error?.message || 'Unable to charge AI Energy right now.');
    } finally {
      setChargeLoading(false);
    }
  }
}
