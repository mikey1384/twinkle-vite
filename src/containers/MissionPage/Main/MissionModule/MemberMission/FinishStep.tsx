import React, { useCallback, useEffect, useRef, useState } from 'react';
import { css, keyframes } from '@emotion/css';
import Button from '~/components/Button';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import { mobileMaxWidth } from '~/constants/css';
import { INK, SUN } from '~/containers/Mission/Main/styles';
import { playQuestSound, questAudio } from '~/containers/Home/GrammarGameModal/Quest/sfx';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { taskDone } from './Tasks';
import PixelStar from './PixelStar';
import StepGuide from './StepGuide';
import { cardTitle, message } from './styles';
import { glide } from './glide';
import type { Chapter, ChapterTask, FinishResult } from './api';

const pop = keyframes`
  0% { opacity: 0; transform: scale(0.8); }
  60% { opacity: 1; transform: scale(1.04); }
  100% { opacity: 1; transform: scale(1); }
`;
const bob = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-5px); }
`;
const fly = keyframes`
  0% { opacity: 0; transform: translate(0, 0) scale(0.3); }
  15% { opacity: 1; }
  100% { opacity: 0; transform: translate(var(--x), var(--y)) scale(1) rotate(200deg); }
`;
const still = '@media (prefers-reduced-motion: reduce)';

// the same yellow as the treasure chest at the end of a mission
const panel = css`
  position: relative;
  overflow: hidden;
  margin-top: 1.6rem;
  padding: 2rem 1.6rem 2.4rem;
  border: 3px solid ${INK};
  border-radius: 12px;
  background: ${SUN};
  color: ${INK};
  text-align: center;
  scroll-margin: 9rem;
  animation: ${pop} 0.45s ease-out;
  ${still} {
    animation: none;
  }
`;
const heading = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.2rem;
  font-size: 3.2rem !important;
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.8rem;
    font-size: 2.6rem !important;
  }
`;

const pays = ({ xp, coins }: { xp: number; coins: number }) =>
  [xp ? `${addCommasToNumber(xp)} XP` : '', coins ? `${addCommasToNumber(coins)} Coins` : ''].filter(Boolean).join(' and ');

// something to do before the step can finish, and what the guide says about it
export interface Missing {
  target: string;
  line: string;
  task?: ChapterTask;
}
export const STILL_TO_DO = 'This one is still to do. Finish it, then come back here.';

// Quiet while there is something left to do; a press then shows what it is.
// Once the last task is done it is the brightest thing on the page (Mikey,
// 12-26: "boring and hard to notice").
export default function FinishStep({
  chapter,
  label,
  busy,
  disabled,
  answered,
  missing,
  onOpenTask,
  onFinish
}: {
  chapter: Chapter;
  label: string;
  busy: boolean;
  disabled?: boolean;
  // no tasks here, and the rest is filled in
  answered?: boolean;
  // something on this page besides its tasks
  missing?: Missing;
  onOpenTask?: (task: ChapterTask) => void;
  onFinish: () => Promise<FinishResult | void>;
}) {
  const [error, setError] = useState('');
  const [pointing, setPointing] = useState<Missing | null>(null);
  const tasks = chapter.tasks || [];
  const ready = tasks.every(taskDone) && !missing;
  const reward = pays(chapter);
  const stopPointing = useCallback(() => setPointing(null), []);
  const press = async () => {
    // browsers only wake sound inside the tap itself
    questAudio();
    setError('');
    if (missing) return setPointing(missing);
    const result = await onFinish();
    const left = result?.tasks?.find((task) => !taskDone(task));
    if (left) return setPointing({ target: `task-${left.key}`, line: STILL_TO_DO, task: left });
    setError(result?.error || '');
  };
  const after = (
    <>
      {/* it follows along, and goes once that part is there */}
      {pointing && (pointing.task || missing?.target === pointing.target) && (
        <StepGuide
          target={pointing.target}
          line={pointing.task ? pointing.line : missing!.line}
          onAway={stopPointing}
          button={pointing.task && onOpenTask ? 'Let’s do it' : 'Got it'}
          onPress={() => {
            setPointing(null);
            if (pointing.task) onOpenTask?.(pointing.task);
            else document.querySelector<HTMLElement>(`[data-welcome-tour="${pointing.target}"] textarea`)?.focus();
          }}
        />
      )}
      {error && (
        <p className={message} role="alert" style={{ color: '#b3261e' }}>
          {error}
        </p>
      )}
    </>
  );
  if (!ready || !(tasks.length || answered) || disabled) {
    return (
      <>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Button
            color={ready ? 'theme' : 'neutral'}
            variant={ready ? 'solid' : 'outline'}
            tone="raised"
            size="lg"
            loading={busy}
            disabled={disabled}
            onClick={press}
          >
            {label}
          </Button>
        </div>
        {after}
      </>
    );
  }
  return (
    <>
      <div className={panel} data-ready-to-finish="">
        <span className={`${cardTitle} ${heading}`}>
          <PixelStar size="2.8rem" color="#f43736" />
          {chapter.questions?.length ? 'Nearly there!' : 'You did it!'}
          <PixelStar size="2.8rem" color="#f43736" />
        </span>
        <p style={{ margin: '0.6rem 0 1.6rem', fontSize: '1.7rem', fontWeight: 600 }}>
          {reward ? `${reward} ${chapter.xp && chapter.coins ? 'are' : 'is'} waiting for you.` : 'One press and it’s yours.'}
        </p>
        <div
          className={css`
            display: inline-block;
            animation: ${bob} 1.4s ease-in-out infinite;
            &:hover {
              animation-play-state: paused;
            }
            ${still} {
              animation: none;
            }
          `}
        >
          <GameCTAButton variant="reward" size="xl" shiny loading={busy} onClick={press} style={{ fontSize: '2rem' }}>
            {label}
          </GameCTAButton>
        </div>
      </div>
      {after}
    </>
  );
}

