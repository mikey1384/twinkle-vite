import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import {
  anchored,
  keysFor,
  pageBox,
  selectRange,
  tiles,
  type View,
  type Mode,
  type Market,
  type Point,
  type MapPage,
  type Cell,
  type Region,
  type Scope
} from './market';
import { useAppContext } from '~/contexts';

interface Gesture {
  start: Point;
  view: View;
  distance?: number;
  from?: Point;
}

export default function PlotMap({
  userId,
  channelId,
  market,
  region,
  mode,
  selected,
  onSelect,
  disabled
}: Scope & {
  market: Market;
  region: Region;
  mode: Mode;
  selected: string[];
  onSelect: (keys: string[]) => void;
  disabled: boolean;
}) {
  const requestMarket = useAppContext(
    (v) => v.requestHelpers.requestFirestarMarket
  );
  const root = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const [pan, setPan] = useState(false);
  const [view, setView] = useState<View>({ x: 0, z: 0, scale: 44 });
  const [min, setMin] = useState(20);
  const [page, setPage] = useState<MapPage>();
  const [cursor, setCursor] = useState<Cell>();
  const [preview, setPreview] = useState<string[]>();
  const [failure, setFailure] = useState('');
  const [retry, setRetry] = useState(0);
  const { x0, z0, x1, z1 } = pageBox(view, region.id, market);
  const size = market.plotSize;
  const ready =
    page &&
    page.box.region === region.id &&
    page.box.x0 === x0 &&
    page.box.z0 === z0;
  const cells = React.useMemo(
    () => (page ? tiles(page, size) : []),
    [page, size]
  );
  const display = new Set(preview || selected);

  useEffect(() => {
    const node = root.current!;
    const observer = new ResizeObserver(() => {
      const next = Math.max(
        18,
        Math.ceil(Math.max(node.clientWidth, node.clientHeight) / 14)
      );
      setMin(next);
      setView((v) => ({ ...v, scale: Math.max(next, v.scale) }));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let live = true;
    setFailure('');
    const timer = setTimeout(async () => {
      try {
        const data: MapPage = await requestMarket(userId, channelId, 'map', {
          area: { x0, z0, x1, z1 },
          region: region.id,
          version: market.version,
          reviewId: market.reviewId
        });
        if (
          data?.box?.x0 !== x0 ||
          data.box.z0 !== z0 ||
          data.box.region !== region.id ||
          !Array.isArray(data.plots) ||
          !data.blocked
        )
          throw new Error('Map unavailable.');
        if (live) setPage(data);
      } catch (error) {
        if (live)
          setFailure(
            error instanceof Error ? error.message : 'Could not check the map.'
          );
      }
    }, 150);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    userId,
    channelId,
    x0,
    z0,
    x1,
    z1,
    region.id,
    market.version,
    market.reviewId,
    retry
  ]);

  useEffect(() => {
    const node = root.current!;
    function wheel(e: WheelEvent) {
      if (disabled || pointers.current.size) return;
      e.preventDefault();
      const p = local(e);
      setView((v) =>
        anchored(
          v,
          p,
          p,
          Math.max(min, Math.min(110, v.scale * Math.exp(-e.deltaY / 400)))
        )
      );
    }
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  }, [min, disabled]);

  return (
    <>
      <div className="controls">
        <button type="button" aria-pressed={pan} onClick={() => setPan(!pan)}>
          Pan
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          disabled={view.scale <= min}
          onClick={() =>
            setView({ ...view, scale: Math.max(min, view.scale / 1.35) })
          }
        >
          −
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          disabled={view.scale >= 110}
          onClick={() =>
            setView({ ...view, scale: Math.min(110, view.scale * 1.35) })
          }
        >
          +
        </button>
        <span>
          {size} × {size} blocks
        </span>
      </div>
      <div
        className={mapStyle}
        ref={root}
        role="group"
        aria-label={region.name + ' plots'}
        aria-busy={!ready}
        style={{ cursor: pan ? 'grab' : 'crosshair' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={cancel}
        onLostPointerCapture={(e) => {
          if (pointers.current.has(e.pointerId)) cancel();
        }}
      >
        {cells.map((cell) => {
          const active = keysFor(cell, mode).some((k) => display.has(k));
          return (
            <button
              type="button"
              key={cell.key}
              disabled={!ready || disabled}
              onClick={(e) => {
                if (e.detail === 0) pick(cell, cell);
              }}
              onFocus={() => setCursor(cell)}
              title={describe(cell)}
              aria-label={describe(cell)}
              aria-pressed={active}
              data-status={cell.status}
              style={{
                left: `calc(50% + ${(cell.x - view.x) * view.scale}px)`,
                top: `calc(50% + ${(cell.z - view.z) * view.scale}px)`,
                width: view.scale,
                height: view.scale
              }}
            >
              {active ? (
                '✓'
              ) : cell.status === 'mine' ? (
                '★'
              ) : cell.status === 'held' ? (
                '◆'
              ) : cell.status === 'blocked' ? (
                '×'
              ) : view.scale >= 48 ? (
                <>
                  {cell.x * size}
                  <br />
                  {cell.z * size}
                </>
              ) : (
                '·'
              )}
            </button>
          );
        })}
        {!ready && (
          <span className="loading">{failure || 'Loading plots…'}</span>
        )}
      </div>
      {failure && (
        <button
          type="button"
          className="secondary-action"
          onClick={() => setRetry((v) => v + 1)}
        >
          Retry map
        </button>
      )}
      <p role="status">
        {cursor
          ? describe(cursor)
          : pan
            ? 'Drag the map. Tap Pan again to select.'
            : mode === 'buy'
              ? 'Tap or drag across green plots. Drag again to remove.'
              : 'Tap or drag across gold plots to make offers.'}
      </p>
      <details className={coordsStyle}>
        <summary>Jump to X / Z</summary>
        <form
          className="controls"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            setCursor(undefined);
            changeView({
              ...view,
              x: Math.floor(Number(data.get('x')) / size) + 0.5,
              z: Math.floor(Number(data.get('z')) / size) + 0.5
            });
          }}
        >
          {(['x', 'z'] as const).map((axis) => (
            <label key={axis}>
              {axis.toUpperCase()}{' '}
              <input
                name={axis}
                type="number"
                required
                min={-market.maxCoordinate}
                max={market.maxCoordinate}
                placeholder={String(Math.floor(view[axis] * size))}
              />
            </label>
          ))}
          <button>Go</button>
        </form>
      </details>
    </>
  );

  function describe(c: Cell) {
    return `X ${c.x * size}, Z ${c.z * size} · ${c.label}`;
  }
  function changeView(v: View) {
    const edge = Math.floor(market.maxCoordinate / size);
    const clamp = (n: number) => Math.max(-edge, Math.min(edge - 0.5, n));
    setView({ ...v, x: clamp(v.x), z: clamp(v.z) });
  }
  function local(e: { clientX: number; clientY: number }) {
    const box = root.current!.getBoundingClientRect();
    return {
      x: e.clientX - box.left - box.width / 2,
      z: e.clientY - box.top - box.height / 2
    };
  }
  function toCell(p: Point) {
    return {
      x: Math.floor(view.x + p.x / view.scale),
      z: Math.floor(view.z + p.z / view.scale)
    };
  }
  function pinch() {
    const [a, b] = pointers.current.values();
    return {
      start: { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 },
      distance: Math.max(1, Math.hypot(b.x - a.x, b.z - a.z))
    };
  }
  function down(e: React.PointerEvent) {
    if (disabled || e.button !== 0 || pointers.current.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const start = local(e);
    pointers.current.set(e.pointerId, start);
    setCursor(undefined);
    if (pointers.current.size === 2) {
      setPreview(undefined);
      gesture.current = { ...pinch(), view };
    } else if (pan || ready) {
      gesture.current = { start, view, from: pan ? undefined : toCell(start) };
    }
  }
  function move(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g || !pointers.current.has(e.pointerId)) return;
    const point = local(e);
    pointers.current.set(e.pointerId, point);
    if (g.distance && pointers.current.size === 2) {
      const next = pinch();
      changeView(
        anchored(
          g.view,
          g.start,
          next.start,
          Math.max(
            min,
            Math.min(110, (g.view.scale * next.distance) / g.distance)
          )
        )
      );
    } else if (g.from) {
      setPreview(selectRange(selected, cells, mode, g.from, toCell(point)));
    } else changeView(anchored(g.view, g.start, point, g.view.scale));
  }
  function finish(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    const g = gesture.current;
    if (g?.from && ready && !disabled) pick(g.from, toCell(local(e)));
    cancel();
  }
  function cancel() {
    gesture.current = null;
    pointers.current.clear();
    setPreview(undefined);
  }
  function pick(from: Point, to: Point) {
    setCursor(cells.find((c) => c.x === to.x && c.z === to.z));
    onSelect(selectRange(selected, cells, mode, from, to));
  }
}

const coordsStyle = css`
  summary {
    display: inline-flex;
    align-items: center;
    padding: 0.35rem 0;
    color: var(--tw-muted, ${Color.darkerGray()});
    font-size: 1.25rem;
  }
  form {
    margin-top: 0.45rem;
  }
`;

const mapStyle = css`
  position: relative;
  width: 100%;
  height: clamp(18rem, 38dvh, 36rem);
  overflow: hidden;
  touch-action: none;
  user-select: none;
  background: var(--tw-surface-2, ${Color.extraLightGray()});
  border: 1px solid var(--tw-line, ${Color.borderGray(0.75)});
  border-radius: 8px;
  isolation: isolate;
  @media (max-width: 650px) {
    height: clamp(16rem, 32dvh, 24rem);
  }
  && button {
    position: absolute;
    padding: 0;
    min-height: 0;
    border: 1px solid ${Color.white(0.7)};
    font-size: 1.1rem;
    border-radius: 4px;
    cursor: inherit;
    background: ${Color.emerald(0.24)};
    color: ${Color.darkBlueGray()};
    line-height: 1.12;
    touch-action: none;
    &[data-status='mine'] {
      background: ${Color.lightBlue(0.55)};
      color: ${Color.darkBlue()};
    }
    &[data-status='held'] {
      background: ${Color.lighterOrange(0.6)};
      color: ${Color.darkAmber()};
    }
    &[data-status='blocked'] {
      background: ${Color.wellGray()};
      color: ${Color.darkerGray()};
    }
    &:focus-visible {
      outline: 2px solid ${Color.darkOceanBlue()};
      outline-offset: -1px;
      z-index: 1;
    }
    @media (hover: hover) and (pointer: fine) {
      &:hover {
        outline: 2px solid ${Color.darkOceanBlue()};
        outline-offset: -1px;
        z-index: 1;
      }
    }
    &[aria-pressed='true'] {
      color: ${Color.white()};
      background: ${Color.darkCyan()};
      border-color: ${Color.darkCyan()};
      font-size: 1.5rem;
    }
  }
  .loading {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    text-align: center;
    color: var(--tw-ink, ${Color.darkBlueGray()});
    background: ${Color.white(0.84)};
    pointer-events: none;
    z-index: 2;
  }
`;
