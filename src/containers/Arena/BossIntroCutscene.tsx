import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css, cx, keyframes } from '@emotion/css';
import Icon from '~/components/Icon';
import AssistantFace from '~/components/AssistantFace';
import RewardChips from '~/components/RewardChips';
import { useChatContext } from '~/contexts';
import { mobileMaxWidth } from '~/constants/css';
import ArenaButton from './ArenaButton';
import SoloCatalystDropStrip from './SoloCatalystDropStrip';
import { BOSSES, bossCardURL } from './bosses';
import {
  bossExpressionURL,
  bossSpriteBackdrop,
  getBossIntroScript,
  hasPilotExpressions
} from './bossIntroScripts';
import {
  playBossSplashSting,
  playDialogueBeatBlip
} from './bossIntroAudio';
import {
  advanceCutscene,
  createInitialCutsceneState,
  isBossIntroMuted,
  markBossIntroSeen,
  setBossIntroMuted,
  stepBackCutscene
} from './soloCatalystDrops';
import { ARENA } from './theme';
import type {
  ArenaCompanion,
  ArenaDifficulty,
  ArenaExamSummary,
  ArenaRewardOffer,
  ArenaSoloCatalystDropOdds
} from './types';

const SPLASH_DURATION_MS = 1150;

const DIFFICULTY_LABEL: Record<ArenaDifficulty, string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard'
};

const LENGTH_LABEL: Record<'short' | 'medium' | 'full', string> = {
  short: 'Short',
  medium: 'Medium',
  full: 'Full Exam'
};