const BURST = Array.from({ length: 14 }, (_, n) => {
  const angle = (n / 14) * Math.PI * 2;
  const reach = n % 2 ? 1 : 0.65;
  return { x: `${Math.cos(angle) * reach * 26}rem`, y: `${Math.sin(angle) * reach * 11}rem`, size: n % 3 ? '1.8rem' : '2.8rem', color: ['#f43736', '#1f6fd1', '#ffffff', '#c2257a'][n % 4] };
});

// Right after a chapter or step is beaten
export function StepWon({ xp, coins, last, name }: { xp: number; coins: number; last: boolean; name: string }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    playQuestSound('fanfare');
    // the card got shorter: keep the celebration in view
    if (boxRef.current) glide(boxRef.current, 'center');
  }, []);
  return (
    <div ref={boxRef} className={panel} role="status" style={{ margin: '0 0 1.6rem' }}>
      <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '50%' }}>
        {BURST.map(({ x, y, size, color }, n) => (
          <span
            key={n}
            className={css`
              position: absolute;
              opacity: 0;
              animation: ${fly} 1.3s ease-out ${(n % 4) * 0.06}s;
              ${still} {
                animation: none;
              }
            `}
            style={{ '--x': x, '--y': y } as React.CSSProperties}
          >
            <PixelStar size={size} color={color} />
          </span>
        ))}
      </span>
      <span className={`${cardTitle} ${heading}`} style={{ position: 'relative' }}>
        {last ? 'That was the last one!' : `${name} beaten!`}
      </span>
      {!!(xp || coins) && (
        <div
          className={cardTitle}
          style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.2rem 2.8rem', marginTop: '0.8rem', fontSize: '4.4rem' }}
        >
          {!!xp && <Count to={xp} unit="XP" />}
          {!!coins && <Count to={coins} unit="Coins" />}
        </div>
      )}
    </div>
  );
}

function Count({ to, unit }: { to: number; unit: string }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [value, setValue] = useState(calm ? to : 0);
  useEffect(() => {
    if (calm) return;
    let frame = 0;
    const start = performance.now() + 250;
    const tick = (now: number) => {
      const part = Math.min(1, Math.max(0, (now - start) / 1100));
      setValue(Math.round(to * (1 - (1 - part) ** 3)));
      if (part < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [calm, to]);
  return (
    <span aria-label={`${addCommasToNumber(to)} ${unit}`}>
      +{addCommasToNumber(value)} {unit}
    </span>
  );
}
