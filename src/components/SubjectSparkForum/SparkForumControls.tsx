import React, { useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import {
  SPARK_FORUM_COVERS,
  SPARK_FORUM_DEFAULT_CHARTER_TITLE,
  SPARK_FORUM_FLAIR_COLORS,
  SPARK_FORUM_MAX_FLAIRS,
  SPARK_FORUM_MAX_SUB_BOARDS,
  SPARK_FORUM_PERK_BY_ID,
  SPARK_FORUM_POLL_MAX_OPTIONS,
  SPARK_FORUM_POLL_MIN_OPTIONS,
  SPARK_FORUM_TEXT_LIMITS,
  SPARK_FORUM_THEMES,
  assignSparkSlugIds,
  getAvailableThemeKeys,
  getCoverRequirementLabel,
  getMaxCoKeepersForLevel,
  getPollPercent,
  getUnlockedFeatures,
  isCoverAvailable,
  isFeatureUnlocked,
  type SparkForumFeatureKey,
  type SparkForumFlair,
  type SparkForumPerkId,
  type SparkForumSettingsPatch,
  type SparkForumSubBoard,
  type SubjectSparkForumState
} from '~/helpers/subjectSparkForum';
import SparkDrawerShell, { SparkSwitch } from './SparkDrawerShell';
import SparkForumIcon, { SparkSpinner } from './SparkForumIcon';
import { SparkForumCoverScene } from './SparkForumCoverArt';
import { FeatureToggleRow } from './SparkTreeDrawer';
import { useSparkForum, type SparkControlsTab } from './SparkForumContext';
import { sparkInputCss } from './sparkForumStyles';

// The owner and Co-Keeper workbench. Plain Twinkle chrome (white cards,
// gray borders) so management never looks like the themed forum itself.
const surfaceCss = css`
  position: relative;
  min-height: 100%;
  padding: 2.2rem 2.2rem 3rem;
  border-radius: 18px;
  background: #f6f7fa;
  color: #1f2937;
  border: 1px solid #d6dbe4;
  box-shadow: 0 30px 60px -24px rgba(15, 23, 42, 0.45);
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 26px 26px 0 0;
    padding: 1.6rem 1.2rem 3rem;
  }
  h2 {
    margin: 0 4.4rem 0.2rem 0;
    font-size: 2.2rem;
    font-weight: 800;
  }
  .spark-controls__sub {
    margin: 0 0 1.4rem;
    color: #64748b;
    font-size: 1.3rem;
  }
`;

const closeCss = css`
  border: 1px solid #d6dbe4;
  background: #fff;
  color: #1f2937;
`;

const tabsCss = css`
  display: flex;
  gap: 0.4rem;
  margin-bottom: 1.6rem;
  border-bottom: 1px solid #d6dbe4;
  overflow-x: auto;
  scrollbar-width: none;
  button {
    appearance: none;
    border: 0;
    background: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    padding: 1rem 1.2rem 0.9rem;
    font: inherit;
    font-weight: 800;
    font-size: 1.35rem;
    color: #64748b;
    border-bottom: 3px solid transparent;
    white-space: nowrap;
  }
  button[aria-selected='true'] {
    color: #1f2937;
    border-bottom-color: #3d6fd1;
  }
`;

const cardCss = css`
  background: #fff;
  border: 1px solid #e1e6ee;
  border-radius: 12px;
  padding: 1.4rem 1.6rem;
  margin-bottom: 1.2rem;
  h3 {
    margin: 0 0 0.3rem;
    font-size: 1.55rem;
    font-weight: 800;
    display: flex;
    align-items: center;
    gap: 0.7rem;
  }
  h3 svg {
    color: #3d6fd1;
  }
  .spark-card__hint {
    margin: 0 0 1rem;
    color: #64748b;
    font-size: 1.25rem;
  }
  .spark-toggle-row {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.7rem 0;
    border-top: 1px solid #eef1f5;
    font-weight: 700;
    font-size: 1.35rem;
  }
  .spark-toggle-row span {
    flex: 1;
  }
  label {
    display: block;
    font-weight: 800;
    font-size: 1.2rem;
    color: #475569;
    margin: 0.8rem 0 0.35rem;
  }
  textarea {
    resize: vertical;
    min-height: 8rem;
  }
`;

const lockedCss = css`
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 1rem 1.2rem;
  border-radius: 10px;
  border: 1.5px dashed #d6dbe4;
  color: #64748b;
  font-weight: 700;
  font-size: 1.25rem;
  margin-bottom: 1.2rem;
`;

const rowCss = css`
  display: flex;
  gap: 0.8rem;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 1rem;
  .spark-row__status {
    font-size: 1.2rem;
    font-weight: 700;
  }
`;

const buttonCss = css`
  appearance: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 1.3rem;
  border-radius: 8px;
  border: 1px solid #2c5bb8;
  background: #3d6fd1;
  color: #fff;
  font: inherit;
  font-weight: 800;
  font-size: 1.25rem;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.25),
    0 2px 0 #24489a;
  &:active:not([disabled]) {
    transform: translateY(1px);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
  }
  &[disabled] {
    opacity: 0.5;
    cursor: not-allowed;
  }
  &[data-tone='quiet'] {
    background: #fff;
    color: #1f2937;
    border-color: #d6dbe4;
    box-shadow: 0 1px 0 #d6dbe4;
  }
  &[data-tone='danger'] {
    background: #fff;
    color: #be123c;
    border-color: #fecdd3;
    box-shadow: 0 1px 0 #fecdd3;
  }
`;

const swatchGridCss = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  button {
    appearance: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0.45rem 1.1rem 0.45rem 0.5rem;
    border-radius: 999px;
    border: 1px solid #d6dbe4;
    background: #fff;
    font: inherit;
    font-size: 1.25rem;
    font-weight: 700;
    color: #1f2937;
  }
  button i {
    width: 2.2rem;
    height: 2.2rem;
    border-radius: 50%;
    display: block;
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.2);
  }
  button[aria-pressed='true'] {
    border-color: #3d6fd1;
    box-shadow: 0 0 0 2px rgba(61, 111, 209, 0.35);
  }
  button[disabled] {
    cursor: not-allowed;
    opacity: 0.5;
  }
