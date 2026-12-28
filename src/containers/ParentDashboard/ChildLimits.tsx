import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentCopy, ParentLang } from './copy';
import { clockText, lengthText, LIMIT_COPY } from './limitCopy';

interface Limit {
  dailyMinutes: number | null;
  bedtimeStart: number | null;
  bedtimeEnd: number | null;
}
interface Loaded {
  teenDecides: boolean;
  mine: (Limit & { answer: '' | 'yes' | 'no'; on: boolean }) | null;
  others: Array<Limit & { on: boolean }>;
  days: Array<{ day: string; minutes: number }>;
}

const DAILY = [30, 45, 60, 90, 120, 150, 180, 240];
const START = [1140, 1170, 1200, 1230, 1260, 1290, 1320, 1350, 1380, 1410, 0, 30, 60];
const END = [300, 330, 360, 390, 420, 450, 480, 510, 540];
const NONE: Limit = { dailyMinutes: null, bedtimeStart: null, bedtimeEnd: null };
const withValue = (choices: number[], value: number | null) =>
  value === null || choices.includes(value) ? choices : [...choices, value].sort((a, b) => a - b);

// A child's daily time and bedtime, with the time they really spent above it.
export default function ChildLimits({ t, lang, linkId }: { t: ParentCopy; lang: ParentLang; linkId: number }) {
  const c = LIMIT_COPY[lang];
  const load = useAppContext((v) => v.requestHelpers.loadChildLimitsForParent);
  const save = useAppContext((v) => v.requestHelpers.saveChildLimit);
  const [data, setData] = useState<Loaded | null>(null);
  const [draft, setDraft] = useState<Limit>(NONE);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    load(linkId)
      .then((next: Loaded) => {
        if (current) show(next);
      })
      .catch(() => {
        if (current) setError(t.stopFailed);
      });
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkId]);

  if (!data) {
    return (
      <div className="pd-child-tool" aria-busy={!error}>
        {error ? <p className="pd-status-err" role="alert">{error}</p> : <p>{c.loading}</p>}
      </div>
    );
  }

  const most = Math.max(60, ...data.days.map((day) => day.minutes));
  const mine = data.mine || NONE;
  const changed = (Object.keys(NONE) as Array<keyof Limit>).some((key) => mine[key] !== draft[key]);

  return (
    <form className="pd-child-tool pd-limits" onSubmit={handleSave}>
      <h4>{c.week}</h4>
      <ol className="pd-limit-days">
        {data.days.map((day, i) => (
          <li key={day.day}>
            <span className="pd-limit-bar" aria-hidden="true">
              <i style={{ height: `${Math.round((day.minutes / most) * 100)}%` }} />
            </span>
            <b>
              {day.minutes
                ? [Math.floor(day.minutes / 60) * 60, day.minutes % 60]
                    .filter(Boolean)
                    .map((part) => <span key={part}>{lengthText(part, lang, true)}</span>)
                : c.zero}
            </b>
            <span>{i === data.days.length - 1 ? c.today : c.weekdays[new Date(`${day.day}T00:00:00Z`).getUTCDay()]}</span>
          </li>
        ))}
      </ol>
      <p className="pd-card-note">{c.weekNote}</p>

      <label className="pd-field-label" htmlFor={`pd-daily-${linkId}`}>{c.daily}</label>
      <select
        id={`pd-daily-${linkId}`}
        className="pd-signin-input"
        value={draft.dailyMinutes ?? ''}
        onChange={(e) => change({ dailyMinutes: e.target.value ? Number(e.target.value) : null })}
      >
        <option value="">{c.noLimit}</option>
        {withValue(DAILY, draft.dailyMinutes).map((value) => (
          <option key={value} value={value}>{lengthText(value, lang)}</option>
        ))}
      </select>

      <label className="pd-field-label" htmlFor={`pd-bed-${linkId}`}>{c.bedtime}</label>
      <div className="pd-limit-times">
        <select
          id={`pd-bed-${linkId}`}
          className="pd-signin-input"
          value={draft.bedtimeStart ?? ''}
          onChange={(e) =>
            change(
              e.target.value === ''
                ? { bedtimeStart: null, bedtimeEnd: null }
                : { bedtimeStart: Number(e.target.value), bedtimeEnd: draft.bedtimeEnd ?? 420 }
            )
          }
        >
          <option value="">{c.noBedtime}</option>
          {(draft.bedtimeStart === null || START.includes(draft.bedtimeStart) ? START : [draft.bedtimeStart, ...START]).map((value) => (
            <option key={value} value={value}>{c.from(clockText(value, lang))}</option>
          ))}
        </select>
        {draft.bedtimeStart !== null ? (
          <select
            className="pd-signin-input"
            aria-label={c.bedtimeEnd}
            value={draft.bedtimeEnd ?? 420}
            onChange={(e) => change({ bedtimeEnd: Number(e.target.value) })}
          >
            {withValue(END, draft.bedtimeEnd).map((value) => (
              <option key={value} value={value}>{c.until(clockText(value, lang))}</option>
            ))}
          </select>
        ) : null}
      </div>

      {data.teenDecides ? <p className="pd-limit-teen">{c.teen}</p> : null}
      {data.mine && data.teenDecides ? <p className="pd-limit-teen">{c.answers[data.mine.answer || 'waiting']}</p> : null}
      {data.others.map((other, i) => (
        <p key={i} className="pd-limit-other">
          {other.on ? c.other : c.otherAsked}: {[
            other.dailyMinutes !== null && c.perDay(lengthText(other.dailyMinutes, lang)),
            other.bedtimeStart !== null && other.bedtimeEnd !== null && c.asleep(clockText(other.bedtimeStart, lang), clockText(other.bedtimeEnd, lang))
          ].filter(Boolean).join(', ')}. {other.on ? c.stricter : c.otherOff}
        </p>
      ))}
      <p className="pd-card-note">{c.how}</p>
      <button type="submit" className="pd-btn pd-btn-blue" disabled={busy || !changed}>
        {data.teenDecides ? c.suggest : c.save}
      </button>
      {saved ? <p className="pd-status-ok" role="status">{data.teenDecides ? c.suggested : c.saved}</p> : null}
      {error ? <p className="pd-status-err" role="alert">{error}</p> : null}
    </form>
  );

  function show(next: Loaded) {
    setData(next);
    const { dailyMinutes, bedtimeStart, bedtimeEnd } = next.mine || NONE;
    setDraft({ dailyMinutes, bedtimeStart, bedtimeEnd });
  }

  function change(next: Partial<Limit>) {
    setSaved(false);
    setError('');
    setDraft((now) => ({ ...now, ...next }));
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      show(await save({ linkId, limit: { ...draft, timeZone } }));
      setSaved(true);
    } catch {
      setError(t.stopFailed);
    } finally {
      setBusy(false);
    }
  }
}
