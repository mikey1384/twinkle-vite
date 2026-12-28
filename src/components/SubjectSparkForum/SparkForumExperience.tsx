import React, { useEffect, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { Link, useNavigate } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import ProfilePic from '~/components/ProfilePic';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { useContentState } from '~/helpers/hooks';
import {
  SUBJECT_SPARK_TIERS,
  getSubjectSparkTier
} from '~/components/SubjectPrestigeBadge';
import {
  SPARK_FORUM_THEME_BY_KEY,
  SPARK_FORUM_TUCKED_EXCERPT,
  canManageSparkForum,
  getCommentMeta,
  getFlairColor,
  getPollPercent,
  hasSovereignAccent,
  isFeatureVisible,
  isSparkForumActive,
  resolveCoverKey,
  resolveThemeKey,
  shouldUseBlogLayout,
  type SparkForumPoll,
  type SubjectSparkForumState
} from '~/helpers/subjectSparkForum';
import SparkForumCoverArt from './SparkForumCoverArt';
import SparkForumControls from './SparkForumControls';
import SparkForumIcon, { SparkSpinner } from './SparkForumIcon';
import SparkTreeDrawer from './SparkTreeDrawer';
import {
  SparkForumProvider,
  useSparkForum,
  type SparkForumTab
} from './SparkForumContext';
import {
  getSparkThemeVars,
  sparkEyebrowCss,
  sparkPanelCss,
  sparkPanelHeadCss
} from './sparkForumStyles';

/* ------------------------------------------------------------------ */
/* Page frame                                                           */
/* ------------------------------------------------------------------ */

const wideSectionCss = css`
  width: min(120rem, 94%);
  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
  }
`;

const surfaceCss = css`
  margin-top: 1rem;
  padding: 1.2rem;
  border-radius: calc(var(--sf-radius) + 4px);
  background: var(--sf-bg);
  color: var(--sf-ink);
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  &[data-theme='plain'] {
    padding: 0;
    background: transparent;
  }
  @media (max-width: ${mobileMaxWidth}) {
    margin-top: 0;
    padding: 0.8rem 0.6rem;
    border-radius: 0;
  }
`;

const blogGridCss = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 30rem;
  gap: 2.4rem;
  align-items: start;
  @media (max-width: 940px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.4rem;
  }
`;

const mainColCss = css`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  min-width: 0;
`;

const sideColCss = css`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  position: sticky;
  top: 7rem;
  @media (max-width: 940px) {
    position: static;
  }
`;

// The Subject page body. The children (the ContentPanel) always sit at the
// same tree position so the thread never remounts when the forum loads or
// the owner flips a switch. Lv.0-9 and plain-mode Subjects render only the
// bare wrappers: no styles, no extra content.
export default function SubjectSparkForumPage({
  subjectId,
  sectionClassName,
  children
}: {
  subjectId: number;
  sectionClassName: string;
  children: React.ReactNode;
}) {
  return (
    <SparkForumProvider subjectId={subjectId}>
      <SparkForumLayout sectionClassName={sectionClassName}>
        {children}
      </SparkForumLayout>
    </SparkForumProvider>
  );
}

function SparkForumLayout({
  sectionClassName,
  children
}: {
  sectionClassName: string;
  children: React.ReactNode;
}) {
  const forum = useSparkForum();
  const sparkForum = forum?.sparkForum || null;
  const active = isSparkForumActive(sparkForum);
  const blog = active && shouldUseBlogLayout(sparkForum);
  const themeKey = resolveThemeKey(sparkForum);
  const tab: SparkForumTab = active ? forum?.activeTab || 'thread' : 'thread';
  const threadHidden =
    active &&
    ((tab === 'hallOfFame' && isFeatureVisible(sparkForum, 'hallOfFame')) ||
      (tab === 'chronicle' && isFeatureVisible(sparkForum, 'chronicle')));

  return (
    <section className={cx(sectionClassName, blog && wideSectionCss)}>
      <div
        className={active ? surfaceCss : undefined}
        data-theme={active ? themeKey : undefined}
        style={active ? getSparkThemeVars(themeKey) : undefined}
      >
        {active && sparkForum ? <ForumHeader sparkForum={sparkForum} /> : null}
        <div className={blog ? blogGridCss : undefined}>
          <div className={active ? mainColCss : undefined}>
            {active && sparkForum ? (
              <AboveThread sparkForum={sparkForum} blog={blog} />
            ) : null}
            <div style={threadHidden ? { display: 'none' } : undefined}>
              {children}
            </div>
            {threadHidden && sparkForum && tab === 'hallOfFame' ? (
              <HallOfFame sparkForum={sparkForum} />
            ) : null}
            {threadHidden && sparkForum && tab === 'chronicle' ? (
              <Chronicle sparkForum={sparkForum} />
            ) : null}
          </div>
          {blog && sparkForum ? <Sidebar sparkForum={sparkForum} /> : null}
        </div>
      </div>
      <SparkTreeDrawer />
      <SparkForumControls />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Header: cover, accent strip, sovereign ribbon                        */
/* ------------------------------------------------------------------ */

const headerCss = css`
  border-radius: var(--sf-radius);
  overflow: hidden;
  border: 1px solid var(--sf-line);
  background: var(--sf-paper);
  box-shadow: var(--sf-shadow);
  .spark-header__strip {
    height: 5px;
    background: var(--sf-accent-strip);
  }
  .spark-header__bar {
    display: flex;
    align-items: center;
    gap: 0.6rem 1rem;
    flex-wrap: wrap;
    padding: 0.8rem 1.4rem;
    font-size: 1.2rem;
    font-weight: 700;
    color: var(--sf-muted);
  }
  .spark-header__seal {
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--sf-accent);
    color: var(--sf-accent-ink);
  }
  .spark-header__seal svg {
    width: 1.2rem;
    height: 1.2rem;
    stroke-width: 2.2;
  }
  .spark-header__bar b {
    color: var(--sf-ink);
    font-family: var(--sf-head-font);
  }
  .spark-header__ribbon {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.3rem 1.1rem;
    border-radius: 999px;
    font-size: 1.05rem;
    font-weight: 900;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #fef9c3;
    background: #1e2438;
    border: 1px solid #eab308;
  }
  .spark-header__ribbon svg {
    color: #eab308;
  }