`;

const coverGridCss = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
  gap: 0.9rem;
  button {
    appearance: none;
    cursor: pointer;
    padding: 0;
    border-radius: 10px;
    border: 2px solid #e1e6ee;
    background: #fff;
    overflow: hidden;
    text-align: left;
    font: inherit;
    color: #1f2937;
  }
  button[aria-pressed='true'] {
    border-color: #3d6fd1;
    box-shadow: 0 0 0 2px rgba(61, 111, 209, 0.3);
  }
  button[disabled] {
    cursor: not-allowed;
    opacity: 0.55;
  }
  .spark-cover-thumb {
    position: relative;
    height: 6.4rem;
    background: #eef1f5;
    display: grid;
    place-items: center;
    color: #94a3b8;
  }
  .spark-cover-thumb__label {
    padding: 0.6rem 0.8rem;
    font-size: 1.2rem;
    font-weight: 800;
    line-height: 1.25;
  }
  .spark-cover-thumb__label small {
    display: block;
    font-weight: 600;
    color: #64748b;
    font-size: 1.05rem;
  }
`;

const listItemCss = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 0.6rem;
  align-items: center;
  margin-bottom: 0.6rem;
  select {
    height: 100%;
    border-radius: 9px;
    border: 1px solid #d6dbe4;
    padding: 0 0.6rem;
    font: inherit;
    font-size: 1.25rem;
    background: #fff;
  }
`;

const keeperGridCss = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr));
  gap: 0.8rem;
  .spark-keeper {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 0.9rem 1rem;
    border-radius: 10px;
    border: 1px solid #e1e6ee;
    background: #f8fafc;
    font-weight: 800;
    font-size: 1.3rem;
  }
  .spark-keeper[data-empty='true'] {
    border-style: dashed;
    background: transparent;
    color: #94a3b8;
    font-weight: 700;
  }
  .spark-keeper span {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

const rulesCss = css`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-top: 1.2rem;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
  }
  > div {
    border-radius: 10px;
    padding: 1.1rem 1.3rem;
    border: 1px solid;
  }
  h4 {
    margin: 0 0 0.5rem;
    font-size: 1.3rem;
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 1.25rem;
    color: #334155;
  }
  .spark-rules__can {
    background: #ecfdf3;
    border-color: #a7f3d0;
  }
  .spark-rules__can h4 {
    color: #15803d;
  }
  .spark-rules__never {
    background: #fff1f2;
    border-color: #fecdd3;
  }
  .spark-rules__never h4 {
    color: #be123c;
  }
`;

const errorTextCss = css`
  color: #be123c;
`;
const savedTextCss = css`
  color: #15803d;
