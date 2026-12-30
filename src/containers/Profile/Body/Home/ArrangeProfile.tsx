import React, { useState } from 'react';
import { css } from '@emotion/css';
import { TactileActionButton } from '~/components/ContentActions';
import useDragSort from '~/helpers/hooks/useDragSort';
import Icon from '~/components/Icon';
import {
  applyPreset,
  getSectionModes,
  normalizeSectionOrder,
  presets,
  profileSectionLabels,
  type DisplayMode,
  type SectionModes
} from './profileSections';

const panel = css`
  background: #f8fafc;
  color: #0f172a;
  margin-bottom: 2rem;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 16px;
  button {
    cursor: pointer;
  }
  header,
  .controls,
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  header {
    justify-content: space-between;
    flex-wrap: wrap;
  }
  .error {
    margin: 12px 0 0;
    color: #b91c1c;
    font-weight: 700;
  }
  h2 {
    font-size: 1.9rem;
    margin: 0;
  }
  .presets {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin: 16px 0;
  }
  .presets button,
  .row {
    padding: 12px;
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    box-shadow: 0 2px 0 #e2e8f0;
  }
  .presets button {
    text-align: left;
    font: inherit;
  }
  .presets small {
    display: block;
    color: #475569;
  }
  .presets [aria-pressed='true'] {
    border-color: var(--tw-accent, #2563eb);
  }
  .row {
    flex-wrap: wrap;
    margin: 7px 0;
  }
  .row strong {
    flex: 1 1 120px;
  }
  .preview {
    display: flex;
    gap: 4px;
    margin-right: auto;
  }
  .preview img {
    width: 32px;
    height: 28px;
    object-fit: cover;
    border-radius: 5px;
  }
  @media (max-width: 800px) {
    .preview {
      display: none;
    }
  }
  .grip {
    cursor: grab;
    touch-action: none;
    padding: 5px;
    color: #64748b;
  }
  .row small {
    display: block;
    color: #64748b;
    font-weight: 500;
  }
  .row[data-hidden='true'] strong {
    color: #64748b;
  }
  .shelf-icon {
    border-radius: 8px;
    padding: 6px;
    color: var(--tw-tab-ink, #475569);
    background: #f1f5f9;
  }
  .segment {
    display: flex;
    border-radius: 22px;
    background: #f1f5f9;
    padding: 3px;
  }
  .row button {
    font: inherit;
    font-size: 1.25rem;
    font-weight: 650;
    border: 0;
    background: transparent;
    padding: 5px 9px;
    border-radius: 18px;
  }
  .row button[aria-pressed='true'] {
    background: var(--tw-tab-ink, #1d4ed8);
    color: white;
  }
  @media (max-width: 600px) {
    padding: 10px;
    .presets {
      gap: 5px;
    }
    .presets button {
      padding: 8px;
    }
    .segment {
      margin-left: auto;
    }
  }
`;