`;

function ForumHeader({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const coverKey = resolveCoverKey(sparkForum);
  const themeKey = resolveThemeKey(sparkForum);
  const sovereign = isFeatureVisible(sparkForum, 'sovereignCrest');
  const themed = themeKey !== 'plain';
  if (coverKey === 'none' && !themed && !sovereign) return null;
  const tier = getSubjectSparkTier(sparkForum.level);
  return (
    <div className={headerCss}>
      {coverKey !== 'none' ? (
        <SparkForumCoverArt
          coverKey={coverKey}
          prism={hasSovereignAccent(sparkForum)}
          size={shouldUseBlogLayout(sparkForum) ? 'hero' : 'band'}
        />
      ) : (
        <div className="spark-header__strip" />
      )}
      <div className="spark-header__bar">
        <span className="spark-header__seal">
          <SparkForumIcon name="sparkle" />
        </span>
        <b>Mini-forum</b>
        <span aria-hidden="true">·</span>
        <span>
          Spark Lv.{sparkForum.level}
          {tier.tierName ? ` ${tier.tierName}` : ''}
        </span>
        {themed ? (
          <>
            <span aria-hidden="true">·</span>
            <span>{SPARK_FORUM_THEME_BY_KEY[themeKey].name}</span>
          </>
        ) : null}
        {sovereign ? (
          <span className="spark-header__ribbon">
            <SparkForumIcon name="crown" />
            Sovereign Forum
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Above the thread                                                     */
/* ------------------------------------------------------------------ */

function AboveThread({
  sparkForum,
  blog
}: {
  sparkForum: SubjectSparkForumState;
  blog: boolean;
}) {
  const forum = useSparkForum()!;
  const { config } = sparkForum;
  const showCharter = isFeatureVisible(sparkForum, 'charter') && !!config.charter;
  const showPoll = isFeatureVisible(sparkForum, 'poll') && !!sparkForum.activePoll;
  const showPrompt =
    isFeatureVisible(sparkForum, 'weeklyPrompt') && !!config.weeklyPrompt;
  const showGuestbook =
    !blog &&
    isFeatureVisible(sparkForum, 'guestbook') &&
    !!config.guestbookGreeting.trim();
  const showPins =
    isFeatureVisible(sparkForum, 'pinboard') && config.pinnedCommentIds.length > 0;
  const showRotw =
    isFeatureVisible(sparkForum, 'replyOfTheWeek') &&
    !!config.replyOfTheWeekCommentId;
  const showShowcase =
    !blog && isFeatureVisible(sparkForum, 'showcase') && !!sparkForum.showcaseBuild;
  const tabs = getTabs(sparkForum);
  const threadTab = forum.activeTab === 'thread' || tabs.length <= 1;

  return (
    <>
      {showGuestbook && <Guestbook sparkForum={sparkForum} />}
      {showCharter && config.charter && <Charter charter={config.charter} />}
      {showPrompt && config.weeklyPrompt && (
        <WeeklyPrompt prompt={config.weeklyPrompt} />
      )}
      {showPoll && sparkForum.activePoll && (
        <HeaderPoll poll={sparkForum.activePoll} sparkForum={sparkForum} />
      )}
      {showShowcase && sparkForum.showcaseBuild && (
        <ShowcaseShelf build={sparkForum.showcaseBuild} />
      )}
      {tabs.length > 1 && <ForumTabs tabs={tabs} />}
      {threadTab && (showPins || showRotw) && (
        <HighlightBar sparkForum={sparkForum} showPins={showPins} showRotw={showRotw} />
      )}
      {threadTab && <ThreadFilters sparkForum={sparkForum} />}
    </>
  );
}

function getTabs(sparkForum: SubjectSparkForumState) {
  const list: Array<{
    key: SparkForumTab;
    label: string;
    icon: 'quote' | 'medal' | 'timeline';
  }> = [{ key: 'thread', label: 'Thread', icon: 'quote' }];
  if (isFeatureVisible(sparkForum, 'hallOfFame')) {
    list.push({ key: 'hallOfFame', label: 'Hall of Fame', icon: 'medal' });
  }
  if (isFeatureVisible(sparkForum, 'chronicle')) {
    list.push({ key: 'chronicle', label: 'Chronicle', icon: 'timeline' });
  }
  return list;
}

const tabsCss = css`
  display: flex;
  gap: 0.2rem;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 0 0.6rem;
  border-radius: var(--sf-radius);
  background: var(--sf-paper);
  border: 1px solid var(--sf-line);
  box-shadow: var(--sf-shadow);
  button {
    appearance: none;
    border: 0;
    background: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    padding: 1.1rem 1.2rem 0.95rem;
    font: inherit;
    font-family: var(--sf-head-font);
    font-weight: 800;
    font-size: 1.35rem;
    color: var(--sf-muted);
    border-bottom: 3px solid transparent;
    white-space: nowrap;
  }
  button:hover {
    color: var(--sf-ink);
  }
  button[aria-selected='true'] {
    color: var(--sf-ink);
    border-bottom-color: var(--sf-accent);
  }
  svg {
    width: 1.5rem;
    height: 1.5rem;
  }
