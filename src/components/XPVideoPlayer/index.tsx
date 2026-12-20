import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import VideoPlayer from '~/components/VideoPlayer';
// the welcome greeter waits while a video plays (WelcomeTour/rules.ts)
import { reportWelcomeMedia } from '~/containers/App/WelcomeTour/store';
import ErrorBoundary from '~/components/ErrorBoundary';
import XPBar from './XPBar';
import Link from '~/components/Link';
import PlayButton, { PLAYER_PLAY_BUTTON_SIZE } from '~/components/PlayButton';
import { videoRewardHash } from '~/constants/defaultValues';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css, cx } from '@emotion/css';
import { useCinemaMode, cinemaBoxClass } from '~/components/CinemaMode';
import { useContentState } from '~/helpers/hooks';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { isMobile } from '~/helpers';
import { trackEvent } from '~/helpers/analytics';
import Icon from '~/components/Icon';
import Button from '~/components/Button';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

const intervalLength = 2000;
const deviceIsMobile = isMobile(navigator);

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
function parseRgba(input: string) {
  const m = input
    .replace(/\s+/g, '')
    .match(/rgba?\(([^,]+),([^,]+),([^,]+)(?:,([^\)]+))?\)/i);
  if (!m) return null;
  const [, r, g, b, a] = m;
  return {
    r: clamp(Number(r), 0, 255),
    g: clamp(Number(g), 0, 255),
    b: clamp(Number(b), 0, 255),
    a: a !== undefined ? clamp(Number(a), 0, 1) : 1
  };
}
function getReadableTextColor(bg: string) {
  const parsed = parseRgba(bg);
  if (!parsed) return Color.white();
  const normalize = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const luminance =
    0.2126 * normalize(parsed.r) +
    0.7152 * normalize(parsed.g) +
    0.0722 * normalize(parsed.b);
  return luminance >= 0.6 ? Color.darkBlueGray() : Color.white();
}