`;

export default function SparkForumControls() {
  const forum = useSparkForum();
  const sparkForum = forum?.sparkForum;
  if (!forum || !sparkForum || !forum.controlsTab) return null;
  if (sparkForum.viewerRole === 'viewer') return null;
  return (
    <SparkDrawerShell
      label="Forum settings"
      onClose={forum.closeControls}
      surfaceClassName={surfaceCss}
      closeClassName={closeCss}
      grabberColor="#cbd5e1"
    >
      <ControlsContent sparkForum={sparkForum} tab={forum.controlsTab} />
    </SparkDrawerShell>
  );
}

function ControlsContent({
  sparkForum,
  tab
}: {
  sparkForum: SubjectSparkForumState;
  tab: SparkControlsTab;
}) {
  const forum = useSparkForum()!;
  const isOwner = sparkForum.viewerRole === 'owner';
  const tabs: Array<{ key: SparkControlsTab; label: string }> = [
    ...(isOwner
      ? [{ key: 'appearance' as const, label: 'Appearance' }]
      : []),
    { key: 'content', label: 'Forum Content' },
    { key: 'keepers', label: 'Keepers & Titles' }
  ];
  const activeTab = tabs.some((item) => item.key === tab) ? tab : tabs[0].key;
  return (
    <>
      <h2>Forum settings</h2>
      <p className="spark-controls__sub">
        {isOwner
          ? 'Everything here is opt-in. Changes save to the server before they show.'
          : 'As a Co-Keeper you can tend the prompt, poll, pins and titles.'}
      </p>
      <div className={tabsCss} role="tablist">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={activeTab === item.key}
            onClick={() => forum.openControls(item.key)}
          >
            {item.label}
          </button>
        ))}
        {isOwner && (
          <button
            type="button"
            role="tab"
            aria-selected={false}
            onClick={() => {
              forum.closeControls();
              forum.setTreeOpen(true);
            }}
          >
            <SparkForumIcon name="tree" />
            Spark Tree
          </button>
        )}
      </div>
      {activeTab === 'appearance' && <AppearanceTab sparkForum={sparkForum} />}
      {activeTab === 'content' && <ContentTab sparkForum={sparkForum} />}
      {activeTab === 'keepers' && <KeepersTab sparkForum={sparkForum} />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                          */
/* ------------------------------------------------------------------ */

function useSaver() {
  const forum = useSparkForum()!;
  const [status, setStatus] = useState<{ error?: string; saved?: boolean }>({});
  async function save(settings: SparkForumSettingsPatch, pendingKey: string) {
    setStatus({});
    const result = await forum.updateSettings(settings, pendingKey);
    setStatus(result.ok ? { saved: true } : { error: result.error });
    return result.ok;
  }
  return { save, status, setStatus, pending: forum.pending };
}

function SaveStatus({ status }: { status: { error?: string; saved?: boolean } }) {
  if (status.error) {
    return (
      <span className={`spark-row__status ${errorTextCss}`} role="alert">
        {status.error}
      </span>
    );
  }
  if (status.saved) {
    return <span className={`spark-row__status ${savedTextCss}`}>Saved</span>;
  }
  return null;
}

function SaveButton({
  pending,
  disabled,
  onClick,
  children = 'Save'
}: {
  pending: boolean;
  disabled?: boolean;
  onClick: () => void;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={buttonCss}
      disabled={pending || disabled}
      onClick={onClick}
    >
      {pending ? <SparkSpinner /> : null}
      {children}
    </button>
  );
}

function LockedRow({ perkId, label }: { perkId?: SparkForumPerkId; label?: string }) {
  return (
    <div className={lockedCss}>
      <SparkForumIcon name="lock" />
      {label ||
        (perkId
          ? `${SPARK_FORUM_PERK_BY_ID[perkId].name} · unlock it in the Spark Tree (Lv.${SPARK_FORUM_PERK_BY_ID[perkId].minLevel}+)`
          : '')}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Appearance                                                           */
/* ------------------------------------------------------------------ */

function AppearanceTab({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const forum = useSparkForum()!;
  const { save, status, pending } = useSaver();
  const availableThemes = getAvailableThemeKeys(sparkForum);
  const unlockedFeatures = getUnlockedFeatures(sparkForum);
  const blogUnlocked = isFeatureUnlocked('blogLayout', sparkForum);

  return (
    <>
      <div className={cardCss}>
        <h3>
          <SparkForumIcon name="eye" />
          Keep Plain or Customize
        </h3>
        <p className="spark-card__hint">
          Plain shows visitors the ordinary Subject. Your perks and settings stay
          saved either way.
        </p>
        <FeatureLikeRow
          label="Customize (show the mini-forum)"
          checked={!sparkForum.plainMode}
          pending={!!pending['plainMode']}
          onChange={(next) => save({ plainMode: !next }, 'plainMode')}
        />
        <SaveStatus status={status} />
      </div>

      <div className={cardCss}>
        <h3>
          <SparkForumIcon name="palette" />
          Theme
        </h3>
        <p className="spark-card__hint">
          Parchment and Woodland are free at Lv.10. Midnight, Arcade and Pastel
          come with Cozy Themes & Cover Art. Switch Theme ON below to show it.
        </p>
        <div className={swatchGridCss}>
          {SPARK_FORUM_THEMES.map((theme) => {
            const available = availableThemes.includes(theme.key);
            const isPending = !!pending[`theme:${theme.key}`];
            return (
              <button
                key={theme.key}
                type="button"
                aria-pressed={sparkForum.themeKey === theme.key}
                disabled={!available || isPending}
                title={available ? theme.name : 'Needs Cozy Themes & Cover Art'}
                onClick={() =>
                  save({ themeKey: theme.key }, `theme:${theme.key}`)
                }
              >
                <i style={{ background: theme.swatch }} />
                {theme.name}
                {isPending ? <SparkSpinner /> : null}
                {!available ? <SparkForumIcon name="lock" /> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className={cardCss}>
        <h3>
          <SparkForumIcon name="image" />
          Cover art
        </h3>
        <p className="spark-card__hint">
          Starter covers arrive at Lv.20, more at Lv.50 and Starlight at Lv.75.
        </p>
        <div className={coverGridCss}>
          {SPARK_FORUM_COVERS.map((cover) => {
            const available = isCoverAvailable(cover.key, sparkForum);
            const isPending = !!pending[`cover:${cover.key}`];
            return (
              <button
                key={cover.key}
                type="button"
                aria-pressed={sparkForum.coverKey === cover.key}
                disabled={!available || isPending}
                onClick={() =>
                  save({ coverKey: cover.key }, `cover:${cover.key}`)
                }
              >
                <div className="spark-cover-thumb">
                  {cover.key === 'none' ? (
                    <SparkForumIcon name="x" />
                  ) : (
                    <SparkForumCoverScene coverKey={cover.key} />
                  )}
                </div>
                <div className="spark-cover-thumb__label">
                  {isPending ? <SparkSpinner /> : null} {cover.name}
                  <small>
                    {available
                      ? cover.blurb
                      : getCoverRequirementLabel(cover.key)}
                  </small>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className={cardCss}>
        <h3>
          <SparkForumIcon name="layout" />
          Page layout
        </h3>
        <p className="spark-card__hint">
          Full-size blog page (Lv.35+) widens the Subject into an editorial page
          with a sidebar on desktop. Switch Full-size blog page ON below too.
        </p>
        <div className={swatchGridCss}>
          {(['standard', 'blog'] as const).map((mode) => {
            const isPending = !!pending[`layout:${mode}`];
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={sparkForum.layoutMode === mode}
                disabled={(mode === 'blog' && !blogUnlocked) || isPending}
                onClick={() => save({ layoutMode: mode }, `layout:${mode}`)}
              >
                {isPending ? <SparkSpinner /> : null}
                {mode === 'standard' ? 'Standard' : 'Full-size blog page'}
                {mode === 'blog' && !blogUnlocked ? (
                  <SparkForumIcon name="lock" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className={cardCss}>
        <h3>
          <SparkForumIcon name="wand" />
          Feature switches
        </h3>
        <p className="spark-card__hint">
          Every unlocked piece starts OFF. Visitors see only what is ON
          {sparkForum.plainMode ? ' — and only once Customize is on' : ''}.
        </p>
        {unlockedFeatures.map((feature) => (
          <FeatureToggleRow
            key={feature}
            feature={feature}
            checked={sparkForum.activeFeatures[feature] === true}
            pending={!!forum.pending[`feature:${feature}`]}
            onChange={(next) => handleToggle(feature, next)}
          />
        ))}
      </div>
    </>
  );

  function handleToggle(feature: SparkForumFeatureKey, next: boolean) {
    // Only the toggled key: the API merges activeFeatures, so rapid toggles
    // of different features never overwrite each other with a stale map.
    save({ activeFeatures: { [feature]: next } }, `feature:${feature}`);
  }
}

function FeatureLikeRow({
  label,
  checked,
  pending,
  onChange
}: {
  label: string;
  checked: boolean;
  pending: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="spark-toggle-row">
      <span>{label}</span>
      <SparkSwitch
        checked={checked}
        pending={pending}
        label={label}
        onChange={onChange}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Forum content                                                        */
/* ------------------------------------------------------------------ */

function ContentTab({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const isOwner = sparkForum.viewerRole === 'owner';
  const has = (perkId: SparkForumPerkId) =>
    sparkForum.unlockedPerks.includes(perkId);
  return (
    <>
      {has('guild_1') ? (
        <WeeklyPromptCard
          key={JSON.stringify(sparkForum.config.weeklyPrompt)}
          sparkForum={sparkForum}
        />
      ) : (
        <LockedRow perkId="guild_1" />
      )}
      {has('hearth_3') ? (
        <PollCard sparkForum={sparkForum} />
      ) : (
        <LockedRow perkId="hearth_3" />
      )}
      {isOwner &&
        (has('curator_3') ? (
          <CharterCard
            key={JSON.stringify(sparkForum.config.charter)}
            sparkForum={sparkForum}
          />
        ) : (
          <LockedRow perkId="curator_3" />
        ))}
      {isOwner &&
        (has('curator_2') ? (
          <FlairsCard
            key={JSON.stringify(sparkForum.config.flairs)}
            sparkForum={sparkForum}
          />
        ) : (
          <LockedRow perkId="curator_2" />
        ))}
      {isOwner &&
        (has('curator_5') ? (
          <SubBoardsCard
            key={JSON.stringify(sparkForum.config.subBoards)}
            sparkForum={sparkForum}
          />
        ) : (
          <LockedRow perkId="curator_5" />
        ))}
      {isOwner &&
        (has('hearth_4') ? (
          <TextSettingCard
            key={`g:${sparkForum.config.guestbookGreeting}`}
            title="Welcome guestbook"
            icon="book"
            hint="A short greeting every visitor sees."
            field="guestbookGreeting"
            initial={sparkForum.config.guestbookGreeting}
            maxLength={SPARK_FORUM_TEXT_LIMITS.guestbookGreeting}
          />
        ) : (
          <LockedRow perkId="hearth_4" />
        ))}
      {isOwner &&
        (sparkForum.level >= 35 ? (
          <TextSettingCard
            key={`a:${sparkForum.config.aboutBlurb}`}
            title="About this forum"
            icon="quote"
            hint="Shown in the blog page sidebar."
            field="aboutBlurb"
            initial={sparkForum.config.aboutBlurb}
            maxLength={SPARK_FORUM_TEXT_LIMITS.aboutBlurb}
          />
        ) : (
          <LockedRow label="About blurb · unlocks at Lv.35" />
        ))}
      {isOwner &&
        (has('guild_3') ? (
          <ShowcaseCard
            key={`s:${sparkForum.config.showcaseBuildId}`}
            sparkForum={sparkForum}
          />
        ) : (
          <LockedRow perkId="guild_3" />
        ))}
    </>
  );
}

function WeeklyPromptCard({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const { save, status, setStatus, pending } = useSaver();
  const [title, setTitle] = useState(sparkForum.config.weeklyPrompt?.title || '');
  const [body, setBody] = useState(sparkForum.config.weeklyPrompt?.body || '');
  const isPending = !!pending['weeklyPrompt'];
  return (
    <div className={cardCss}>
      <h3>
        <SparkForumIcon name="game" />
        Weekly challenge prompt
      </h3>
      <p className="spark-card__hint">A fresh creative prompt for the week.</p>
      <label htmlFor="spark-prompt-title">Prompt</label>
      <input
        id="spark-prompt-title"
        className={sparkInputCss}
        value={title}
        maxLength={SPARK_FORUM_TEXT_LIMITS.noticeTitle}
        onChange={(event) => {
          setStatus({});
          setTitle(event.target.value);
        }}
        placeholder="Draw your study buddy as a sea creature"
      />
      <label htmlFor="spark-prompt-body">Details (optional)</label>
      <textarea
        id="spark-prompt-body"
        className={sparkInputCss}
        value={body}
        maxLength={SPARK_FORUM_TEXT_LIMITS.noticeBody}
        onChange={(event) => {
          setStatus({});
          setBody(event.target.value);
        }}
      />
      <div className={rowCss}>
        <SaveButton
          pending={isPending}
          disabled={!title.trim()}
          onClick={() =>
            save(
              { weeklyPrompt: { title: title.trim(), body: body.trim() } },
              'weeklyPrompt'
            )
          }
        />
        {sparkForum.config.weeklyPrompt && (
          <button
            type="button"
            className={buttonCss}
            data-tone="danger"
            disabled={isPending}
            onClick={() => save({ weeklyPrompt: null }, 'weeklyPrompt')}
          >
            Clear prompt
          </button>
        )}
        <SaveStatus status={status} />
      </div>
    </div>
  );
}

function PollCard({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const forum = useSparkForum()!;
  const poll = sparkForum.activePoll;
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [status, setStatus] = useState<{ error?: string; saved?: boolean }>({});
  const filledOptions = options.map((option) => option.trim()).filter(Boolean);
  const canCreate =
    !!question.trim() &&
    filledOptions.length >= SPARK_FORUM_POLL_MIN_OPTIONS &&
    filledOptions.length <= SPARK_FORUM_POLL_MAX_OPTIONS;
  const createPending = !!forum.pending['poll:create'];
  const closePending = poll ? !!forum.pending[`poll:close:${poll.id}`] : false;
  return (
    <div className={cardCss}>
      <h3>
        <SparkForumIcon name="poll" />
        Header poll
      </h3>
      {poll && poll.isOpen ? (
        <>
          <p className="spark-card__hint">
            Live now · {poll.totalVotes} vote{poll.totalVotes === 1 ? '' : 's'}
          </p>
          <b style={{ fontSize: '1.45rem' }}>{poll.question}</b>
          <ul style={{ margin: '0.6rem 0 0', paddingLeft: '1.8rem' }}>
            {poll.options.map((option, index) => (
              <li key={index}>
                {option} · {getPollPercent(poll, index)}%
              </li>
            ))}
          </ul>
          <div className={rowCss}>
            <SaveButton
              pending={closePending}
              onClick={async () => {
                setStatus({});
                const result = await forum.closePoll(poll.id);
                setStatus(result.ok ? { saved: true } : { error: result.error });
              }}
            >
              Close poll
            </SaveButton>
            <SaveStatus status={status} />
          </div>
        </>
      ) : (
        <>
          <p className="spark-card__hint">
            Ask the forum something with {SPARK_FORUM_POLL_MIN_OPTIONS}–
            {SPARK_FORUM_POLL_MAX_OPTIONS} options.
            {poll ? ' Starting a new poll replaces the closed one.' : ''}
          </p>
          <label htmlFor="spark-poll-question">Question</label>
          <input
            id="spark-poll-question"
            className={sparkInputCss}
            value={question}
            maxLength={SPARK_FORUM_TEXT_LIMITS.pollQuestion}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <label>Options</label>
          {options.map((option, index) => (
            <div key={index} className={listItemCss}>
              <input
                className={sparkInputCss}
                value={option}
                maxLength={SPARK_FORUM_TEXT_LIMITS.pollOption}
                aria-label={`Option ${index + 1}`}
                onChange={(event) =>
                  setOptions(
                    options.map((value, i) =>
                      i === index ? event.target.value : value
                    )
                  )
                }
              />
              <span />
              <button
                type="button"
                className={buttonCss}
                data-tone="quiet"
                aria-label={`Remove option ${index + 1}`}
                disabled={options.length <= SPARK_FORUM_POLL_MIN_OPTIONS}
                onClick={() => setOptions(options.filter((_, i) => i !== index))}
              >
                <SparkForumIcon name="x" />
              </button>
            </div>
          ))}
          <div className={rowCss}>
            <button
              type="button"
              className={buttonCss}
              data-tone="quiet"
              disabled={options.length >= SPARK_FORUM_POLL_MAX_OPTIONS}
              onClick={() => setOptions([...options, ''])}
            >
              Add option
            </button>
            <SaveButton
              pending={createPending}
              disabled={!canCreate}
              onClick={async () => {
                setStatus({});
                const result = await forum.createPoll(question, filledOptions);
                if (result.ok) {
                  setQuestion('');
                  setOptions(['', '']);
                  setStatus({ saved: true });
                } else {
                  setStatus({ error: result.error });
                }
              }}
            >
              Start poll
            </SaveButton>
            <SaveStatus status={status} />
          </div>
        </>
      )}
    </div>
  );
}

function CharterCard({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const { save, status, setStatus, pending } = useSaver();
  const [title, setTitle] = useState(sparkForum.config.charter?.title || '');
  const [body, setBody] = useState(sparkForum.config.charter?.body || '');
  const isPending = !!pending['charter'];
  return (
    <div className={cardCss}>
      <h3>
        <SparkForumIcon name="scroll" />
        Forum charter
      </h3>
      <p className="spark-card__hint">
        House guidelines on a sticky notice board. One rule per line.
      </p>
      <label htmlFor="spark-charter-title">Title (optional)</label>
      <input
        id="spark-charter-title"
        className={sparkInputCss}
        value={title}
        maxLength={SPARK_FORUM_TEXT_LIMITS.noticeTitle}
        onChange={(event) => {
          setStatus({});
          setTitle(event.target.value);
        }}
        placeholder="Welcome, fellow keepers"
      />
      <label htmlFor="spark-charter-body">Guidelines</label>
      <textarea
        id="spark-charter-body"
        className={sparkInputCss}
        value={body}
        maxLength={SPARK_FORUM_TEXT_LIMITS.noticeBody}
        onChange={(event) => {
          setStatus({});
          setBody(event.target.value);
        }}
        placeholder={'Be kind.\nCredit other people’s art and ideas.'}
      />
      <div className={rowCss}>
        <SaveButton
          pending={isPending}
          disabled={!title.trim() && !body.trim()}
          onClick={() =>
            // Title-only or guidelines-only both save. The API requires a
            // title, so guidelines alone go under the default heading.
            save(
              {
                charter: {
                  title: title.trim() || SPARK_FORUM_DEFAULT_CHARTER_TITLE,
                  body: body.trim()
                }
              },
              'charter'
            )
          }
        />
        {sparkForum.config.charter && (
          <button
            type="button"
            className={buttonCss}
            data-tone="danger"
            disabled={isPending}
            onClick={() => save({ charter: null }, 'charter')}
          >
            Remove charter
          </button>
        )}
        <SaveStatus status={status} />
      </div>
    </div>
  );
}

function FlairsCard({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const { save, status, setStatus, pending } = useSaver();
  const [flairs, setFlairs] = useState<SparkForumFlair[]>(
    sparkForum.config.flairs
  );
  const isPending = !!pending['flairs'];
  // Any label works (Korean included); ids are assigned on save.
  const valid = flairs.every((flair) => !!flair.label.trim());
  return (
    <div className={cardCss}>
      <h3>
        <SparkForumIcon name="tag" />
        Topic flairs
      </h3>
      <p className="spark-card__hint">
        Up to {SPARK_FORUM_MAX_FLAIRS} tags members can pick for their replies.
      </p>
      {flairs.map((flair, index) => (
        <div key={index} className={listItemCss}>
          <input
            className={sparkInputCss}
            value={flair.label}
            maxLength={SPARK_FORUM_TEXT_LIMITS.flairLabel}
            aria-label={`Flair ${index + 1} name`}
            onChange={(event) => {
              setStatus({});
              update(index, { label: event.target.value });
            }}
          />
          <select
            value={flair.color}
            aria-label={`Flair ${index + 1} color`}
            style={{ color: SPARK_FORUM_FLAIR_COLORS[flair.color as keyof typeof SPARK_FORUM_FLAIR_COLORS] }}
            onChange={(event) => {
              setStatus({});
              update(index, { color: event.target.value });
            }}
          >
            {Object.keys(SPARK_FORUM_FLAIR_COLORS).map((color) => (
              <option key={color} value={color}>
                {color}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={buttonCss}
            data-tone="quiet"
            aria-label={`Remove flair ${index + 1}`}
            onClick={() => {
              setStatus({});
              setFlairs(flairs.filter((_, i) => i !== index));
            }}
          >
            <SparkForumIcon name="x" />
          </button>
        </div>
      ))}
      <div className={rowCss}>
        <button
          type="button"
          className={buttonCss}
          data-tone="quiet"
          disabled={flairs.length >= SPARK_FORUM_MAX_FLAIRS}
          onClick={() =>
            setFlairs([...flairs, { id: '', label: '', color: 'sky' }])
          }
        >
          Add flair
        </button>
        <SaveButton
          pending={isPending}
          disabled={!valid}
          onClick={() =>
            save(
              {
                flairs: assignSparkSlugIds(
                  flairs.map((flair) => ({
                    id: flair.id,
                    label: flair.label.trim(),
                    color: flair.color
                  })),
                  'flair'
                )
              },
              'flairs'
            )
          }
        />
        <SaveStatus status={status} />
      </div>
    </div>
  );

  function update(index: number, patch: Partial<SparkForumFlair>) {
    setFlairs(flairs.map((flair, i) => (i === index ? { ...flair, ...patch } : flair)));
  }
}

function SubBoardsCard({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const { save, status, setStatus, pending } = useSaver();
  const [boards, setBoards] = useState<SparkForumSubBoard[]>(
    sparkForum.config.subBoards
  );
  const isPending = !!pending['subBoards'];
  const valid = boards.every((board) => !!board.label.trim());
  return (
    <div className={cardCss}>
      <h3>
        <SparkForumIcon name="folders" />
        Chapters
      </h3>
      <p className="spark-card__hint">
        Up to {SPARK_FORUM_MAX_SUB_BOARDS} named chapters that filter the thread.
      </p>
      {boards.map((board, index) => (
        <div key={index} style={{ marginBottom: '0.8rem' }}>
          <div className={listItemCss}>
            <input
              className={sparkInputCss}
              value={board.label}
              maxLength={SPARK_FORUM_TEXT_LIMITS.subBoardLabel}
              aria-label={`Chapter ${index + 1} name`}
              onChange={(event) => {
                setStatus({});
                update(index, { label: event.target.value });
              }}
            />
            <span />
            <button
              type="button"
              className={buttonCss}
              data-tone="quiet"
              aria-label={`Remove chapter ${index + 1}`}
              onClick={() => {
                setStatus({});
                setBoards(boards.filter((_, i) => i !== index));
              }}
            >
              <SparkForumIcon name="x" />
            </button>
          </div>
          <input
            className={sparkInputCss}
            value={board.description || ''}
            maxLength={SPARK_FORUM_TEXT_LIMITS.subBoardDescription}
            placeholder="Short description (optional)"
            aria-label={`Chapter ${index + 1} description`}
            onChange={(event) => {
              setStatus({});
              update(index, { description: event.target.value });
            }}
          />
        </div>
      ))}
      <div className={rowCss}>
        <button
          type="button"
          className={buttonCss}
          data-tone="quiet"
          disabled={boards.length >= SPARK_FORUM_MAX_SUB_BOARDS}
          onClick={() => setBoards([...boards, { id: '', label: '', description: '' }])}
        >
          Add chapter
        </button>
        <SaveButton
          pending={isPending}
          disabled={!valid}
          onClick={() =>
            save(
              {
                subBoards: assignSparkSlugIds(
                  boards.map((board) => ({
                    id: board.id,
                    label: board.label.trim(),
                    description: (board.description || '').trim()
                  })),
                  'board'
                )
              },
              'subBoards'
            )
          }
        />
        <SaveStatus status={status} />
      </div>
    </div>
  );

  function update(index: number, patch: Partial<SparkForumSubBoard>) {
    setBoards(boards.map((board, i) => (i === index ? { ...board, ...patch } : board)));
  }
}

function TextSettingCard({
  title,
  icon,
  hint,
  field,
  initial,
  maxLength
}: {
  title: string;
  icon: 'book' | 'quote';
  hint: string;
  field: 'guestbookGreeting' | 'aboutBlurb';
  initial: string;
  maxLength: number;
}) {
  const { save, status, setStatus, pending } = useSaver();
  const [value, setValue] = useState(initial);
  return (
    <div className={cardCss}>
      <h3>
        <SparkForumIcon name={icon} />
        {title}
      </h3>
      <p className="spark-card__hint">{hint}</p>
      <textarea
        className={sparkInputCss}
        value={value}
        maxLength={maxLength}
        aria-label={title}
        onChange={(event) => {
          setStatus({});
          setValue(event.target.value);
        }}
      />
      <div className={rowCss}>
        <SaveButton
          pending={!!pending[field]}
          disabled={value.trim() === initial.trim()}
          onClick={() => save({ [field]: value.trim() }, field)}
        />
        <SaveStatus status={status} />
      </div>
    </div>
  );
}

function ShowcaseCard({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const { save, status, setStatus, pending } = useSaver();
  const [value, setValue] = useState(
    sparkForum.config.showcaseBuildId ? String(sparkForum.config.showcaseBuildId) : ''
  );
  const buildId = Number(value.replace(/[^0-9]/g, ''));
  return (
    <div className={cardCss}>
      <h3>
        <SparkForumIcon name="image" />
        Showcase shelf
      </h3>
      <p className="spark-card__hint">
        The app number of one published public Lumine app (from its /app/ link).
        {sparkForum.showcaseBuild ? ` Now showing: ${sparkForum.showcaseBuild.title}.` : ''}
      </p>
      <input
        className={sparkInputCss}
        inputMode="numeric"
        value={value}
        placeholder="e.g. 2206"
        aria-label="Showcase app number"
        onChange={(event) => {
          setStatus({});
          setValue(event.target.value);
        }}
      />
      <div className={rowCss}>
        <SaveButton
          pending={!!pending['showcaseBuildId']}
          disabled={!(buildId > 0)}
          onClick={() => save({ showcaseBuildId: buildId }, 'showcaseBuildId')}
        />
        {sparkForum.config.showcaseBuildId && (
          <button
            type="button"
            className={buttonCss}
            data-tone="danger"
            disabled={!!pending['showcaseBuildId']}
            onClick={() => save({ showcaseBuildId: null }, 'showcaseBuildId')}
          >
            Clear shelf
          </button>
        )}
        <SaveStatus status={status} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Keepers & titles                                                     */
/* ------------------------------------------------------------------ */

function KeepersTab({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const forum = useSparkForum()!;
  const isOwner = sparkForum.viewerRole === 'owner';
  const [username, setUsername] = useState('');
  const [status, setStatus] = useState<{ error?: string; saved?: boolean }>({});
  const slots = sparkForum.maxCoKeepers;
  const full = sparkForum.coKeepers.length >= slots;
  const knownNames: Record<string, string> = {};
  for (const keeper of sparkForum.coKeepers) {
    knownNames[String(keeper.userId)] = keeper.username;
  }
  for (const regular of sparkForum.chronicle?.topRegulars || []) {
    knownNames[String(regular.userId)] = regular.username;
  }
  const titles = Object.entries(sparkForum.memberTitles);
  const nextSlotLevel =
    slots >= 4 ? null : slots >= 2 ? 80 : slots >= 1 ? 50 : 25;

  return (
    <>
      <div className={cardCss}>
        <h3>
          <SparkForumIcon name="shield" />
          Co-Keepers
          <span style={{ marginLeft: 'auto', fontSize: '1.2rem', color: '#64748b' }}>
            {sparkForum.coKeepers.length} / {slots} slots
          </span>
        </h3>
        <p className="spark-card__hint">
          Slots come with the level: 1 at Lv.25, 2 at Lv.50, 4 at Lv.80.
          {nextSlotLevel
            ? ` Next slot at Lv.${nextSlotLevel} (${getMaxCoKeepersForLevel(nextSlotLevel)} total).`
            : ''}
        </p>
        {slots > 0 && (
          <div className={keeperGridCss}>
            {sparkForum.coKeepers.map((keeper) => {
              const removing = !!forum.pending[`coKeeper:remove:${keeper.userId}`];
              return (
                <div key={keeper.userId} className="spark-keeper">
                  <SparkForumIcon name="shield" />
                  <span>
                    <UsernameText
                      plain
                      user={{ id: keeper.userId, username: keeper.username }}
                    />
                  </span>
                  {isOwner && (
                    <button
                      type="button"
                      className={buttonCss}
                      data-tone="danger"
                      disabled={removing}
                      aria-label={`Remove ${keeper.username} as Co-Keeper`}
                      onClick={async () => {
                        setStatus({});
                        const result = await forum.removeCoKeeper(keeper.userId);
                        if (result.error) setStatus({ error: result.error });
                      }}
                    >
                      {removing ? <SparkSpinner /> : <SparkForumIcon name="x" />}
                    </button>
                  )}
                </div>
              );
            })}
            {Array.from({
              length: Math.max(0, slots - sparkForum.coKeepers.length)
            }).map((_, index) => (
              <div key={`empty${index}`} className="spark-keeper" data-empty="true">
                <SparkForumIcon name="users" />
                <span>Open slot</span>
              </div>
            ))}
          </div>
        )}
        {isOwner && slots > 0 && (
          <div className={rowCss}>
            <input
              className={sparkInputCss}
              style={{ flex: 1, minWidth: '16rem' }}
              value={username}
              placeholder="Username"
              aria-label="Co-Keeper username"
              disabled={full}
              onChange={(event) => {
                setStatus({});
                setUsername(event.target.value);
              }}
            />
            <SaveButton
              pending={!!forum.pending['coKeeper:add']}
              disabled={full || !username.trim()}
              onClick={async () => {
                setStatus({});
                const result = await forum.addCoKeeper(username);
                if (result.ok) {
                  setUsername('');
                  setStatus({ saved: true });
                } else {
                  setStatus({ error: result.error });
                }
              }}
            >
              Appoint
            </SaveButton>
            <SaveStatus status={status} />
          </div>
        )}
        {!isOwner && <SaveStatus status={status} />}
        <div className={rulesCss}>
          <div className="spark-rules__can">
            <h4>
              <SparkForumIcon name="check" />
              Co-Keepers can
            </h4>
            <ul>
              <li>Pin replies and pick Reply of the Week</li>
              <li>Tag flairs and chapters</li>
              <li>Update the weekly prompt and polls</li>
              <li>Give Regulars’ titles</li>
              <li>Gently tuck off-topic replies (anyone can still tap to read)</li>
            </ul>
          </div>
          <div className="spark-rules__never">
            <h4>
              <SparkForumIcon name="x" />
              Co-Keepers never
            </h4>
            <ul>
              <li>Delete anyone’s writing</li>
              <li>Ban or block members</li>
              <li>Tuck a reply a higher-level member recommended</li>
              <li>Change the theme, charter or Spark Tree</li>
            </ul>
          </div>
        </div>
      </div>

      {sparkForum.unlockedPerks.includes('hearth_2') ? (
        <div className={cardCss}>
          <h3>
            <SparkForumIcon name="quill" />
            Regulars’ titles
          </h3>
          <p className="spark-card__hint">
            Give a title from any reply’s Keeper menu. Titles only show inside
            this Subject.
          </p>
          {titles.length === 0 ? (
            <p className="spark-card__hint" style={{ marginBottom: 0 }}>
              No titles yet.
            </p>
          ) : (
            titles.map(([memberId, title]) => (
              <TitleRow
                key={`${memberId}:${title}`}
                userId={Number(memberId)}
                name={knownNames[memberId] || `Member #${memberId}`}
                title={title}
              />
            ))
          )}
        </div>
      ) : (
        <LockedRow perkId="hearth_2" />
      )}
    </>
  );
}

function TitleRow({
  userId,
  name,
  title
}: {
  userId: number;
  name: string;
  title: string;
}) {
  const forum = useSparkForum()!;
  const [value, setValue] = useState(title);
  const [error, setError] = useState('');
  const pending = !!forum.pending[`title:${userId}`];
  return (
    <div className={listItemCss}>
      <input
        className={sparkInputCss}
        value={value}
        maxLength={SPARK_FORUM_TEXT_LIMITS.memberTitle}
        aria-label={`Title for ${name}`}
        onChange={(event) => {
          setError('');
          setValue(event.target.value);
        }}
      />
      <SaveButton
        pending={pending}
        disabled={value.trim() === title}
        onClick={() => handleSave(value)}
      >
        {name}: Save
      </SaveButton>
      <button
        type="button"
        className={buttonCss}
        data-tone="danger"
        disabled={pending}
        aria-label={`Remove ${name}'s title`}
        onClick={() => handleSave('')}
      >
        <SparkForumIcon name="x" />
      </button>
      {error ? (
        <span className={errorTextCss} style={{ gridColumn: '1 / -1' }} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );

  async function handleSave(next: string) {
    setError('');
    const result = await forum.updateMemberTitle(userId, next);
    if (result.error) setError(result.error);
  }
}
