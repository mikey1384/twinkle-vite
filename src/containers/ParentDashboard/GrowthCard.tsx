import React, { useCallback, useMemo, useRef, useState } from 'react';
import ReflectionStatShape, {
  REFLECTION_STAT_AXES,
  type ReflectionStatAxis
} from '~/components/ReflectionStatShape';
import type { ParentCopy, ParentLang } from './copy';
import type { DashboardPayload } from './types';

// ReflectionStatShape draws a 260-unit square with 64 units of label room on
// each side: viewBox "-64 0 388 260", centre (130, 130).
const SHAPE_VIEW_WIDTH = 388;
const SHAPE_CENTER_X = (130 + 64) / SHAPE_VIEW_WIDTH;
const SHAPE_CENTER_Y = 0.5;

const AXIS_ICONS: Record<ReflectionStatAxis, { bg: string; icon: React.ReactNode }> = {
  building: {
    bg: '#eaf3fe',
    icon: (
      <>
        <rect x="4" y="11" width="7" height="9" rx="2" fill="#418ceb" />
        <rect x="13" y="6" width="7" height="14" rx="2" fill="#2a6fc9" />
        <rect x="8" y="4" width="6" height="5" rx="1.5" fill="#418ceb" opacity=".55" />
      </>
    )
  },
  adapting: {
    bg: '#eaf8eb',
    icon: (
      <>
        <path d="M5 12a7 7 0 0 1 12-5l2-2v6h-6l2.2-2.2A4.5 4.5 0 0 0 7.5 12z" fill="#28b62c" />
        <path d="M19 12a7 7 0 0 1-12 5l-2 2v-6h6l-2.2 2.2A4.5 4.5 0 0 0 16.5 12z" fill="#7ccc83" />
      </>
    )
  },
  thinking: {
    bg: '#fff7ed',
    icon: (
      <>
        <path d="M12 3a6.5 6.5 0 0 0-4 11.6V17h8v-2.4A6.5 6.5 0 0 0 12 3z" fill="#ff8c00" />
        <rect x="8.5" y="18.5" width="7" height="2.5" rx="1.2" fill="#c2410c" />
      </>
    )
  },
  connecting: {
    bg: '#eaf3fe',
    icon: (
      <>
        <circle cx="7" cy="12" r="3.5" fill="#418ceb" />
        <circle cx="17" cy="7" r="3" fill="#2a6fc9" />
        <circle cx="17" cy="17" r="3" fill="#2a6fc9" />
        <path d="m9.5 10.5 5-2.5 M9.5 13.5l5 2.5" stroke="#418ceb" strokeWidth="1.8" />
      </>
    )
  },
  self_awareness: {
    bg: '#fff8e1',
    icon: (
      <>
        <circle cx="12" cy="12" r="8" fill="#ffcb32" />
        <circle cx="12" cy="12" r="3.5" fill="#fff" />
        <circle cx="12" cy="12" r="1.6" fill="#ffcb32" />
      </>
    )
  }
};

function shortDayLabel(dateStr: string, lang: ParentLang): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr.slice(5);
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const koDays = ['일', '월', '화', '수', '목', '금', '토'];
  const enDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const idx = dt.getUTCDay();
  return lang === 'ko' ? koDays[idx] : enDays[idx];
}