function XPVideoPlayer({
  isChat,
  isLink,
  byUser,
  rewardLevel = 0,
  minimized,
  onPlay,
  onPause,
  onCinemaModeChange,
  rememberTheaterMode,
  startFromBeginning = false,
  onVideoEnd,
  style = {},
  uploader,
  videoCode,
  videoId
}: {
  isChat?: boolean;
  isLink?: boolean;
  byUser?: boolean;
  rewardLevel?: number;
  minimized?: boolean;
  onPlay?: () => void;
  onPause?: (info: {
    currentTime: number;
    duration: number;
    reachedMaxWatchDuration: boolean;
    hasPlayed: boolean;
    isStillPaused: () => boolean;
  }) => void;
  onCinemaModeChange?: (active: boolean) => void;
  // watch pages remember the theater tier across navigation; casual embeds
  // (chat, comments, feed) keep it to their own mount
  rememberTheaterMode?: boolean;
  startFromBeginning?: boolean;
  onVideoEnd?: () => void;
  style?: React.CSSProperties;
  uploader?: any;
  videoCode?: string;
  videoId: number;
}) {
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const addVideoView = useAppContext((v) => v.requestHelpers.addVideoView);
  const finishWatchingVideo = useAppContext(
    (v) => v.requestHelpers.finishWatchingVideo
  );
  const loadVideoCurrentTime = useAppContext(
    (v) => v.requestHelpers.loadVideoCurrentTime
  );
  const updateCurrentlyWatching = useAppContext(
    (v) => v.requestHelpers.updateCurrentlyWatching
  );
  const updateUserCoins = useAppContext(
    (v) => v.requestHelpers.updateUserCoins
  );
  const updateUserXP = useAppContext((v) => v.requestHelpers.updateUserXP);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const updateTotalViewDuration = useAppContext(
    (v) => v.requestHelpers.updateTotalViewDuration
  );

  const rewardBoostLvl = useKeyContext((v) => v.myState.rewardBoostLvl);
  const userId = useKeyContext((v) => v.myState.userId);
  const twinkleXP = useKeyContext((v) => v.myState.twinkleXP);
  const loginRole = useRoleColor('login', { fallback: 'green' });
  const byUserIndicatorRole = useRoleColor('byUserIndicator', {
    fallback: 'logoBlue'
  });
  const byUserIndicatorTextRole = useRoleColor('byUserIndicatorText', {
    fallback: 'white'
  });
  const loginColor = loginRole.colorKey;
  const byUserIndicatorColor = useMemo(
    () =>
      byUserIndicatorRole.getColor(byUserIndicatorRole.defaultOpacity || 0.9) ||
      Color.logoBlue(0.9),
    [byUserIndicatorRole]
  );
  const byUserIndicatorTextColor = useMemo(
    () => byUserIndicatorTextRole.getColor() || '#fff',
    [byUserIndicatorTextRole]
  );
  const youtubeLinkBg = byUserIndicatorTextColor;
  const youtubeLinkTextColor = useMemo(
    () => getReadableTextColor(youtubeLinkBg),
    [youtubeLinkBg]
  );
  const coinRewardAmount = useMemo(
    () => videoRewardHash?.[rewardBoostLvl]?.coin || 2,
    [rewardBoostLvl]
  );

  const coinRewardAmountRef = useRef(coinRewardAmount);
  useEffect(() => {
    coinRewardAmountRef.current = coinRewardAmount;
  }, [coinRewardAmount]);

  const xpRewardAmount = useMemo(
    () => (videoRewardHash?.[rewardBoostLvl]?.xp || 20) * rewardLevel,
    [rewardBoostLvl, rewardLevel]
  );

  const xpRewardAmountRef = useRef(xpRewardAmount);
  useEffect(() => {
    xpRewardAmountRef.current = xpRewardAmount;
  }, [xpRewardAmount]);
  const twinkleXPRef = useRef(twinkleXP || 0);
  useEffect(() => {
    twinkleXPRef.current = twinkleXP || 0;
  }, [twinkleXP]);

  const onIncreaseNumCoinsEarned = useContentContext(
    (v) => v.actions.onIncreaseNumCoinsEarned
  );
  const onIncreaseNumXpEarned = useContentContext(
    (v) => v.actions.onIncreaseNumXpEarned
  );
  const onSetVideoProgress = useContentContext(
    (v) => v.actions.onSetVideoProgress
  );
  const onSetMediaStarted = useContentContext(
    (v) => v.actions.onSetMediaStarted
  );
  const onSetTimeWatched = useContentContext((v) => v.actions.onSetTimeWatched);

  const {
    started,
    timeWatched: prevTimeWatched = 0,
    isEditing,
    title: videoTitle,
    videoProgress = 0,
    numXpEarned = 0,
    numCoinsEarned = 0
  } = useContentState({
    contentType: 'video',
    contentId: videoId
  });

  const youtubePlayerRef = useRef<any>(null);
  const playerStateRef = useRef<{
    getCurrentTime: () => number;
    getDuration: () => number;
    getInternalPlayer: () => any;
  } | null>(null);

  const [playing, setPlaying] = useState(false);
  const [playerActivated, setPlayerActivated] = useState(false);
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const [reachedDailyLimit, setReachedDailyLimit] = useState(false);
  const [reachedMaxWatchDuration, setReachedMaxWatchDuration] = useState(false);
  const [startingPosition, setStartingPosition] = useState(0);
  const [myViewDuration, setMyViewDuration] = useState(0);
  const [currentInitialTime, setCurrentInitialTime] = useState<number | null>(
    null
  );

  // This video's watch-for-XP status as the XP bar shows it, for Zero and
  // Ciel, once the user has started it; nothing about other viewers.
  useAgentScreenState(
    `xpVideo:${videoId}`,
    playerActivated || started || playing
      ? {
          videoId,
          title: videoTitle ? String(videoTitle).slice(0, 500) : null,
          playing,
          rewardLevel,
          xpPerMinuteWatched: rewardLevel ? xpRewardAmount : 0,
          coinsPerMinuteWatched: rewardLevel >= 3 ? coinRewardAmount : 0,
          nextRewardProgressPercent: videoProgress,
          xpEarned: numXpEarned,
          coinsEarned: numCoinsEarned,
          reachedDailyLimit,
          reachedMaxWatchDuration
        }
      : null
  );

  // Cinema is desktop-only and incompatible with the floating mini-player.
  // While it can't be hosted the player renders inline, but the remembered
  // tier stays put so returning to the watch tab restores the same layout.
  const canCinema =
    !minimized && !deviceIsMobile && !isLink && playerActivated && !!videoCode;
  const { cinemaLevel, isCinema, setCinemaLevel } = useCinemaMode({
    remember: !!rememberTheaterMode,
    enabled: canCinema
  });
  const onCinemaModeChangeRef = useRef(onCinemaModeChange);
  onCinemaModeChangeRef.current = onCinemaModeChange;

  useEffect(() => {
    onCinemaModeChangeRef.current?.(isCinema);
  }, [isCinema]);

  const requiredDurationForCoin = 60;
  const timerRef = useRef<any>(null);
  const timeWatchedRef = useRef(prevTimeWatched);
  const totalDurationRef = useRef(0);
  const userIdRef = useRef(userId);
  const watchCodeRef = useRef(Math.floor(Math.random() * 10_000));
  const rewardingCoin = useRef(false);
  const rewardingXP = useRef(false);
  const rewardLevelRef = useRef(rewardLevel);
  const hasPlayedRef = useRef(false);
  const reachedMaxWatchDurationRef = useRef(reachedMaxWatchDuration);
  const suppressNextPauseDiscoveryRef = useRef(false);

  useEffect(() => {
    reachedMaxWatchDurationRef.current = reachedMaxWatchDuration;
  }, [reachedMaxWatchDuration]);

  useEffect(() => {
    hasPlayedRef.current = false;
    suppressNextPauseDiscoveryRef.current = false;
  }, [videoId, userId]);

  useEffect(() => {
    init();
    async function init() {
      if (userId) {
        const { currentTime, userViewDuration } = await loadVideoCurrentTime(
          videoId
        );
        if (startFromBeginning) {
          // An explicit replay overrides the initial seek only. The saved
          // position is updated through normal playback, never by opening a link.
          setStartingPosition(0);
          setCurrentInitialTime(0);
        } else if (typeof currentTime === 'number') {
          setStartingPosition(currentTime);
          setCurrentInitialTime(currentTime);
          if (currentTime > 0) {
            setPlayerActivated(true);
          }
        } else {
          setCurrentInitialTime(0);
        }
        if (userViewDuration) {
          setMyViewDuration(userViewDuration);
        }
      } else {
        setCurrentInitialTime(0);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, videoId]);

  useEffect(() => {
    userIdRef.current = userId;
    rewardLevelRef.current = rewardLevel;
    if (
      youtubePlayerRef.current &&
      typeof youtubePlayerRef.current.pauseVideo === 'function'
    ) {
      try {
        suppressNextPauseDiscoveryRef.current = true;
        youtubePlayerRef.current.pauseVideo();
      } catch (error) {
        console.error('Error pausing YouTube player:', error);
      }
    }
  }, [userId, rewardLevel]);

  useEffect(() => {
    return function cleanUp() {
      handleVideoStop();
      onSetMediaStarted({
        contentType: 'video',
        contentId: videoId,
        started: false
      });
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      youtubePlayerRef.current = null;
      playerStateRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, videoCode]);

  useEffect(() => {
    if (isEditing && youtubePlayerRef.current?.pauseVideo) {
      try {
        suppressNextPauseDiscoveryRef.current = true;
        youtubePlayerRef.current.pauseVideo();
      } catch (error) {
        console.error('Error pausing player during edit mode:', error);
      }
    }
  }, [isEditing]);

  useEffect(() => {
    if (youtubePlayerRef.current && videoCode) {
      youtubePlayerRef.current.cueVideoById(videoCode);
    }
  }, [videoCode]);

  const handlePlayerInit = useCallback(
    (player: any) => {
      youtubePlayerRef.current = player;
      playerStateRef.current = {
        getCurrentTime: () => player?.getCurrentTime() || 0,
        getDuration: () => player?.getDuration() || 0,
        getInternalPlayer: () => player
      };
      totalDurationRef.current = player?.getDuration() || 0;

      if (deviceIsMobile && player?.pauseVideo) {
        suppressNextPauseDiscoveryRef.current = true;
        player.pauseVideo();
      }

      if (
        totalDurationRef.current > 180 &&
        myViewDuration > totalDurationRef.current * 1.5
      ) {
        setReachedMaxWatchDuration(true);
      }
    },
    [myViewDuration]
  );

  const handleVideoStop = useCallback(() => {
    setPlaying(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const thisVideoWasMadeByLabel = useMemo(() => {
    return (
      <>
        <Icon icon="check-circle" style={{ marginRight: '0.5rem' }} />
        This video was made by {uploader?.username}
      </>
    );
  }, [uploader?.username]);

  // Watching earns XP, so the user presses play themselves (Zero and Ciel
  // may take them to the video and point at it).
  return (
    <ErrorBoundary
      componentPath="XPVideoPlayer/index"
      style={style}
      data-agent-no-play=""
    >
      {byUser && !isChat && (
        <div
          className={css`
            background: ${byUserIndicatorColor};
            display: flex;
            align-items: center;
            font-weight: 700;
            font-size: 1.5rem;
            color: ${byUserIndicatorTextColor};
            justify-content: center;
            padding: 0.5rem 0.7rem;

            @media (max-width: ${mobileMaxWidth}) {
              padding: 0.3rem 0.5rem;
              font-size: ${isChat ? '1.1rem' : '1.5rem'};
            }
          `}
        >
          <div>
            {uploader?.youtubeUrl ? (
              <a
                className={css`
                  display: inline-flex;
                  align-items: center;
                  gap: 0.5rem;
                  background: ${youtubeLinkBg};
                  color: ${youtubeLinkTextColor};
                  border-radius: 9999px;
                  padding: 0.35rem 0.8rem;
                  font-weight: 700;
                  text-decoration: none;
                  transition: opacity 0.15s ease-in-out;
                  &:hover {
                    opacity: 0.9;
                  }
                `}
                target="_blank"
                rel="noopener noreferrer"
                href={uploader?.youtubeUrl}
              >
                <Icon icon="external-link-alt" />
                <span>{`Visit ${uploader?.username}'s YouTube`}</span>
              </a>
            ) : (
              <span>{thisVideoWasMadeByLabel}</span>
            )}
          </div>
        </div>
      )}
      {userId ? (
        <>
          <div
            className={cx(
              css`
                user-select: none;
                position: relative;
                padding-top: 56.25%;
              `,
              minimized && 'desktop',
              isCinema && cinemaBoxClass
            )}
            style={{
              display: minimized && !started ? 'none' : '',
              width: started && minimized ? '39rem' : '100%',
              paddingTop: started && minimized ? '22rem' : '56.25%',
              position: started && minimized ? 'absolute' : 'relative',
              bottom: started && minimized ? '1rem' : undefined,
              right: started && minimized ? '1rem' : undefined,
              cursor: !isEditing && !started ? 'pointer' : '',
              zIndex: minimized ? 1000 : 0
            }}
          >
            {isLink && (
              <Link aria-label="Watch video" to={`/videos/${videoId}`}>
                <div
                  className={css`
                    position: absolute;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    top: 0;
                    left: 0;
                    z-index: 1;
                    width: 100%;
                    height: 100%;
                    background: url(https://img.youtube.com/vi/${videoCode}/mqdefault.jpg)
                      no-repeat center;
                    background-size: 100% auto;
                  `}
                >
                  <PlayButton size="45px" />
                </div>
              </Link>
            )}
            {!isLink && !deviceIsMobile && !playerActivated && videoCode && (
              <div
                role="button"
                tabIndex={0}
                aria-label="Play video"
                onClick={() => {
                  setPlayerActivated(true);
                  setShouldAutoPlay(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setPlayerActivated(true);
                    setShouldAutoPlay(true);
                  }
                }}
                className={css`
                  position: absolute;
                  display: flex;
                  justify-content: center;
                  align-items: center;
                  top: 0;
                  left: 0;
                  z-index: 1;
                  width: 100%;
                  height: 100%;
                  background: url(https://img.youtube.com/vi/${videoCode}/hqdefault.jpg)
                    no-repeat center;
                  background-size: cover;
                  cursor: pointer;
                `}
              >
                <PlayButton size={PLAYER_PLAY_BUTTON_SIZE} />
              </div>
            )}
            {!isLink &&
              (deviceIsMobile || playerActivated) &&
              currentInitialTime !== null &&
              videoCode && (
                <VideoPlayer
                  ref={(ref: any) => {
                    if (ref) {
                      playerStateRef.current = ref;
                    }
                  }}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    zIndex: 1,
                    display: isEditing ? 'none' : 'block'
                  }}
                  width="100%"
                  height="100%"
                  src={videoCode || ''}
                  fileType="youtube"
                  autoPlay={shouldAutoPlay}
                  playing={playing && !isEditing}
                  initialTime={currentInitialTime}
                  customControls={!deviceIsMobile}
                  showCinema={canCinema}
                  cinemaLevel={cinemaLevel}
                  onSetCinemaLevel={setCinemaLevel}
                  onPlay={() => {
                    hasPlayedRef.current = true;
                    suppressNextPauseDiscoveryRef.current = false;
                    onPlay?.();
                    reportWelcomeMedia('playing');
                    handleVideoPlay({ userId: userIdRef.current });
                  }}
                  onPause={() => {
                    reportWelcomeMedia('paused');
                    handleVideoStop();
                    const wasProgrammaticPause =
                      suppressNextPauseDiscoveryRef.current;
                    suppressNextPauseDiscoveryRef.current = false;
                    onPause?.({
                      currentTime: playerStateRef.current?.getCurrentTime?.() || 0,
                      duration:
                        playerStateRef.current?.getDuration?.() ||
                        totalDurationRef.current ||
                        0,
                      reachedMaxWatchDuration:
                        reachedMaxWatchDurationRef.current,
                      hasPlayed:
                        hasPlayedRef.current && !wasProgrammaticPause,
                      isStillPaused: () => {
                        const player = youtubePlayerRef.current;
                        if (typeof player?.getPlayerState === 'function') {
                          return player.getPlayerState() === 2;
                        }
                        return true;
                      }
                    });
                  }}
                  onPlayerReady={handlePlayerInit}
                  onEnded={() => {
                    reportWelcomeMedia('ended');
                    handleVideoStop();
                    onVideoEnd?.();
                    if (userIdRef.current) {
                      finishWatchingVideo(videoId);
                    }
                  }}
                />
              )}
          </div>
          {(!!rewardLevel || (startingPosition > 0 && !started)) && (
            <XPBar
              isChat={isChat}
              reachedMaxWatchDuration={reachedMaxWatchDuration}
              reachedDailyLimit={reachedDailyLimit}
              rewardLevel={rewardLevel}
              started={started}
              startingPosition={startingPosition}
              userId={userId}
              videoId={videoId}
            />
          )}
        </>
      ) : (
        <div
          className={css`
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 30rem;
            padding: 2rem;
            @media (max-width: ${mobileMaxWidth}) {
              height: 20rem;
              padding: 1rem;
            }
          `}
        >
          <Icon
            icon="lock"
            size="3x"
            style={{
              color: Color.blue(),
              marginBottom: '1rem'
            }}
          />
          <h2
            className={css`
              font-size: 2rem;
              font-weight: bold;
              text-align: center;
              margin-bottom: 0.5rem;
              color: ${Color.darkerGray()};
              @media (max-width: ${mobileMaxWidth}) {
                font-size: 1.5rem;
              }
            `}
          >
            Video Available for Members
          </h2>
          <p
            className={css`
              font-size: 1.3rem;
              text-align: center;
              color: ${Color.gray()};
              margin-bottom: 1rem;
              @media (max-width: ${mobileMaxWidth}) {
                font-size: 1.1rem;
              }
            `}
          >
            Please sign in to view this content and earn XP
          </p>
          <Button
            onClick={onOpenSigninModal}
            style={{ marginTop: '1rem' }}
            color={loginColor}
            variant="soft"
            tone="raised"
            shape="pill"
            size="md"
            uppercase={false}
          >
            Log In
          </Button>
        </div>
      )}
    </ErrorBoundary>
  );

  async function handleVideoPlay({ userId }: { userId: number }) {
    if (playing) return;

    trackEvent('video_play', {
      video_id: videoId
    });

    onSetMediaStarted({
      contentType: 'video',
      contentId: videoId,
      started: true
    });

    await updateCurrentlyWatching({
      watchCode: watchCodeRef.current
    });

    setPlaying(true);
    const time = youtubePlayerRef.current?.getCurrentTime() || 0;
    if (Math.floor(time) === 0 && userId) {
      addVideoView({ videoId, userId });
    }

    if (timerRef.current) clearInterval(timerRef.current);
    if (userId) {
      timerRef.current = setInterval(
        () => handleIncreaseMeter({ userId }),
        intervalLength
      );
    }
  }

  async function handleIncreaseMeter({ userId }: { userId: number }) {
    const timeAt = youtubePlayerRef.current?.getCurrentTime() || 0;
    const totalDuration = youtubePlayerRef.current?.getDuration() || 0;
    if (!totalDuration) return;

    void updateTotalViewDuration({
      videoId,
      currentTime: timeAt,
      totalTime: totalDuration,
      watchCode: watchCodeRef.current
    }).then((result: { currentlyWatchingAnotherVideo?: boolean }) => {
      if (
        result?.currentlyWatchingAnotherVideo &&
        youtubePlayerRef.current?.pauseVideo
      ) {
        try {
          suppressNextPauseDiscoveryRef.current = true;
          youtubePlayerRef.current.pauseVideo();
        } catch (error) {
          console.error('Error pausing YouTube player in timer:', error);
        }
      }
    });

    if (
      youtubePlayerRef.current?.isMuted() ||
      youtubePlayerRef.current?.getVolume() === 0
    ) {
      return;
    }

    if (timeWatchedRef.current >= requiredDurationForCoin && userId) {
      onSetTimeWatched({ videoId, timeWatched: 0 });
      timeWatchedRef.current = 0;
      onSetVideoProgress({
        videoId,
        progress: 0
      });

      let rewarded = false;
      let xpEarnedThisInterval = 0;
      let skipCoinReward = rewardingXP.current;
      if (!rewardingXP.current) {
        rewardingXP.current = true;
        try {
          const { xp, rank, maxReached, alreadyDone } = await updateUserXP({
            action: 'watch',
            target: 'video',
            amount: xpRewardAmountRef.current,
            targetId: videoId,
            totalDuration: totalDurationRef.current,
            type: 'increase'
          });
          if (maxReached) {
            setReachedDailyLimit(true);
            skipCoinReward = true;
          } else if (alreadyDone) {
            setReachedMaxWatchDuration(true);
            skipCoinReward = true;
          } else {
            const currentXP = twinkleXPRef.current || 0;
            const xpDelta = Math.max(0, xp - currentXP);
            if (xp >= currentXP) {
              onSetUserState({
                userId,
                newState: { twinkleXP: xp, rank }
              });
              twinkleXPRef.current = xp;
            }
            xpEarnedThisInterval = xpDelta;
            rewarded = xpEarnedThisInterval > 0;
          }
        } catch (error: any) {
          console.error(error.response || error);
          skipCoinReward = true;
        }
        rewardingXP.current = false;
      }
      if (rewarded && xpEarnedThisInterval > 0) {
        onIncreaseNumXpEarned({
          videoId,
          amount: xpEarnedThisInterval
        });
      }

      let coinsAwarded = false;
      if (
        !skipCoinReward &&
        rewardLevelRef.current > 2 &&
        !rewardingCoin.current
      ) {
        rewardingCoin.current = true;
        try {
          const { alreadyDone, coins } = await updateUserCoins({
            action: 'watch',
            target: 'video',
            amount: coinRewardAmountRef.current,
            targetId: videoId,
            totalDuration: totalDurationRef.current,
            type: 'increase'
          });
          if (alreadyDone) {
            setReachedMaxWatchDuration(true);
          } else {
            onSetUserState({ userId, newState: { twinkleCoins: coins } });
            coinsAwarded = true;
          }
        } catch (error: any) {
          console.error(error.response || error);
        }
        rewardingCoin.current = false;
      }
      if (coinsAwarded) {
        onIncreaseNumCoinsEarned({
          videoId,
          amount: coinRewardAmountRef.current
        });
      }
      return;
    }

    onSetTimeWatched({
      videoId,
      timeWatched: timeWatchedRef.current + intervalLength / 1000
    });
    timeWatchedRef.current = timeWatchedRef.current + intervalLength / 1000;
    onSetVideoProgress({
      videoId,
      progress: Math.floor(
        (Math.min(timeWatchedRef.current, requiredDurationForCoin) * 100) /
          requiredDurationForCoin
      )
    });

  }
}

export default memo(XPVideoPlayer);