`;

function ForumTabs({
  tabs
}: {
  tabs: Array<{ key: SparkForumTab; label: string; icon: 'quote' | 'medal' | 'timeline' }>;
}) {
  const forum = useSparkForum()!;
  return (
    <div className={tabsCss} role="tablist" aria-label="Forum sections">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={forum.activeTab === tab.key}
          onClick={() => forum.setActiveTab(tab.key)}
        >
          <SparkForumIcon name={tab.icon} />
          {tab.label}
        </button>
      ))}
    </div>
  );
}

const charterCss = css`
  border: 1.5px dashed var(--sf-accent);
  background: var(--sf-paper-2);
  .spark-charter__seal {
    position: absolute;
    right: 1.6rem;
    top: -1rem;
    width: 4.4rem;
    height: 4.4rem;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: #b8392e;
    color: #fff3e6;
    box-shadow:
      0 2px 0 #7a1f18,
      0 4px 10px rgba(0, 0, 0, 0.2);
    transform: rotate(-12deg);
  }
  .spark-charter__seal svg {
    width: 2rem;
    height: 2rem;
  }
  h3 {
    margin: 0 4.4rem 0.6rem 0;
    font-size: 1.85rem;
    font-family: var(--sf-head-font);
    color: var(--sf-ink);
  }
  ol {
    margin: 0;
    padding-left: 2rem;
    font-size: 1.4rem;
    line-height: 2.3rem;
    color: var(--sf-ink-2);
  }
  p {
    margin: 0;
    font-size: 1.4rem;
    color: var(--sf-ink-2);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
`;

function Charter({ charter }: { charter: { title: string; body: string } }) {
  const lines = charter.body
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  return (
    <section className={cx(sparkPanelCss, charterCss)} aria-label="Forum charter">
      <span className="spark-charter__seal" aria-hidden="true">
        <SparkForumIcon name="scroll" />
      </span>
      <h3>{charter.title}</h3>
      {lines.length > 1 ? (
        <ol>
          {lines.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ol>
      ) : (
        <p>{charter.body}</p>
      )}
    </section>
  );
}

const promptCss = css`
  display: flex;
  gap: 1.4rem;
  align-items: center;
  .spark-prompt__icon {
    width: 4.4rem;
    height: 4.4rem;
    border-radius: 12px;
    display: grid;
    place-items: center;
    background: #7c4dc4;
    color: #fff;
    flex-shrink: 0;
    transform: rotate(-4deg);
    box-shadow: 0 3px 0 #4b1f8f;
  }
  .spark-prompt__icon svg {
    width: 2.2rem;
    height: 2.2rem;
  }
  h4 {
    margin: 0;
    color: #7c4dc4;
  }
  p {
    margin: 0.1rem 0 0;
    font-size: 1.55rem;
    font-weight: 700;
    color: var(--sf-ink);
    font-family: var(--sf-head-font);
    overflow-wrap: anywhere;
  }
  small {
    display: block;
    margin-top: 0.2rem;
    color: var(--sf-ink-2);
    font-size: 1.3rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  [data-theme='midnight'] &,
  [data-theme='arcade'] & {
    h4 {
      color: #c4b5fd;
    }
  }
`;

function WeeklyPrompt({
  prompt
}: {
  prompt: { title: string; body: string; updatedAt: number };
}) {
  return (
    <section className={cx(sparkPanelCss, promptCss)} aria-label="Weekly challenge">
      <span className="spark-prompt__icon" aria-hidden="true">
        <SparkForumIcon name="game" />
      </span>
      <div style={{ minWidth: 0 }}>
        <h4 className={sparkEyebrowCss}>
          Weekly challenge{prompt.updatedAt ? ` · ${formatShortDate(prompt.updatedAt)}` : ''}
        </h4>
        <p>{prompt.title}</p>
        {prompt.body ? <small>{prompt.body}</small> : null}
      </div>
    </section>
  );
}

const pollCss = css`
  h3 {
    margin: 0 0 1rem;
    font-size: 1.8rem;
    line-height: 1.3;
    font-family: var(--sf-head-font);
    color: var(--sf-ink);
    overflow-wrap: anywhere;
  }
  .spark-poll__options {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
  .spark-poll__option {
    appearance: none;
    cursor: pointer;
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    gap: 1rem;
    width: 100%;
    text-align: left;
    padding: 1rem 1.2rem;
    border-radius: 10px;
    border: 1px solid var(--sf-line);
    background: var(--sf-paper-2);
    color: var(--sf-ink);
    font: inherit;
    font-weight: 700;
    font-size: 1.4rem;
    transition:
      border-color 0.2s,
      transform 0.1s;
  }
  .spark-poll__option:hover:not([disabled]) {
    border-color: var(--sf-accent);
  }
  .spark-poll__option:active:not([disabled]) {
    transform: translateY(1px);
  }
  .spark-poll__option[disabled] {
    cursor: default;
  }
  .spark-poll__fill {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--sf-accent);
    opacity: 0.16;
    transition: width 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .spark-poll__option > *:not(.spark-poll__fill) {
    position: relative;
  }
  .spark-poll__mark {
    width: 2.2rem;
    height: 2.2rem;
    border-radius: 50%;
    border: 2px solid var(--sf-line);
    display: grid;
    place-items: center;
    flex-shrink: 0;
    background: var(--sf-paper);
  }
  .spark-poll__mark svg {
    width: 1.3rem;
    height: 1.3rem;
    stroke-width: 2.6;
  }
  .spark-poll__option[data-mine='true'] {
    border-color: var(--sf-accent);
  }
  .spark-poll__option[data-mine='true'] .spark-poll__mark {
    background: var(--sf-accent);
    border-color: var(--sf-accent);
    color: var(--sf-accent-ink);
  }
  .spark-poll__option[data-mine='true'] .spark-poll__fill {
    opacity: 0.28;
  }
  .spark-poll__pct {
    margin-left: auto;
    font-variant-numeric: tabular-nums;
    color: var(--sf-muted);
    font-size: 1.3rem;
  }
  .spark-poll__foot {
    margin-top: 1rem;
    font-size: 1.2rem;
    color: var(--sf-muted);
    display: flex;
    gap: 1rem;
    flex-wrap: wrap;
    align-items: center;
  }
  .spark-poll__error {
    color: #be123c;
    font-weight: 700;
  }
`;

function HeaderPoll({
  poll,
  sparkForum
}: {
  poll: SparkForumPoll;
  sparkForum: SubjectSparkForumState;
}) {
  const forum = useSparkForum()!;
  const userId = useKeyContext((v) => v.myState.userId);
  const [votingIndex, setVotingIndex] = useState<number | null>(null);
  const [error, setError] = useState('');
  const pending = !!forum.pending[`poll:vote:${poll.id}`];
  const showResults =
    !poll.isOpen ||
    poll.viewerOptionIndex !== null ||
    canManageSparkForum(sparkForum);
  const canVote = poll.isOpen && !!userId;

  return (
    <section className={cx(sparkPanelCss, pollCss)} aria-label="Forum poll">
      <div className={sparkPanelHeadCss}>
        <SparkForumIcon name="poll" />
        {poll.isOpen ? 'Forum poll' : 'Poll closed'}
        <span className="spark-panel-head__right">
          {poll.totalVotes} vote{poll.totalVotes === 1 ? '' : 's'}
        </span>
      </div>
      <h3>{poll.question}</h3>
      <div className="spark-poll__options" role="group" aria-label={poll.question}>
        {poll.options.map((option, index) => {
          const mine = poll.viewerOptionIndex === index;
          const percent = getPollPercent(poll, index);
          const isVoting = pending && votingIndex === index;
          return (
            <button
              key={index}
              type="button"
              className="spark-poll__option"
              data-mine={mine ? 'true' : undefined}
              aria-pressed={mine}
              disabled={!canVote || pending || mine}
              onClick={() => handleVote(index)}
            >
              <span
                className="spark-poll__fill"
                style={{ width: showResults ? `${percent}%` : 0 }}
              />
              <span className="spark-poll__mark">
                {isVoting ? (
                  <SparkSpinner />
                ) : mine ? (
                  <SparkForumIcon name="check" />
                ) : null}
              </span>
              <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{option}</span>
              {showResults ? (
                <span className="spark-poll__pct">
                  {percent}% · {poll.counts[index] || 0}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="spark-poll__foot">
        {!userId && poll.isOpen ? <span>Log in to vote.</span> : null}
        {userId && poll.isOpen && poll.viewerOptionIndex === null ? (
          <span>Tap an option to vote. Results show after you vote.</span>
        ) : null}
        {error ? (
          <span className="spark-poll__error" role="alert">
            {error}
          </span>
        ) : null}
      </div>
    </section>
  );

  async function handleVote(optionIndex: number) {
    setError('');
    setVotingIndex(optionIndex);
    const result = await forum.votePoll(poll.id, optionIndex);
    setVotingIndex(null);
    if (result.error) setError(result.error);
  }
}

const guestbookCss = css`
  display: flex;
  gap: 1.4rem;
  align-items: flex-start;
  .spark-guestbook__icon {
    width: 4.4rem;
    height: 4.4rem;
    border-radius: 10px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    background: var(--sf-accent);
    color: var(--sf-accent-ink);
  }
  .spark-guestbook__icon svg {
    width: 2.2rem;
    height: 2.2rem;
  }
  h3 {
    margin: 0 0 0.2rem;
    font-size: 1.6rem;
    font-family: var(--sf-head-font);
    color: var(--sf-ink);
  }
  p {
    margin: 0;
    font-size: 1.35rem;
    color: var(--sf-ink-2);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  small {
    display: block;
    margin-top: 0.6rem;
    font-size: 1.15rem;
    color: var(--sf-muted);
  }
`;

function Guestbook({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  return (
    <section className={cx(sparkPanelCss, guestbookCss)} aria-label="Welcome">
      <span className="spark-guestbook__icon" aria-hidden="true">
        <SparkForumIcon name="book" />
      </span>
      <div style={{ minWidth: 0 }}>
        <h3>Welcome in</h3>
        <p>{sparkForum.config.guestbookGreeting}</p>
        {sparkForum.chronicle?.uniqueRegulars ? (
          <small>
            {sparkForum.chronicle.uniqueRegulars} regular
            {sparkForum.chronicle.uniqueRegulars === 1 ? '' : 's'} call this forum home
          </small>
        ) : null}
      </div>
    </section>
  );
}

const shelfCss = css`
  display: block;
  text-decoration: none;
  color: inherit;
  .spark-shelf__card {
    display: flex;
    align-items: center;
    gap: 1.2rem;
    padding: 1rem;
    border-radius: 12px;
    background: #1e1b2e;
    color: #fff;
    border: 1px solid rgba(0, 0, 0, 0.2);
    box-shadow: 0 6px 14px -6px rgba(0, 0, 0, 0.45);
    transition: transform 0.2s;
  }
  &:hover .spark-shelf__card {
    transform: translateY(-2px);
  }
  .spark-shelf__thumb {
    width: 7.2rem;
    height: 5.4rem;
    border-radius: 8px;
    flex-shrink: 0;
    background: #2a2540;
    object-fit: cover;
    display: grid;
    place-items: center;
    color: #fde68a;
  }
  .spark-shelf__info {
    min-width: 0;
    flex: 1;
  }
  .spark-shelf__info b {
    display: block;
    font-size: 1.4rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .spark-shelf__info small {
    color: #c4b5fd;
    font-size: 1.15rem;
    font-weight: 700;
  }
  .spark-shelf__play {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.55rem 1.2rem;
    border-radius: 999px;
    background: #eab308;
    color: #3b2a06;
    font-weight: 900;
    font-size: 1.2rem;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.6),
      0 2px 0 #a16207;
    flex-shrink: 0;
  }
`;

function ShowcaseShelf({
  build
}: {
  build: NonNullable<SubjectSparkForumState['showcaseBuild']>;
}) {
  return (
    <section className={sparkPanelCss} aria-label="Showcase shelf">
      <div className={sparkPanelHeadCss}>
        <SparkForumIcon name="image" />
        Club showcase
      </div>
      <Link className={shelfCss} to={`/app/${build.id}`}>
        <div className="spark-shelf__card">
          {build.thumbnailUrl ? (
            <img className="spark-shelf__thumb" src={build.thumbnailUrl} alt="" loading="lazy" />
          ) : (
            <span className="spark-shelf__thumb" aria-hidden="true">
              <SparkForumIcon name="game" />
            </span>
          )}
          <div className="spark-shelf__info">
            <b>{build.title}</b>
            <small>
              Lumine app{build.username ? ` by ${build.username}` : ''}
            </small>
          </div>
          <span className="spark-shelf__play">Play</span>
        </div>
      </Link>
    </section>
  );
}

const highlightCss = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  .spark-highlight__row {
    appearance: none;
    cursor: pointer;
    display: flex;
    align-items: flex-start;
    gap: 0.9rem;
    width: 100%;
    text-align: left;
    padding: 0.8rem 1rem;
    border-radius: 10px;
    border: 1px solid var(--sf-line);
    background: var(--sf-paper-2);
    color: var(--sf-ink);
    font: inherit;
    font-size: 1.3rem;
  }
  .spark-highlight__row:hover {
    border-color: var(--sf-accent);
  }
  .spark-highlight__row[data-kind='rotw'] {
    border: 2px solid #e2b31c;
    background: #fffbea;
    color: #3b2a06;
  }
  .spark-highlight__label {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 1.05rem;
    font-weight: 900;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #b45309;
    padding-top: 0.15rem;
  }
  .spark-highlight__row[data-kind='rotw'] .spark-highlight__label {
    color: #a16207;
  }
  .spark-highlight__text {
    min-width: 0;
    flex: 1;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .spark-highlight__text b {
    margin-right: 0.4rem;
  }
`;

function HighlightBar({
  sparkForum,
  showPins,
  showRotw
}: {
  sparkForum: SubjectSparkForumState;
  showPins: boolean;
  showRotw: boolean;
}) {
  const { config } = sparkForum;
  return (
    <section className={cx(sparkPanelCss, highlightCss)} aria-label="Highlights">
      {showRotw && config.replyOfTheWeekCommentId ? (
        <CommentHighlight
          commentId={config.replyOfTheWeekCommentId}
          kind="rotw"
        />
      ) : null}
      {showPins
        ? config.pinnedCommentIds.map((commentId) => (
            <CommentHighlight key={commentId} commentId={commentId} kind="pin" />
          ))
        : null}
    </section>
  );
}

// Loads a reply's text the same way PinnedComment does (shared content state).
// A tucked reply never prints its body here: the card shows the tucked label
// (the reply itself stays one tap away in the thread).
function useCommentExcerpt(commentId: number) {
  const forum = useSparkForum();
  const tucked =
    !!forum?.sparkForum &&
    !!getCommentMeta(forum.sparkForum, commentId)?.isTucked;
  const loadContent = useAppContext((v) => v.requestHelpers.loadContent);
  const onInitContent = useContentContext((v) => v.actions.onInitContent);
  const comment = useContentState({ contentType: 'comment', contentId: commentId });
  useEffect(() => {
    if (comment.loaded) return;
    let active = true;
    init();
    async function init() {
      try {
        const data = await loadContent({ contentId: commentId, contentType: 'comment' });
        if (active && data) {
          onInitContent({ contentId: commentId, contentType: 'comment', ...data });
        }
      } catch {
        // a missing reply simply shows no excerpt
      }
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comment.loaded, commentId]);
  if (!comment.loaded || comment.notFound || comment.isDeleted) return null;
  return {
    tucked,
    text: tucked ? SPARK_FORUM_TUCKED_EXCERPT : String(comment.content || '').trim(),
    username: comment.uploader?.username || '',
    userId: comment.uploader?.id,
    profilePicUrl: comment.uploader?.profilePicUrl
  };
}

function goToComment(commentId: number, navigate: (to: string) => void) {
  const element = document.querySelector(
    `[data-scroll-anchor-id="comment:${commentId}"]`
  );
  if (element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  navigate(`/comments/${commentId}`);
}

function CommentHighlight({
  commentId,
  kind
}: {
  commentId: number;
  kind: 'pin' | 'rotw';
}) {
  const excerpt = useCommentExcerpt(commentId);
  const navigate = useNavigate();
  return (
    <button
      type="button"
      className="spark-highlight__row"
      data-kind={kind}
      onClick={() => goToComment(commentId, navigate)}
    >
      <span className="spark-highlight__label">
        <SparkForumIcon name={kind === 'rotw' ? 'star' : 'pin'} />
        {kind === 'rotw' ? 'Reply of the Week' : 'Pinned'}
      </span>
      <span className="spark-highlight__text">
        {excerpt ? (
          <>
            <b>{excerpt.username}</b>
            {excerpt.tucked ? <i>{excerpt.text}</i> : excerpt.text}
          </>
        ) : (
          '…'
        )}
      </span>
    </button>
  );
}

const filtersCss = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  .spark-filters__row {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    align-items: center;
  }
  .spark-filters__label {
    margin-right: 0.3rem;
    color: var(--sf-muted);
  }
  .spark-pill {
    appearance: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.45rem 1.1rem;
    border-radius: 999px;
    font: inherit;
    font-weight: 800;
    font-size: 1.25rem;
    border: 1px solid var(--sf-line);
    background: var(--sf-paper);
    color: var(--sf-ink-2);
    transition: border-color 0.15s;
  }
  .spark-pill:hover {
    border-color: var(--fc, var(--sf-accent));
    color: var(--sf-ink);
  }
  .spark-pill i {
    width: 0.9rem;
    height: 0.9rem;
    border-radius: 3px;
    background: var(--fc, var(--sf-accent));
    display: block;
    transform: rotate(45deg);
  }
  .spark-pill[aria-pressed='true'] {
    background: var(--fc, var(--sf-accent));
    border-color: var(--fc, var(--sf-accent));
    color: #fff;
  }
  .spark-pill[aria-pressed='true'] i {
    background: #fff;
  }
  .spark-filters__note {
    font-size: 1.15rem;
    color: var(--sf-muted);
  }
`;

function ThreadFilters({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const forum = useSparkForum()!;
  const flairs = isFeatureVisible(sparkForum, 'flairs')
    ? sparkForum.config.flairs
    : [];
  const boards = isFeatureVisible(sparkForum, 'subBoards')
    ? sparkForum.config.subBoards
    : [];
  if (!flairs.length && !boards.length) return null;
  const activeBoard = boards.find((board) => board.id === forum.subBoardFilter);
  const filtering = !!forum.flairFilter || !!forum.subBoardFilter;
  return (
    <section className={cx(sparkPanelCss, filtersCss)} aria-label="Filter replies">
      {boards.length > 0 && (
        <div className="spark-filters__row" role="group" aria-label="Chapters">
          <span className={cx(sparkEyebrowCss, 'spark-filters__label')}>Chapters</span>
          <button
            type="button"
            className="spark-pill"
            aria-pressed={!forum.subBoardFilter}
            onClick={() => forum.setSubBoardFilter(null)}
          >
            All
          </button>
          {boards.map((board) => (
            <button
              key={board.id}
              type="button"
              className="spark-pill"
              aria-pressed={forum.subBoardFilter === board.id}
              onClick={() =>
                forum.setSubBoardFilter(
                  forum.subBoardFilter === board.id ? null : board.id
                )
              }
            >
              <SparkForumIcon name="folders" />
              {board.label}
            </button>
          ))}
        </div>
      )}
      {activeBoard?.description ? (
        <div className="spark-filters__note">{activeBoard.description}</div>
      ) : null}
      {flairs.length > 0 && (
        <div className="spark-filters__row" role="group" aria-label="Flairs">
          <span className={cx(sparkEyebrowCss, 'spark-filters__label')}>Flairs</span>
          {flairs.map((flair) => (
            <button
              key={flair.id}
              type="button"
              className="spark-pill"
              aria-pressed={forum.flairFilter === flair.id}
              style={{ '--fc': getFlairColor(flair.color) } as React.CSSProperties}
              onClick={() =>
                forum.setFlairFilter(forum.flairFilter === flair.id ? null : flair.id)
              }
            >
              <i />
              {flair.label}
            </button>
          ))}
        </div>
      )}
      {filtering ? (
        <div className="spark-filters__note">
          Showing matching replies among those loaded so far.
        </div>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Hall of Fame & Chronicle tabs                                        */
/* ------------------------------------------------------------------ */

const hofHeadCss = css`
  text-align: center;
  padding: 2.2rem 1.6rem;
  h2 {
    margin: 0.5rem 0 0.2rem;
    font-size: 2.6rem;
    font-family: var(--sf-head-font);
    color: var(--sf-ink);
  }
  p {
    margin: 0;
    color: var(--sf-muted);
    font-size: 1.35rem;
  }
  .spark-hof__emblem {
    display: inline-grid;
    place-items: center;
    width: 5.6rem;
    height: 5.6rem;
    border-radius: 50%;
    background: #1e2438;
    color: #eab308;
    border: 2px solid #eab308;
    box-shadow: 0 0 0 4px rgba(234, 179, 8, 0.2);
  }
  .spark-hof__emblem svg {
    width: 2.8rem;
    height: 2.8rem;
  }
`;

const hofGridCss = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(26rem, 1fr));
  gap: 1.4rem;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const hofCardCss = css`
  appearance: none;
  cursor: pointer;
  text-align: left;
  font: inherit;
  width: 100%;
  border: 1px solid #e2b31c;
  box-shadow:
    inset 0 0 0 4px var(--sf-paper),
    inset 0 0 0 5px rgba(226, 179, 28, 0.45),
    var(--sf-shadow);
  .spark-hof-card__plaque {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin-bottom: 0.8rem;
    font-weight: 800;
    font-size: 1.3rem;
  }
  .spark-hof-card__plaque small {
    margin-left: auto;
    font-size: 1.05rem;
    font-weight: 900;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #a16207;
  }
  blockquote {
    margin: 0;
    font-family: var(--sf-head-font);
    font-size: 1.5rem;
    line-height: 1.5;
    color: var(--sf-ink);
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 6;
    -webkit-box-orient: vertical;
    overflow-wrap: anywhere;
  }
`;

function HallOfFame({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const ids = sparkForum.config.hallOfFameCommentIds;
  const sovereign = isFeatureVisible(sparkForum, 'sovereignCrest');
  return (
    <>
      <section className={cx(sparkPanelCss, hofHeadCss)}>
        <span className="spark-hof__emblem" aria-hidden="true">
          <SparkForumIcon name={sovereign ? 'crown' : 'medal'} />
        </span>
        <h2>Hall of Fame</h2>
        <p>
          {ids.length
            ? 'The replies this forum is proudest of.'
            : 'No replies inducted yet. Keepers add them from a reply’s Keeper tools.'}
        </p>
      </section>
      {ids.length > 0 && (
        <div className={hofGridCss}>
          {ids.map((commentId) => (
            <HallOfFameCard key={commentId} commentId={commentId} />
          ))}
        </div>
      )}
    </>
  );
}

function HallOfFameCard({ commentId }: { commentId: number }) {
  const excerpt = useCommentExcerpt(commentId);
  const navigate = useNavigate();
  return (
    <button
      type="button"
      className={cx(sparkPanelCss, hofCardCss)}
      onClick={() => navigate(`/comments/${commentId}`)}
    >
      <div className="spark-hof-card__plaque">
        {excerpt?.userId ? (
          <ProfilePic
            style={{ width: '3rem' }}
            userId={excerpt.userId}
            profilePicUrl={excerpt.profilePicUrl}
          />
        ) : null}
        <span>{excerpt?.username || '…'}</span>
        <small>Inducted</small>
      </div>
      <blockquote>
        {excerpt?.tucked ? <i>{excerpt.text}</i> : excerpt?.text || '…'}
      </blockquote>
    </button>
  );
}

const chronicleCss = css`
  .spark-chronicle__stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
    margin-bottom: 1.6rem;
  }
  .spark-chronicle__stat {
    padding: 1rem;
    border-radius: 10px;
    background: var(--sf-paper-2);
    border: 1px solid var(--sf-line);
    text-align: center;
  }
  .spark-chronicle__stat b {
    display: block;
    font-size: 2.2rem;
    font-family: var(--sf-head-font);
    color: var(--sf-ink);
    font-variant-numeric: tabular-nums;
  }
  .spark-chronicle__stat small {
    color: var(--sf-muted);
    font-weight: 700;
    font-size: 1.15rem;
  }
  ol.spark-chronicle__timeline {
    position: relative;
    list-style: none;
    margin: 0;
    padding: 0 0 0 3.4rem;
  }
  ol.spark-chronicle__timeline::before {
    content: '';
    position: absolute;
    left: 1.25rem;
    top: 0.6rem;
    bottom: 0.6rem;
    width: 3px;
    border-radius: 3px;
    background: var(--sf-line);
  }
  .spark-chronicle__timeline li {
    position: relative;
    padding: 0 0 1.6rem;
  }
  .spark-chronicle__timeline li:last-child {
    padding-bottom: 0;
  }
  .spark-chronicle__node {
    position: absolute;
    left: -3.4rem;
    top: 0;
    width: 2.8rem;
    height: 2.8rem;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--sf-paper);
    border: 3px solid var(--tc);
    color: var(--tc);
  }
  .spark-chronicle__node svg {
    width: 1.3rem;
    height: 1.3rem;
    stroke-width: 2.2;
  }
  .spark-chronicle__timeline h4 {
    margin: 0;
    font-size: 1.5rem;
    color: var(--sf-ink);
    font-family: var(--sf-head-font);
  }
  .spark-chronicle__timeline p {
    margin: 0.1rem 0 0;
    font-size: 1.3rem;
    color: var(--sf-ink-2);
  }
  .spark-chronicle__regulars {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 1.2rem;
  }
  .spark-chronicle__regulars li {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    font-weight: 800;
    font-size: 1.35rem;
    color: var(--sf-ink);
  }
  .spark-chronicle__regulars small {
    color: var(--sf-muted);
    font-weight: 700;
    font-size: 1.15rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    .spark-chronicle__stats {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;

function Chronicle({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const chronicle = sparkForum.chronicle;
  const reachedTiers = SUBJECT_SPARK_TIERS.filter(
    (tier) => tier.minLevel <= sparkForum.level
  );
  return (
    <section className={cx(sparkPanelCss, chronicleCss)} aria-label="Forum chronicle">
      <div className={sparkPanelHeadCss}>
        <SparkForumIcon name="timeline" />
        Forum chronicle
        {chronicle?.foundedAt ? (
          <span className="spark-panel-head__right">
            Founded {formatShortDate(chronicle.foundedAt)}
          </span>
        ) : null}
      </div>
      <div className="spark-chronicle__stats">
        <div className="spark-chronicle__stat">
          <b>{(chronicle?.totalReplies || 0).toLocaleString('en-US')}</b>
          <small>Replies</small>
        </div>
        <div className="spark-chronicle__stat">
          <b>{(chronicle?.uniqueRegulars || 0).toLocaleString('en-US')}</b>
          <small>Regulars</small>
        </div>
        <div className="spark-chronicle__stat">
          <b>{sparkForum.sparkPoints.toLocaleString('en-US')}</b>
          <small>Spark</small>
        </div>
      </div>
      <ol className="spark-chronicle__timeline">
        {reachedTiers.map((tier) => (
          <li key={tier.minLevel}>
            <span
              className="spark-chronicle__node"
              style={{ '--tc': tier.palette.fill } as React.CSSProperties}
            >
              <SparkForumIcon name={tier.crown ? 'crown' : 'sparkle'} />
            </span>
            <h4>{tier.name}</h4>
            <p>Reached Spark Lv.{tier.minLevel}</p>
          </li>
        ))}
      </ol>
      {chronicle?.topRegulars?.length ? (
        <>
          <div className={sparkPanelHeadCss} style={{ marginTop: '1.6rem' }}>
            <SparkForumIcon name="users" />
            Top regulars
          </div>
          <ul className="spark-chronicle__regulars">
            {chronicle.topRegulars.slice(0, 5).map((regular) => (
              <li key={regular.userId}>
                <ProfilePic
                  style={{ width: '3rem' }}
                  userId={regular.userId}
                  profilePicUrl={regular.profilePicUrl || undefined}
                />
                <div style={{ minWidth: 0 }}>
                  <UsernameText
                    plain
                    user={{ id: regular.userId, username: regular.username }}
                  />
                  <small>
                    {' '}
                    · {regular.replyCount} repl{regular.replyCount === 1 ? 'y' : 'ies'}
                    {regular.title ? ` · ${regular.title}` : ''}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Blog sidebar                                                         */
/* ------------------------------------------------------------------ */

const aboutCss = css`
  p {
    margin: 0;
    font-size: 1.35rem;
    color: var(--sf-ink-2);
    line-height: 1.55;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
`;

function Sidebar({ sparkForum }: { sparkForum: SubjectSparkForumState }) {
  const forum = useSparkForum()!;
  const showGuestbook =
    isFeatureVisible(sparkForum, 'guestbook') &&
    !!sparkForum.config.guestbookGreeting.trim();
  const showShowcase =
    isFeatureVisible(sparkForum, 'showcase') && !!sparkForum.showcaseBuild;
  const about = sparkForum.config.aboutBlurb.trim();
  const keepers = sparkForum.coKeepers;
  return (
    <aside className={sideColCss} aria-label="About this forum">
      {about ? (
        <section className={cx(sparkPanelCss, aboutCss)}>
          <div className={sparkPanelHeadCss}>
            <SparkForumIcon name="quote" />
            About
          </div>
          <p>{about}</p>
        </section>
      ) : null}
      {showGuestbook && <Guestbook sparkForum={sparkForum} />}
      {showShowcase && sparkForum.showcaseBuild && (
        <ShowcaseShelf build={sparkForum.showcaseBuild} />
      )}
      {keepers.length > 0 && (
        <section className={sparkPanelCss}>
          <div className={sparkPanelHeadCss}>
            <SparkForumIcon name="shield" />
            Co-Keepers
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {keepers.map((keeper) => (
              <div
                key={keeper.userId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.8rem',
                  fontWeight: 800,
                  fontSize: '1.3rem'
                }}
              >
                <ProfilePic
                  style={{ width: '2.8rem' }}
                  userId={keeper.userId}
                  profilePicUrl={keeper.profilePicUrl || undefined}
                />
                <UsernameText
                  plain
                  user={{ id: keeper.userId, username: keeper.username }}
                />
              </div>
            ))}
          </div>
        </section>
      )}
      {isFeatureVisible(sparkForum, 'chronicle') && forum.activeTab !== 'chronicle' ? (
        <button
          type="button"
          className={cx(sparkPanelCss)}
          style={{ cursor: 'pointer', textAlign: 'left', font: 'inherit' }}
          onClick={() => forum.setActiveTab('chronicle')}
        >
          <div className={sparkPanelHeadCss} style={{ marginBottom: 0 }}>
            <SparkForumIcon name="timeline" />
            Read the forum chronicle
          </div>
        </button>
      ) : null}
    </aside>
  );
}

/* ------------------------------------------------------------------ */

function formatShortDate(unixSeconds: number) {
  if (!unixSeconds) return '';
  return new Date(unixSeconds * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}
