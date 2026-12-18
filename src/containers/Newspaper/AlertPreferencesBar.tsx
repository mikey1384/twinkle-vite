import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';

interface NewspaperPrefs {
  newEdition: boolean;
  frontPageFeature: boolean;
  quotedComment: boolean;
}

const wrapClass = css`
  position: relative;
  display: inline-flex;
`;

const triggerBtnClass = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  color: #1e293b;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--tw-accent-tint, #eff6ff);
      border-color: var(--tw-accent-border, #bfdbfe);
      color: var(--tw-accent-ink, #1d4ed8);
    }
  }
`;

const popoverClass = css`
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: min(310px, calc(100vw - 32px));
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  box-shadow: 0 14px 32px rgba(15, 23, 42, 0.14);
  padding: 14px;
  z-index: 40;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const prefRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
`;

const toggleBtnClass = css`
  min-width: 58px;
  height: 30px;
  padding: 0 10px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

export default function AlertPreferencesBar() {
  const userId = useKeyContext((v) => v.myState.userId);
  const getNewspaperNotificationPreferences = useAppContext(
    (v) => v.requestHelpers.getNewspaperNotificationPreferences
  );
  const updateNewspaperNotificationPreferences = useAppContext(
    (v) => v.requestHelpers.updateNewspaperNotificationPreferences
  );

  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<NewspaperPrefs | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingKey, setSavingKey] = useState<keyof NewspaperPrefs | null>(null);
  const [errorText, setErrorText] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!userId) {
      setPrefs(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getNewspaperNotificationPreferences()
      .then((res: NewspaperPrefs) => {
        if (!cancelled && res && typeof res.newEdition === 'boolean') {
          setPrefs(res);
          setErrorText('');
        }
      })
      .catch(() => {
        if (!cancelled) setErrorText('Could not load alert settings.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, getNewspaperNotificationPreferences]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!userId) return null;

  async function togglePref(key: keyof NewspaperPrefs) {
    if (!prefs || savingKey) return;
    setSavingKey(key);
    setErrorText('');
    try {
      const updated: NewspaperPrefs =
        await updateNewspaperNotificationPreferences({
          [key]: !prefs[key]
        });
      if (updated && typeof updated[key] === 'boolean') {
        setPrefs(updated);
        reportFeatureHealth({
          feature: 'explore_engagement',
          outcome: 'newspaper_action',
          detail: 'toggle_alerts',
          attemptKey: `alert:${key}:${Date.now()}`
        });
      }
    } catch {
      setErrorText('Could not save that alert setting. Try again.');
    } finally {
      setSavingKey(null);
    }
  }

  const activeCount = prefs
    ? Number(prefs.newEdition) +
      Number(prefs.frontPageFeature) +
      Number(prefs.quotedComment)
    : null;

  const items: Array<{
    key: keyof NewspaperPrefs;
    label: string;
    desc: string;
  }> = [
    {
      key: 'newEdition',
      label: 'New editions',
      desc: 'Alert when a new daily issue is printed'
    },
    {
      key: 'frontPageFeature',
      label: 'Front-page features',
      desc: 'Alert when your story is on the front page'
    },
    {
      key: 'quotedComment',
      label: 'Quoted comments',
      desc: 'Alert when your comment is quoted in a story'
    }
  ];

  return (
    <div ref={rootRef} className={wrapClass}>
      <button
        type="button"
        className={triggerBtnClass}
        aria-expanded={open}
        data-testid="newspaper-alerts-btn"
        onClick={() => setOpen((v) => !v)}
      >
        <Icon
          icon="bell"
          style={{
            color:
              activeCount && activeCount > 0
                ? 'var(--tw-accent-ink, #1d4ed8)'
                : '#64748b'
          }}
        />
        <span>
          Alerts
          {activeCount !== null ? ` (${activeCount}/3)` : ''}
        </span>
      </button>

      {open ? (
        <div className={popoverClass} role="dialog" aria-label="Newspaper alerts">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <strong style={{ fontSize: '13.5px', color: '#0f172a' }}>
              Newspaper Alerts
            </strong>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{
                background: 'none',
                border: 'none',
                color: '#64748b',
                cursor: 'pointer',
                fontSize: '13px'
              }}
              aria-label="Close alerts"
            >
              ✕
            </button>
          </div>
          {loading && !prefs ? (
            <div style={{ fontSize: '13px', color: '#64748b' }}>
              Loading your alert settings…
            </div>
          ) : prefs ? (
            items.map((item) => {
              const isOn = prefs[item.key];
              const isSaving = savingKey === item.key;
              return (
                <div key={item.key} className={prefRowClass}>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 700,
                        color: '#0f172a'
                      }}
                    >
                      {item.label}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                      {item.desc}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={toggleBtnClass}
                    disabled={Boolean(savingKey)}
                    aria-pressed={isOn}
                    onClick={() => togglePref(item.key)}
                    style={{
                      background: isOn
                        ? 'var(--tw-accent, #418ceb)'
                        : 'var(--tw-surface, #ffffff)',
                      color: isOn
                        ? 'var(--tw-accent-fg, #ffffff)'
                        : '#334155',
                      borderColor: isOn
                        ? 'var(--tw-accent-lip, #2b63a3)'
                        : 'var(--tw-line, #cbd5e1)'
                    }}
                  >
                    {isSaving ? '…' : isOn ? 'On' : 'Off'}
                  </button>
                </div>
              );
            })
          ) : null}
          {errorText ? (
            <div style={{ fontSize: '12px', color: '#b91c1c' }}>{errorText}</div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