export default function ArrangeProfile({
  initialSectionOrder,
  initialModes,
  summaries,
  previews,
  onSubmit,
  onHide,
  submitting,
  error
}: {
  initialSectionOrder: string[];
  initialModes: SectionModes;
  summaries: Record<string, string>;
  previews: Record<string, string[]>;
  onSubmit: (order: string[], modes: SectionModes) => void;
  onHide: () => void;
  submitting: boolean;
  error: string;
}) {
  const [order, setOrder] = useState(initialSectionOrder);
  const [modes, setModes] = useState(initialModes);
  const preset = (Object.keys(presets) as (keyof typeof presets)[]).find(
    (name) => {
      const layout = applyPreset(name);
      return order.every(
        (key, i) => layout.order[i] === key && modes[key] === layout.modes[key]
      );
    }
  );
  function move(key: string, index: number) {
    if (!order.includes(key) || index < 0 || index >= order.length) return;
    const next = order.filter((k) => k !== key);
    next.splice(index, 0, key);
    setOrder(next);
  }
  return (
    <section className={panel} aria-label="Arrange my profile">
      <header>
        <h2>Arrange my profile</h2>
        <div className="controls">
          <TactileActionButton disabled={submitting} onClick={onHide}>
            Cancel
          </TactileActionButton>
          <TactileActionButton
            disabled={submitting}
            onClick={() => {
              setOrder(normalizeSectionOrder(null));
              setModes(getSectionModes());
            }}
          >
            Reset
          </TactileActionButton>
          <TactileActionButton
            variant="accent"
            loading={submitting}
            onClick={() => onSubmit(order, modes)}
          >
            Done
          </TactileActionButton>
        </div>
      </header>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <p>Pick a look or move shelves and choose how much each one shows.</p>
      <fieldset
        disabled={submitting}
        style={{ border: 0, margin: 0, padding: 0 }}
      >
        <div className="presets">
          {(Object.keys(presets) as (keyof typeof presets)[]).map((name) => (
            <button
              key={name}
              aria-pressed={preset === name}
              onClick={() => {
                const next = applyPreset(name);
                setOrder(next.order);
                setModes(next.modes);
              }}
            >
              {presets[name].icon} <b>{name}</b>
              <small>{presets[name].description}</small>
            </button>
          ))}
        </div>
        {order.map((key, i) => (
          <div className="row" key={key} data-hidden={modes[key] === 'hidden'}>
            <ShelfGrip
              shelfKey={key}
              onMove={(source, target) => {
                if (!submitting) move(source, order.indexOf(target));
              }}
            />
            <span className="shelf-icon" aria-hidden="true">
              <Icon icon={shelfIcons[key]} />
            </span>
            <strong>
              {profileSectionLabels[key]}
              <small>{summaries[key]}</small>
            </strong>
            {!!previews[key]?.length && (
              <span className="preview" aria-hidden="true">
                {previews[key].filter(Boolean).map((url, i) => (
                  <img key={i} src={url} alt="" />
                ))}
              </span>
            )}
            <button
              disabled={!i}
              aria-label={`Move ${profileSectionLabels[key]} up`}
              onClick={() => move(key, i - 1)}
            >
              ↑
            </button>
            <button
              disabled={i === order.length - 1}
              aria-label={`Move ${profileSectionLabels[key]} down`}
              onClick={() => move(key, i + 1)}
            >
              ↓
            </button>
            <div
              className="segment"
              role="group"
              aria-label={`${profileSectionLabels[key]} display mode`}
            >
              {(['full', 'compact', 'hidden'] as DisplayMode[]).map((mode) => (
                <button
                  key={mode}
                  aria-pressed={modes[key] === mode}
                  onClick={() => {
                    setModes({ ...modes, [key]: mode });
                  }}
                >
                  {mode[0].toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>
          </div>
        ))}
      </fieldset>
      <small>Message Board stays at the bottom.</small>
    </section>
  );
}

const shelfIcons: Record<string, string> = {
  intro: 'user',
  pictures: 'image',
  builds: 'hammer',
  projectsPortfolio: 'handshake',
  pinnedAICards: 'cards-blank',
  reflectionStats: 'pencil-alt',
  featuredSubjects: 'star',
  notableActivities: 'bolt',
  xpAnalysis: 'chart-line',
  missionProgress: 'tasks',
  achievementsUnlocks: 'trophy',
  watched: 'film',
  likes: 'heart'
};

function ShelfGrip({
  shelfKey,
  onMove
}: {
  shelfKey: string;
  onMove: (source: string, target: string) => void;
}) {
  const { dragProps } = useDragSort({
    group: 'profile-shelves',
    id: shelfKey,
    onMove: ({ sourceId, targetId }) =>
      onMove(String(sourceId), String(targetId))
  });
  return (
    <span
      {...dragProps}
      className="grip"
      aria-label={`Drag ${profileSectionLabels[shelfKey]}`}
    >
      ⠿
    </span>
  );
}
