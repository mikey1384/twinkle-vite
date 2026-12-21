import React, { useEffect, useRef } from 'react';
import { css } from '@emotion/css';
import { W, H } from './pixel';
import type { BossFight } from './boss/fight';
import type { PracticeRun } from './level/runner';
import { monitorStage } from './renderMonitor';

// The canvas a level or boss fight draws into, one frame per animation
// frame. The engine object owns all game state; this only drives it.
export default function Stage({
  engine,
  runId
}: {
  engine: BossFight | PracticeRun;
  runId: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const monitor = monitorStage(
      runId, canvas, 'arena' in engine ? engine.arena : engine.backdrop
    );
    const g = contextFor(canvas);
    if (!g) {
      monitor?.fault('context_unavailable');
      return monitor?.stop;
    }
    let raf = 0;
    let reported = false;
    let last = -Infinity;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      // at most ~60 frames a second (120 Hz phones would draw twice as often)
      if (t - last < 1000 / 60 - 2) return;
      last = t;
      const probe = monitor?.probeForFrame(g, t);
      try {
        engine.frame(g, t, probe);
      } catch (error) {
        // a drawing bug must never take the question card down with it
        if (!reported) console.error('Marble run frame failed', error);
        reported = true;
        monitor?.fault('frame_error');
        return;
      }
      if (probe) monitor?.frameComplete();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      monitor?.stop();
    };
  }, [engine, runId]);
  return <canvas ref={canvasRef} width={W} height={H} className={canvasCls} />;
}

function contextFor(canvas: HTMLCanvasElement) {
  try {
    return canvas.getContext('2d');
  } catch {
    return null;
  }
}

const canvasCls = css`
  display: block;
  width: 100%;
  height: auto;
  border-radius: 14px 14px 0 0;
  background: #1a1426;
  image-rendering: pixelated;
`;