export default function BossIntroCutscene({
  exam,
  length,
  difficulty,
  preview,
  existing,
  preparing,
  starting,
  previewError,
  startLimited = false,
  notice = '',
  companion,
  onChangeCompanion,
  onRetryPreview,
  onBeginExam,
  onOpenCover,
  onCancel
}: {
  exam: ArenaExamSummary;
  length: 'short' | 'medium' | 'full';
  difficulty: ArenaDifficulty;
  preview: (ArenaRewardOffer & {
    token: string;
    soloCatalystDrops?: ArenaSoloCatalystDropOdds;
  }) | null;
  existing: { battleId: number; status: string } | null;
  preparing: boolean;
  starting: boolean;
  previewError: string;
  startLimited?: boolean;
  notice?: string;
  companion: ArenaCompanion;
  onChangeCompanion: (next: ArenaCompanion) => void;
  onRetryPreview?: () => void;
  onBeginExam: () => void;
  onOpenCover: () => void;
  onCancel: () => void;
}) {
  const zeroChannel = useChatContext((v) => v.state.zeroChannelId);
  const cielChannel = useChatContext((v) => v.state.cielChannelId);

  const boss = BOSSES[exam.key];
  const bossColor = boss?.color || ARENA.sky;
  const bossName = boss?.nameEn || exam.nameEn || exam.name;
  const bossNameKo = boss?.name || exam.name;
  const isPilot = hasPilotExpressions(exam.key);
  const script = useMemo(
    () => getBossIntroScript(exam.key, exam.nameEn),
    [exam.key, exam.nameEn]
  );

  const [cutscene, setCutscene] = useState(() =>
    createInitialCutsceneState(script.beats.length, false)
  );
  const [muted, setMuted] = useState(() => isBossIntroMuted());
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const [imgFallback, setImgFallback] = useState(false);
  const splashPlayedRef = useRef(false);
  const cancelPendingAudioRef = useRef<(() => void) | null>(null);

  const currentBeat = script.beats[cutscene.beatIndex] || script.beats[0];

  // Reset image fallback when boss or expression changes.
  useEffect(() => {
    setImgFallback(false);
  }, [exam.key, currentBeat.expression]);

  // Mark seen as soon as the cutscene opens so repeat runs stay zero-friction.
  useEffect(() => {
    markBossIntroSeen(exam.key);
  }, [exam.key]);

  // Cancel any pending async Web Audio resume on unmount.
  useEffect(() => {
    return () => {
      cancelPendingAudioRef.current?.();
      cancelPendingAudioRef.current = null;
    };
  }, []);

  // Preload all 4 pilot expressions so beat transitions cross-fade with zero flicker.
  useEffect(() => {
    if (!isPilot) return;
    (['confident', 'warning', 'intense', 'respect'] as const).forEach((expr) => {
      const img = new Image();
      img.src = bossExpressionURL(exam.key, expr);
    });
  }, [exam.key, isPilot]);

  // Act 1 auto-transition timer + retro synth sting.
  // Keep `muted` out of dependencies (read via mutedRef) so toggling Mute never resets the splash timer.
  useEffect(() => {
    if (cutscene.phase !== 'splash') return;
    if (!splashPlayedRef.current) {
      splashPlayedRef.current = true;
      cancelPendingAudioRef.current?.();
      cancelPendingAudioRef.current = playBossSplashSting(() => mutedRef.current);
    }
    const timer = window.setTimeout(() => {
      setCutscene((prev) =>
        prev.phase === 'splash' ? advanceCutscene(prev) : prev
      );
    }, SPLASH_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [cutscene.phase]);

  // Play crisp beat blip when advancing dialogue beats.
  useEffect(() => {
    if (cutscene.phase !== 'dialogue') return;
    const pitch =
      currentBeat.expression === 'warning'
        ? 'warning'
        : currentBeat.expression === 'intense'
          ? 'intense'
          : currentBeat.expression === 'respect'
            ? 'respect'
            : 'normal';
    cancelPendingAudioRef.current?.();
    const cancel = playDialogueBeatBlip(() => mutedRef.current, pitch);
    cancelPendingAudioRef.current = cancel;
    return () => cancel();
  }, [cutscene.phase, cutscene.beatIndex, currentBeat.expression]);

  // Keyboard shortcuts: Space/Enter/ArrowRight advance, ArrowLeft back, Esc close.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
        return;
      }
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (cutscene.phase === 'splash') {
        if (tag === 'BUTTON' || tag === 'INPUT') return;
        if (
          event.key === ' ' ||
          event.key === 'Enter' ||
          event.key === 'ArrowRight'
        ) {
          event.preventDefault();
          setCutscene((prev) => advanceCutscene(prev));
        }
        return;
      }
      if (cutscene.phase === 'dialogue') {
        if (tag === 'BUTTON' || tag === 'INPUT') {
          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            setCutscene((prev) => stepBackCutscene(prev));
          }
          return;
        }
        if (
          event.key === 'ArrowRight' ||
          event.key === ' ' ||
          (event.key === 'Enter' &&
            cutscene.beatIndex < cutscene.beatCount - 1)
        ) {
          event.preventDefault();
          setCutscene((prev) => advanceCutscene(prev));
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          setCutscene((prev) => stepBackCutscene(prev));
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cutscene.phase, cutscene.beatIndex, cutscene.beatCount, onCancel]);

  const isLastBeat = cutscene.beatIndex >= cutscene.beatCount - 1;
  const soloOnly = !!preview?.mastery?.solo;
  const effectiveCompanion: ArenaCompanion = soloOnly ? 'solo' : companion;
  const portraitSrc = imgFallback
    ? bossCardURL(exam.key)
    : bossExpressionURL(exam.key, currentBeat.expression);
  const splashSrc = imgFallback
    ? bossCardURL(exam.key)
    : bossExpressionURL(exam.key, 'intense');

  const spec = exam.lengths.find((l) => l.length === length);

  function toggleMute() {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      if (next) {
        cancelPendingAudioRef.current?.();
        cancelPendingAudioRef.current = null;
      }
      setBossIntroMuted(next);
      return next;
    });
  }

  return (
    <div
      className={backdropCls}
      role="dialog"
      aria-modal="true"
      aria-label={`Boss introduction: ${bossName}`}
    >
      <section className={stageCardCls}>
        {/* Top chrome bar */}
        <div className={topBarCls}>
          <span className={stageMetaCls}>
            <span
              className={bossSwatchCls}
              style={{ background: bossColor }}
              aria-hidden="true"
            />
            <strong>BOSS {exam.code}</strong>
            <span>·</span>
            <span>{exam.nameEn || exam.name}</span>
            <span className={hideTinyCls}>
              · {LENGTH_LABEL[length]} · {DIFFICULTY_LABEL[difficulty]}
            </span>
          </span>
          <div className={topControlsCls}>
            <button
              type="button"
              className={topBtnCls}
              onClick={toggleMute}
              aria-label={muted ? 'Unmute intro sound' : 'Mute intro sound'}
              title={muted ? 'Sound off' : 'Sound on'}
            >
              <Icon icon={muted ? 'volume-mute' : 'volume-high'} />
            </button>
            <button
              type="button"
              className={topBtnCls}
              onClick={onOpenCover}
            >
              Skip →
            </button>
            <button
              type="button"
              className={topBtnCls}
              onClick={onCancel}
              aria-label="Close boss introduction"
            >
              <Icon icon="times" />
            </button>
          </div>
        </div>

        {/* ACT 1: MEGA MAN BOSS SPLASH */}
        {cutscene.phase === 'splash' ? (
          <div
            className={splashStageCls}
            style={{ background: bossColor }}
            onClick={() => setCutscene((prev) => advanceCutscene(prev))}
            role="button"
            tabIndex={0}
            aria-label="Tap to skip boss splash"
          >
            {/* Solid crisp comic diagonal speed lines (zero CSS gradients) */}
            <svg
              className={speedLinesSvgCls}
              viewBox="0 0 800 420"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polygon points="0,35 800,0 800,26 0,68" fill="#1d1b18" opacity="0.16" />
              <polygon points="0,120 800,72 800,104 0,158" fill="#ffffff" opacity="0.22" />
              <polygon points="0,235 800,185 800,210 0,264" fill="#1d1b18" opacity="0.14" />
              <polygon points="0,320 800,278 800,312 0,362" fill="#ffffff" opacity="0.2" />
              <polygon points="0,390 800,356 800,382 0,418" fill="#1d1b18" opacity="0.18" />
            </svg>

            <div className={splashInnerCls}>
              <div className={splashPortraitWrapCls}>
                <img
                  src={splashSrc}
                  alt={bossName}
                  className={cx(
                    splashPortraitCls,
                    (!isPilot || imgFallback) && fallbackCardCropCls
                  )}
                  onError={() => setImgFallback(true)}
                />
              </div>
              <div className={splashNameplateCls}>
                <span className={splashKickerCls}>
                  {script.splashRole} · BOSS {exam.code}
                </span>
                <h2 className={splashTitleCls}>
                  {bossName}
                  {bossNameKo && bossNameKo !== bossName && (
                    <span className={splashKoCls}>{bossNameKo}</span>
                  )}
                </h2>
                <p className={splashExamCls}>
                  {exam.nameEn || exam.name} — {script.tagline}
                </p>
              </div>
            </div>
            <span className={splashTapHintCls}>Tap anywhere to continue</span>
          </div>
        ) : (
          /* ACT 2: ACE ATTORNEY / RPG DIALOGUE BEATS */
          <div className={dialogueLayoutCls}>
            {/* Left: Boss Portrait Frame with live expression swap + pose motion */}
            <div className={portraitColCls}>
              <div
                className={portraitFrameCls}
                style={{ background: bossSpriteBackdrop(exam.key, bossColor) }}
              >
                <img
                  key={`${exam.key}-${currentBeat.expression}`}
                  src={portraitSrc}
                  alt={`${bossName} (${currentBeat.expression})`}
                  className={cx(
                    portraitImgCls,
                    (!isPilot || imgFallback) && fallbackCardCropCls,
                    currentBeat.expression === 'warning' && poseLungeCls,
                    currentBeat.expression === 'intense' && poseShakeCls,
                    currentBeat.expression === 'respect' && poseNodCls,
                    currentBeat.expression === 'confident' && poseEnterCls
                  )}
                  onError={() => setImgFallback(true)}
                />
              </div>
              <div className={portraitNameplateCls}>
                <strong>{bossName}</strong>
                {bossNameKo !== bossName && (
                  <span className={portraitNameKoCls}>{bossNameKo}</span>
                )}
              </div>
              <div className={pipsRowCls} aria-label="Cutscene progress">
                {script.beats.map((beat, index) => (
                  <button
                    key={beat.id}
                    type="button"
                    aria-label={`Dialogue beat ${index + 1} of ${script.beats.length}`}
                    aria-current={index === cutscene.beatIndex ? 'step' : undefined}
                    className={cx(
                      pipBtnCls,
                      index === cutscene.beatIndex && pipActiveCls,
                      index < cutscene.beatIndex && pipDoneCls
                    )}
                    style={
                      index === cutscene.beatIndex
                        ? ({
                            '--pip-bg': bossColor
                          } as React.CSSProperties)
                        : undefined
                    }
                    onClick={() =>
                      setCutscene((prev) => ({
                        ...prev,
                        phase: 'dialogue',
                        beatIndex: index
                      }))
                    }
                  />
                ))}
              </div>
            </div>

            {/* Right: Dialogue Box + Beat-Specific Stakes / Controls */}
            <div className={dialogueColCls}>
              <div className={speechBoxCls}>
                <div className={kickerRowCls}>
                  <span
                    className={beatKickerCls}
                    style={{
                      background:
                        currentBeat.expression === 'warning'
                          ? '#d9483b'
                          : currentBeat.expression === 'intense'
                            ? '#1d1b18'
                            : currentBeat.expression === 'respect'
                              ? '#1f7a4d'
                              : bossColor,
                      color: '#ffffff'
                    }}
                  >
                    {currentBeat.kicker}
                  </span>
                  <span className={stepCounterCls}>
                    {cutscene.beatIndex + 1} / {cutscene.beatCount}
                  </span>
                </div>

                <p
                  key={currentBeat.id}
                  className={dialogueLineCls}
                  onClick={() => {
                    if (!isLastBeat) {
                      setCutscene((prev) => advanceCutscene(prev));
                    }
                  }}
                >
                  “{currentBeat.line}”
                </p>

                {/* Beat 3 ("The Stakes"): Public Solo Catalyst Drop Strip + Solo/Assisted switch */}
                {currentBeat.id === 'stakes' && (
                  <div className={stakesBlockCls}>
                    {existing ? (
                      <p className={readyNoticeCls}>
                        {existing.status === 'finished'
                          ? 'You already completed this paper — open your result and review on the next step.'
                          : 'You already have an open sitting of this paper — resume it on the next step.'}
                      </p>
                    ) : previewError ? (
                      <p className={readyErrorCls} role="alert">
                        {previewError}{' '}
                        {!startLimited && onRetryPreview && (
                          <button
                            type="button"
                            className={inlineRetryBtnCls}
                            onClick={onRetryPreview}
                          >
                            Try again
                          </button>
                        )}
                      </p>
                    ) : (
                      <>
                        <SoloCatalystDropStrip
                          odds={preview?.soloCatalystDrops}
                          assisted={effectiveCompanion !== 'solo'}
                          loading={preparing}
                          tone="dark"
                        />
                        {!soloOnly ? (
                          <div
                            className={companionRowCls}
                            role="radiogroup"
                            aria-label="Choose Solo or Companion"
                          >
                            {(['solo', 'Zero', 'Ciel'] as const).map((choice) => {
                              const selected = effectiveCompanion === choice;
                              const disabled =
                                starting ||
                                (choice === 'Zero' && !zeroChannel) ||
                                (choice === 'Ciel' && !cielChannel);
                              return (
                                <button
                                  key={choice}
                                  type="button"
                                  role="radio"
                                  aria-checked={selected}
                                  disabled={disabled}
                                  className={cx(
                                    companionChipCls,
                                    selected && companionChipOnCls
                                  )}
                                  onClick={() => onChangeCompanion(choice)}
                                >
                                  {choice !== 'solo' ? (
                                    <AssistantFace
                                      assistant={choice}
                                      size="1.9rem"
                                    />
                                  ) : (
                                    <Icon icon="bolt" />
                                  )}
                                  <span>
                                    {choice === 'solo'
                                      ? 'Solo (Catalysts)'
                                      : `With ${choice}`}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <p className={soloLockNoteCls}>
                            <Icon icon="lock" /> Solo mastery sitting — companions
                            join for review after you submit.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Beat 4 ("Ready"): Compact exam summary + Reward preview + Start CTA */}
                {currentBeat.id === 'ready' && (
                  <div className={readySummaryCls}>
                    <div className={readyMetaRowCls}>
                      <span>
                        <Icon icon="clock" />{' '}
                        {spec
                          ? `${spec.items} questions · ${spec.minutes} min`
                          : `${LENGTH_LABEL[length]} · ${DIFFICULTY_LABEL[difficulty]}`}
                      </span>
                      {!existing && (
                        <>
                          <span>·</span>
                          <span>
                            {effectiveCompanion === 'solo'
                              ? 'Solo run'
                              : `With ${effectiveCompanion}`}
                          </span>
                        </>
                      )}
                    </div>
                    {preview && (preview.xp > 0 || preview.coins > 0) && (
                      <div className={readyRewardsRowCls}>
                        <span className={readyRewardLabelCls}>Up to</span>
                        <RewardChips xp={preview.xp} coins={preview.coins} />
                        {preview.winAt != null && (
                          <span className={readyWinTagCls}>
                            Win: {preview.winAt}+
                          </span>
                        )}
                      </div>
                    )}
                    {notice && (
                      <>
                        <p className={readyStatusCls} role="status">
                          {notice}
                        </p>
                        {preview && (
                          <SoloCatalystDropStrip
                            odds={preview.soloCatalystDrops}
                            assisted={effectiveCompanion !== 'solo'}
                            loading={preparing}
                            tone="light"
                          />
                        )}
                      </>
                    )}
                    {existing && (
                      <p className={readyNoticeCls}>
                        {existing.status === 'finished'
                          ? 'You already completed this paper — open your result and review.'
                          : 'You already have an open sitting of this paper — ready to resume.'}
                      </p>
                    )}
                    {previewError && (
                      <p className={readyErrorCls} role="alert">
                        {previewError}{' '}
                        {!startLimited && onRetryPreview && (
                          <button
                            type="button"
                            className={inlineRetryBtnCls}
                            onClick={onRetryPreview}
                          >
                            Try again
                          </button>
                        )}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Action Footer */}
              <div className={footerRowCls}>
                <div className={footerLeftCls}>
                  {cutscene.beatIndex > 0 ? (
                    <button
                      type="button"
                      className={secondaryBtnCls}
                      onClick={() =>
                        setCutscene((prev) => stepBackCutscene(prev))
                      }
                    >
                      ← Back
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={secondaryBtnCls}
                      onClick={onCancel}
                    >
                      Not now
                    </button>
                  )}
                  <button
                    type="button"
                    className={coverLinkBtnCls}
                    onClick={onOpenCover}
                  >
                    Exam Cover &amp; Rules
                  </button>
                </div>

                <div className={footerRightCls}>
                  {!isLastBeat ? (
                    <ArenaButton
                      tone="ink"
                      size="md"
                      onClick={() =>
                        setCutscene((prev) => advanceCutscene(prev))
                      }
                    >
                      Next →
                    </ArenaButton>
                  ) : (
                    <ArenaButton
                      tone="red"
                      size="lg"
                      loading={starting || preparing}
                      disabled={starting || (!preview && !existing)}
                      onClick={onBeginExam}
                    >
                      {existing
                        ? existing.status === 'finished'
                          ? 'See My Result'
                          : 'Resume Exam'
                        : 'Begin the Exam!'}
                    </ArenaButton>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

const slamIn = keyframes`
  0% { opacity: 0; transform: scale(1.22) translateX(-28px); }
  70% { opacity: 1; transform: scale(0.97) translateX(4px); }
  100% { opacity: 1; transform: scale(1) translateX(0); }
`;

const plateSlide = keyframes`
  0% { opacity: 0; transform: translateX(30px); }
  100% { opacity: 1; transform: translateX(0); }
`;

const poseEnter = keyframes`
  0% { opacity: 0.4; transform: scale(0.96); }
  100% { opacity: 1; transform: scale(1); }
`;

const poseLunge = keyframes`
  0% { opacity: 0.5; transform: translateX(-10px) scale(0.97); }
  65% { opacity: 1; transform: translateX(6px) scale(1.03); }
  100% { opacity: 1; transform: translateX(0) scale(1); }
`;

const poseShake = keyframes`
  0% { opacity: 0.55; transform: translate(0, 0) scale(1.04); }
  25% { opacity: 1; transform: translate(-4px, 2px) scale(1.03); }
  50% { transform: translate(4px, -2px) scale(1.02); }
  75% { transform: translate(-2px, 1px) scale(1.01); }
  100% { transform: translate(0, 0) scale(1); }
`;

const poseNod = keyframes`
  0% { opacity: 0.55; transform: translateY(6px) scale(0.98); }
  60% { opacity: 1; transform: translateY(-4px) scale(1.01); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
`;

const lineReveal = keyframes`
  0% { opacity: 0; transform: translateY(4px); }
  100% { opacity: 1; transform: translateY(0); }
`;

const backdropCls = css`
  position: fixed;
  inset: 0;
  z-index: 1010;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.4rem;
  background: rgba(18, 16, 24, 0.78);
  overflow-y: auto;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.9rem 0.9rem calc(var(--mobile-nav-total-height, 64px) + 1rem);
    align-items: flex-start;
  }
`;

const stageCardCls = css`
  width: 100%;
  max-width: 76rem;
  box-sizing: border-box;
  border: 3px solid ${ARENA.ink};
  border-radius: 14px;
  background: #fdfbf6;
  color: ${ARENA.ink};
  box-shadow: 8px 8px 0 ${ARENA.ink};
  overflow: hidden;
  font-family: sans-serif;
`;

const topBarCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  padding: 0.85rem 1.2rem;
  background: #1d1b18;
  color: #f8f5ec;
  border-bottom: 3px solid ${ARENA.ink};
`;

const stageMetaCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.22rem;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const bossSwatchCls = css`
  width: 12px;
  height: 12px;
  border-radius: 3px;
  border: 1.5px solid #ffffff;
  flex-shrink: 0;
`;

const hideTinyCls = css`
  opacity: 0.8;
  @media (max-width: 560px) {
    display: none;
  }
`;

const topControlsCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  flex-shrink: 0;
`;

const topBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 34px;
  padding: 0.3rem 0.7rem;
  border-radius: 7px;
  border: 1.5px solid #4d483f;
  background: #2c2924;
  color: #f8f5ec;
  font-size: 1.15rem;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    background: #3d3932;
  }
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 40px;
    min-width: 40px;
  }
`;

const splashStageCls = css`
  position: relative;
  min-height: 34rem;
  padding: 2.6rem 2.2rem 3.8rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  overflow: hidden;
  user-select: none;
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 30rem;
    padding: 2rem 1.4rem 4.4rem;
  }
`;

const speedLinesSvgCls = css`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
`;

const splashInnerCls = css`
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2.2rem;
  max-width: 66rem;
  width: 100%;
  @media (max-width: 640px) {
    flex-direction: column;
    gap: 1.4rem;
    text-align: center;
  }
`;

const splashPortraitWrapCls = css`
  width: 21rem;
  height: 21rem;
  border-radius: 14px;
  border: 4px solid ${ARENA.ink};
  background: #ffffff;
  box-shadow: 7px 7px 0 ${ARENA.ink};
  overflow: hidden;
  flex-shrink: 0;
  animation: ${slamIn} 340ms cubic-bezier(0.2, 0.9, 0.25, 1.05) both;
  @media (max-width: ${mobileMaxWidth}) {
    width: 16.5rem;
    height: 16.5rem;
  }
`;

const splashPortraitCls = css`
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
`;

const fallbackCardCropCls = css`
  object-position: center 22%;
`;

const splashNameplateCls = css`
  background: #1d1b18;
  color: #ffffff;
  border: 3px solid #ffffff;
  border-radius: 12px;
  padding: 1.4rem 1.8rem;
  box-shadow: 7px 7px 0 rgba(0, 0, 0, 0.32);
  animation: ${plateSlide} 320ms ease-out 80ms both;
  min-width: 0;
`;

const splashKickerCls = css`
  display: inline-block;
  font-size: 1.15rem;
  font-weight: 900;
  letter-spacing: 0.12em;
  color: #ffd34d;
  margin-bottom: 0.35rem;
`;

const splashTitleCls = css`
  margin: 0;
  font-size: 2.9rem;
  font-weight: 900;
  line-height: 1.12;
  letter-spacing: -0.01em;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.65rem;
  @media (max-width: 640px) {
    font-size: 2.3rem;
    justify-content: center;
  }
`;

const splashKoCls = css`
  font-size: 1.65rem;
  font-weight: 700;
  color: #d9d4c7;
`;

const splashExamCls = css`
  margin: 0.65rem 0 0;
  font-size: 1.38rem;
  color: #f0ece1;
  line-height: 1.35;
`;

const splashTapHintCls = css`
  position: absolute;
  bottom: 1rem;
  right: 1.4rem;
  z-index: 2;
  font-size: 1.12rem;
  font-weight: 800;
  color: #ffffff;
  background: rgba(29, 27, 24, 0.72);
  padding: 0.3rem 0.75rem;
  border-radius: 999px;
`;

const dialogueLayoutCls = css`
  display: grid;
  grid-template-columns: 24rem minmax(0, 1fr);
  gap: 1.8rem;
  padding: 1.8rem;
  background: #f5efe2;
  align-items: start;
  @media (max-width: 760px) {
    grid-template-columns: 1fr;
    gap: 1.2rem;
    padding: 1.2rem;
  }
`;

const portraitColCls = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.85rem;
`;

const portraitFrameCls = css`
  position: relative;
  width: 24rem;
  height: 24rem;
  border-radius: 14px;
  border: 3.5px solid ${ARENA.ink};
  box-shadow: 6px 6px 0 ${ARENA.ink};
  overflow: hidden;
  @media (max-width: 760px) {
    width: 17.5rem;
    height: 17.5rem;
  }
  @media (max-width: 420px) {
    width: 15.5rem;
    height: 15.5rem;
  }
`;

const portraitImgCls = css`
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
`;

const poseEnterCls = css`
  animation: ${poseEnter} 220ms ease-out both;
`;
const poseLungeCls = css`
  animation: ${poseLunge} 260ms cubic-bezier(0.2, 0.9, 0.2, 1.1) both;
`;
const poseShakeCls = css`
  animation: ${poseShake} 280ms ease-out both;
`;
const poseNodCls = css`
  animation: ${poseNod} 260ms ease-out both;
`;

const portraitNameplateCls = css`
  display: inline-flex;
  align-items: baseline;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.45rem;
  max-width: 100%;
  background: #1d1b18;
  color: #ffffff;
  border: 2px solid ${ARENA.ink};
  border-radius: 8px;
  padding: 0.3rem 0.75rem;
  font-size: 1.2rem;
  line-height: 1.25;
  text-align: center;
`;

const portraitNameKoCls = css`
  font-size: 1.12rem;
  font-weight: 700;
  color: #d9d4c7;
`;

const pipsRowCls = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
`;

const pipBtnCls = css`
  width: 2.2rem;
  height: 2.4rem;
  padding: 0.8rem 0;
  box-sizing: border-box;
  border: none;
  background: transparent;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
  &::after {
    content: '';
    display: block;
    width: 100%;
    height: 0.8rem;
    border-radius: 999px;
    border: 2px solid ${ARENA.ink};
    background: var(--pip-bg, #ffffff);
  }
  transition: transform 120ms ease;
  &:hover {
    transform: scale(1.08);
  }
`;

const pipActiveCls = css`
  width: 3.4rem;
`;

const pipDoneCls = css`
  &::after {
    background: #1d1b18;
  }
`;

const dialogueColCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  min-width: 0;
`;

const speechBoxCls = css`
  background: #ffffff;
  border: 3px solid ${ARENA.ink};
  border-radius: 12px;
  padding: 1.35rem 1.45rem;
  box-shadow: 5px 5px 0 ${ARENA.ink};
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-height: 17.5rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.05rem 1.1rem;
    min-height: 12.5rem;
    gap: 0.8rem;
  }
`;

const kickerRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
`;

const beatKickerCls = css`
  display: inline-block;
  font-size: 1.08rem;
  font-weight: 900;
  letter-spacing: 0.08em;
  padding: 0.22rem 0.7rem;
  border-radius: 6px;
  border: 2px solid ${ARENA.ink};
`;

const stepCounterCls = css`
  font-size: 1.15rem;
  font-weight: 800;
  color: ${ARENA.inkSoft};
  font-variant-numeric: tabular-nums;
`;

const dialogueLineCls = css`
  margin: 0;
  font-size: 1.62rem;
  line-height: 1.5;
  font-weight: 700;
  color: ${ARENA.ink};
  animation: ${lineReveal} 180ms ease-out both;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.4rem;
    line-height: 1.45;
  }
`;

const stakesBlockCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const companionRowCls = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`;

const companionChipCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.42rem 0.7rem;
  border-radius: 8px;
  border: 2px solid ${ARENA.line};
  background: #f8f6f1;
  color: ${ARENA.ink};
  font-size: 1.14rem;
  font-weight: 700;
  cursor: pointer;
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 3.8rem;
    padding: 0.38rem 0.58rem;
    font-size: 1.08rem;
  }
`;

const companionChipOnCls = css`
  border-color: ${ARENA.ink};
  background: #ffe37a;
  box-shadow: 2px 2px 0 ${ARENA.ink};
`;

const soloLockNoteCls = css`
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: #5b5347;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
`;

const readySummaryCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.85rem 1rem;
  border-radius: 9px;
  background: #f8f6f1;
  border: 2px solid ${ARENA.line};
`;

const readyMetaRowCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.2rem;
  font-weight: 700;
  color: #4f483d;
`;

const readyRewardsRowCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
`;

const readyRewardLabelCls = css`
  font-size: 1.15rem;
  font-weight: 800;
  color: #4f483d;
`;

const readyWinTagCls = css`
  font-size: 1.12rem;
  font-weight: 800;
  color: #1f7a4d;
  background: #e5f5ec;
  border: 1.5px solid #1f7a4d;
  padding: 0.14rem 0.55rem;
  border-radius: 999px;
`;

const readyNoticeCls = css`
  margin: 0;
  font-size: 1.18rem;
  font-weight: 700;
  color: #2c5b8c;
`;

const readyStatusCls = css`
  margin: 0;
  font-size: 1.18rem;
  font-weight: 700;
  color: #7c4d00;
  background: #fff6d6;
  border: 1.5px solid #c98a00;
  border-radius: 7px;
  padding: 0.45rem 0.7rem;
`;

const readyErrorCls = css`
  margin: 0;
  font-size: 1.18rem;
  font-weight: 700;
  color: #c9342b;
`;

const inlineRetryBtnCls = css`
  margin-left: 0.4rem;
  padding: 0.2rem 0.65rem;
  border-radius: 6px;
  border: 1.5px solid #c9342b;
  background: #ffffff;
  color: #c9342b;
  font: inherit;
  font-size: 1.12rem;
  font-weight: 800;
  cursor: pointer;
  &:hover {
    background: #fdf2f2;
  }
`;

const footerRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.8rem;
`;

const footerLeftCls = css`
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
`;

const footerRightCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  margin-left: auto;
`;

const secondaryBtnCls = css`
  padding: 0.6rem 1.05rem;
  border-radius: 8px;
  border: 2px solid ${ARENA.ink};
  background: #ffffff;
  color: ${ARENA.ink};
  font-size: 1.25rem;
  font-weight: 800;
  cursor: pointer;
  &:hover {
    background: #f0ebe0;
  }
`;

const coverLinkBtnCls = css`
  padding: 0.45rem 0.7rem;
  border: none;
  background: transparent;
  color: #5b5347;
  font-size: 1.18rem;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
  &:hover {
    color: ${ARENA.ink};
  }
`;