export default function GrowthCard({
  t,
  lang,
  fiveStatGrowth,
  weeklyRhythm,
  appCount
}: {
  t: ParentCopy;
  lang: ParentLang;
  fiveStatGrowth: DashboardPayload['fiveStatGrowth'];
  weeklyRhythm: DashboardPayload['weeklyRhythm'];
  appCount: number;
}) {
  const [focusAxis, setFocusAxis] = useState<ReflectionStatAxis | null>(null);
  const shapeRef = useRef<HTMLDivElement>(null);
  const leadingAxes = useMemo(
    () => new Set(fiveStatGrowth.leadingAxes || []),
    [fiveStatGrowth.leadingAxes]
  );

  // Pointer over the shape highlights the nearest axis (and its strength row)
  const handleShapePointer = useCallback((e: React.PointerEvent) => {
    const svg = shapeRef.current?.querySelector('svg');
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dx = e.clientX - (rect.left + rect.width * SHAPE_CENTER_X);
    const dy = e.clientY - (rect.top + rect.height * SHAPE_CENTER_Y);
    if (Math.hypot(dx, dy) < rect.height * 0.06) return;
    const angle = Math.atan2(dy, dx);
    let best = 0;
    let bestDist = Infinity;
    REFLECTION_STAT_AXES.forEach((_, index) => {
      const axisAngle = -Math.PI / 2 + (index * 2 * Math.PI) / REFLECTION_STAT_AXES.length;
      const diff = Math.abs(
        Math.atan2(Math.sin(angle - axisAngle), Math.cos(angle - axisAngle))
      );
      if (diff < bestDist) {
        bestDist = diff;
        best = index;
      }
    });
    setFocusAxis(REFLECTION_STAT_AXES[best]);
  }, []);

  const activeDays28 = Math.max(0, Math.min(28, weeklyRhythm.activeDays28d));

  return (
    <article className="pd-card pd-growth" aria-labelledby="pd-growth-card-title">
      <div className="pd-card-h">
        <h3 id="pd-growth-card-title">{t.growthCardTitle}</h3>
        <span className="pd-card-note">{t.growthHoverHint}</span>
      </div>

      <div
        ref={shapeRef}
        className="pd-shape-wrap"
        onPointerMove={handleShapePointer}
        onPointerDown={handleShapePointer}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setFocusAxis(null);
        }}
      >
        <ReflectionStatShape
          shape={fiveStatGrowth.shape}
          grownAxis={focusAxis}
          maxWidth={330}
        />
      </div>

      <ul className="pd-strengths">
        {REFLECTION_STAT_AXES.map((axis) => {
          const info = t.statLabels[axis];
          const isLead = leadingAxes.has(axis);
          const isOn = focusAxis === axis;
          return (
            <li key={axis}>
              <button
                type="button"
                className={`pd-strength${isOn ? ' is-on' : ''}${
                  isLead ? ' is-leading' : ''
                }`}
                aria-pressed={isOn}
                onMouseEnter={() => setFocusAxis(axis)}
                onMouseLeave={() => setFocusAxis(null)}
                onFocus={() => setFocusAxis(axis)}
                onBlur={() => setFocusAxis(null)}
                onClick={() => setFocusAxis(axis)}
              >
                <span
                  className="pd-strength-ico"
                  style={{ backgroundColor: AXIS_ICONS[axis].bg }}
                  aria-hidden="true"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24">
                    {AXIS_ICONS[axis].icon}
                  </svg>
                </span>
                <span className="pd-strength-copy">
                  <span className="pd-strength-name">
                    {info.name}
                    {isLead ? (
                      <span className="pd-lead-tag">
                        <svg width="10" height="10" viewBox="0 0 16 16" aria-hidden="true">
                          <path
                            d="M8 1.5l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.3l-3.8 2 .7-4.3-3.1-3 4.3-.6z"
                            fill="#ffcb32"
                          />
                        </svg>
                        {t.statLeadTag}
                      </span>
                    ) : null}
                  </span>
                  <span className="pd-strength-desc">{info.desc}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="pd-rhythm">
        <div className="pd-eyebrow">{t.rhythmTitle}</div>
        <b className="pd-rhythm-count pd-num">
          {weeklyRhythm.activeDays7d} / 7
          <small>{t.rhythmDaysUnit}</small>
        </b>
        <div className="pd-week">
          {weeklyRhythm.calendar7d.map((day) => (
            <div
              key={day.date}
              className={`pd-day${day.active ? ' is-on' : ''}`}
              title={day.date}
            >
              <i aria-hidden="true">
                {day.active ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <path
                      d="m5 12.5 4.5 4.5L19 7.5"
                      stroke="currentColor"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
              </i>
              <span>
                {shortDayLabel(day.date, lang)}
                <span className="pd-sr-only">
                  {' '}
                  {day.active ? t.rhythmActive : t.rhythmRest}
                </span>
              </span>
            </div>
          ))}
        </div>
        <div className="pd-month">
          <div
            className="pd-month-meter"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={28}
            aria-valuenow={activeDays28}
            aria-label={t.rhythm28dLabel}
          >
            <i style={{ width: `${(activeDays28 / 28) * 100}%` }} />
          </div>
          <p>
            {t.rhythm28dLabel}{' '}
            <b className="pd-num">
              {activeDays28}
              {lang === 'ko' ? '' : ' '}
              {t.rhythmDaysUnit}
            </b>
          </p>
        </div>
        <div className="pd-stat4 pd-num">
          <div>
            <b className="is-blue">{weeklyRhythm.buildsUpdated14d}</b>
            <span>{t.rhythmBuildsLabel}</span>
          </div>
          <i className="pd-vr" aria-hidden="true" />
          <div>
            <b className="is-orange">{weeklyRhythm.wordsMastered7d}</b>
            <span>{t.rhythmWordsLabel}</span>
          </div>
          <i className="pd-vr" aria-hidden="true" />
          <div>
            <b className="is-green">{weeklyRhythm.mathGrammarMilestones7d}</b>
            <span>{t.rhythmMilestonesLabel}</span>
          </div>
          <i className="pd-vr" aria-hidden="true" />
          <div>
            <b>{appCount}</b>
            <span>{t.rhythmAppsLabel}</span>
          </div>
        </div>
      </div>
    </article>
  );
}
