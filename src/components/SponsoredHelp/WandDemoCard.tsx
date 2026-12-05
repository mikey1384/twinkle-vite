import React, { useId, useState } from 'react';
import { css, cx, keyframes } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import Icon from '~/components/Icon';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useKeyContext } from '~/contexts';
import BuildMessageCard, {
  BuildMessageCardChip
} from '~/containers/Chat/Message/MessageBody/BuildMessageCard';
import { GUIDE_PICTURE } from '~/containers/App/WelcomeTour/Greeter';
import { WEBSITE_AGENT_UI_ATTRIBUTE } from '~/helpers/websiteAgentPage';
import {
  OPEN_WAND_COMMENT_DEFAULT_SPONSOR_CAP,
  openWandPresetsFor
} from '~/helpers/sponsoredHelp';
import { composerWandBtnClass } from './CommentWandButton';
import { canMakeOpenWandCard, useWandConfig } from './config';
import { WAND_DEMO_ATTRIBUTE, wandSpotlightPath } from './wandSpotlight';
import {
  WAND_DEMO_MAX_SPONSOR_CAP,
  nextWandDemoSpots,
  wandDemoBanner,
  wandDemoSpotsLine
} from './wandDemoModel';

type Persona = 'zero' | 'ciel';

// "Show, don't tell" (Mikey 12-05): when Zero or Ciel explain the Wand
// button, their reply carries this tap-through demo (twinkle-api
// helpers/ai/websiteAgent/featureDemo.ts, settings.websiteAgentDemo) instead of a
// textbook paragraph. Three steps, all pretend and all inside the card:
// 1. tap the golden Wand button in a comment box,
// 2. pick what Zero or Ciel help with, who helps and how many friends to
//    sponsor (0: everyone uses their own AI Energy),
// 3. the card friends see; tapping it shows that a short plan comes first.
// "Show me the real Wand button" opens the member's own profile, whose
// message board has a real comment box, and spotlights its Wand button
// (wandSpotlight.ts). Nothing here sends, saves or spends anything.
export default function WandDemoCard({
  persona,
  sponsoredByUsername = ''
}: {
  // who wrote the reply: the card's colours
  persona: Persona;
  // in a sponsored help session: the member who paid for this chat
  sponsoredByUsername?: string;
}) {
  const navigate = useNavigate();
  const username = useKeyContext((v) => v.myState.username);
  const config = useWandConfig();
  const presets = openWandPresetsFor({ domainHelpOpen: false });
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [helper, setHelper] = useState<Persona>(persona);
  const [task, setTask] = useState(presets[0]?.text || '');
  const [sponsorCap, setSponsorCap] = useState(
    OPEN_WAND_COMMENT_DEFAULT_SPONSOR_CAP
  );
  const [friendTapped, setFriendTapped] = useState(false);
  // two demos in one chat never share a label id
  const sponsorLabelId = useId();

  const themeName = persona === 'ciel' ? 'pink' : 'logoBlue';
  const helperName = helper === 'ciel' ? 'Ciel' : 'Zero';
  const helperColor = helper === 'ciel' ? Color.pink : Color.logoBlue;
  const canShowReal = canMakeOpenWandCard(config) && !!username;
  const spotsLeft = nextWandDemoSpots(sponsorCap, friendTapped);

  return (
    <div
      className={wrapClass}
      {...{ [WEBSITE_AGENT_UI_ATTRIBUTE]: '', [WAND_DEMO_ATTRIBUTE]: '' }}
      data-step={step}
    >
      <BuildMessageCard
        themeName={themeName}
        bannerIcon="wand-magic-sparkles"
        bannerText={wandDemoBanner(sponsoredByUsername)}
        chips={
          <span aria-live="polite" className={chipsClass}>
            <BuildMessageCardChip themeName={themeName}>
              Step {step} of 3
            </BuildMessageCardChip>
            <span className={dotsClass} aria-hidden>
              {[1, 2, 3].map((dot) => (
                <span
                  key={dot}
                  data-on={dot <= step ? 'true' : undefined}
                  style={
                    dot <= step
                      ? {
                          background:
                            persona === 'ciel'
                              ? Color.pink()
                              : Color.logoBlue()
                        }
                      : undefined
                  }
                />
              ))}
            </span>
          </span>
        }
        actions={
          <>
            {step > 1 ? (
              <GameCTAButton
                variant="neutral"
                size="sm"
                icon="redo"
                onClick={handleRestart}
              >
                Start over
              </GameCTAButton>
            ) : null}
            {canShowReal ? (
              <GameCTAButton
                variant={persona === 'ciel' ? 'pink' : 'logoBlue'}
                size="sm"
                icon="wand-magic-sparkles"
                onClick={() => navigate(wandSpotlightPath(username, persona))}
              >
                Show me the real Wand button
              </GameCTAButton>
            ) : null}
          </>
        }
      >
        <div key={step} className={stepClass}>
          {step === 1 ? renderTapWand() : null}
          {step === 2 ? renderPick() : null}
          {step === 3 ? renderFriendCard() : null}
        </div>
      </BuildMessageCard>
    </div>
  );

  function renderTapWand() {
    return (
      <>
        <p className={headClass}>Tap the Wand button</p>
        <p className={subClass}>Every comment and reply box has one.</p>
        <div className={composerClass}>
          <span className={placeholderClass}>Reply to a friend…</span>
          <span className={clipClass} aria-hidden>
            <Icon icon="paperclip" />
          </span>
          <button
            type="button"
            aria-label="Try the Wand button"
            className={cx(composerWandBtnClass, pulseClass, 'unselectable')}
            onClick={() => setStep(2)}
          >
            <Icon icon="wand-magic-sparkles" />
            <span>Wand</span>
          </button>
        </div>
      </>
    );
  }

  function renderPick() {
    return (
      <>
        <p className={headClass}>Pick the help and how many friends</p>
        <div className={sheetClass}>
          <div className={sheetTitleClass}>
            <Icon icon="wand-magic-sparkles" style={{ color: '#d97706' }} />
            <span>Add a wand card</span>
          </div>
          <span className={labelClass}>What should {helperName} help with?</span>
          <div className={choiceWrapClass} role="radiogroup" aria-label="Pick one">
            {presets.map(({ text }) => (
              <button
                key={text}
                type="button"
                role="radio"
                aria-checked={task === text}
                className={cx(choiceClass, task === text && onClass(helper))}
                onClick={() => setTask(text)}
              >
                {text}
              </button>
            ))}
          </div>
          <div className={rowClass}>
            <span className={labelClass}>Who helps</span>
            <div className={choiceRowClass} role="radiogroup" aria-label="Who helps">
              {(['zero', 'ciel'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={helper === value}
                  className={cx(
                    choiceClass,
                    smallChoiceClass,
                    helper === value && onClass(value)
                  )}
                  onClick={() => setHelper(value)}
                >
                  {value === 'ciel' ? 'Ciel' : 'Zero'}
                </button>
              ))}
            </div>
          </div>
          <div className={rowClass}>
            <span className={labelClass} id={sponsorLabelId}>
              Sponsor up to {sponsorCap} {sponsorCap === 1 ? 'friend' : 'friends'}
            </span>
            <div className={stepperClass} role="group" aria-labelledby={sponsorLabelId}>
              <button
                type="button"
                aria-label="Fewer"
                disabled={sponsorCap <= 0}
                onClick={() => setSponsorCap((value) => Math.max(0, value - 1))}
              >
                <Icon icon="minus" />
              </button>
              <span>{sponsorCap}</span>
              <button
                type="button"
                aria-label="More"
                disabled={sponsorCap >= WAND_DEMO_MAX_SPONSOR_CAP}
                onClick={() =>
                  setSponsorCap((value) =>
                    Math.min(WAND_DEMO_MAX_SPONSOR_CAP, value + 1)
                  )
                }
              >
                <Icon icon="plus" />
              </button>
            </div>
          </div>
          <p className={subClass}>
            {sponsorCap > 0
              ? `The first ${sponsorCap === 1 ? 'friend uses' : `${sponsorCap} friends use`} your AI Energy.`
              : 'Everyone uses their own AI Energy.'}
          </p>
          <button
            type="button"
            className={insertClass}
            style={{ background: helperColor() }}
            onClick={() => {
              setFriendTapped(false);
              setStep(3);
            }}
          >
            <Icon icon="wand-magic-sparkles" />
            <span>Insert card</span>
          </button>
        </div>
      </>
    );
  }

  function renderFriendCard() {
    return (
      <>
        <p className={headClass}>Your friends tap it</p>
        <div className={friendCardClass} style={{ borderColor: helperColor(0.45) }}>
          <div className={friendBannerClass} style={{ background: helperColor() }}>
            <Icon icon="wand-magic-sparkles" />
            <span>
              {sponsorCap > 0
                ? `You’re sponsoring ${helperName} to help`
                : `You shared ${helperName}’s help`}
            </span>
          </div>
          <div className={friendBodyClass}>
            <div className={friendRowClass}>
              <div
                className={portraitClass}
                style={{ backgroundImage: `url(${GUIDE_PICTURE[helper]})` }}
                aria-hidden
              />
              <div className={friendMainClass}>
                <div className={taskClass}>{task}</div>
                <div className={spotsClass} style={{ color: helperColor() }}>
                  <Icon icon={sponsorCap > 0 ? 'user-group' : 'bolt'} />
                  <span>{wandDemoSpotsLine(sponsorCap, spotsLeft)}</span>
                </div>
              </div>
            </div>
            {friendTapped ? (
              <div className={revealClass} role="status">
                <Icon icon="check" style={{ color: helperColor() }} />
                <span>
                  {helperName} shows a short plan first. Nothing starts until
                  they press <strong>Confirm</strong>!
                </span>
              </div>
            ) : (
              <button
                type="button"
                className={insertClass}
                style={{ background: helperColor() }}
                onClick={() => setFriendTapped(true)}
              >
                <Icon icon="wand-magic-sparkles" />
                <span>Have {helperName} help me</span>
              </button>
            )}
          </div>
        </div>
      </>
    );
  }

  function handleRestart() {
    setStep(1);
    setHelper(persona);
    setTask(presets[0]?.text || '');
    setSponsorCap(OPEN_WAND_COMMENT_DEFAULT_SPONSOR_CAP);
    setFriendTapped(false);
  }
}

function onClass(persona: Persona) {
  return persona === 'ciel' ? cielOnClass : zeroOnClass;
}

const enter = keyframes`
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: none; }
`;

const wandPulse = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(217, 119, 6, 0.5); }
  70% { box-shadow: 0 0 0 10px rgba(217, 119, 6, 0); }
  100% { box-shadow: 0 0 0 0 rgba(217, 119, 6, 0); }
`;

const wrapClass = css`
  margin-top: 0.8rem;
  width: 100%;
  max-width: 56rem;
  min-width: 0;
  text-align: left;
`;

const chipsClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
`;

const dotsClass = css`
  display: inline-flex;
  gap: 0.4rem;
  > span {
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 50%;
    background: ${Color.borderGray()};
    transition: background 0.2s ease;
  }
`;

const stepClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  animation: ${enter} 0.22s ease-out;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const headClass = css`
  margin: 0;
  font-size: 1.7rem;
  font-weight: 800;
  line-height: 1.3;
  color: ${Color.black()};
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.55rem;
  }
`;

const subClass = css`
  margin: 0;
  font-size: 1.3rem;
  line-height: 1.45;
  color: ${Color.darkerGray()};
`;

const composerClass = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.3rem;
  padding: 0.6rem 0.6rem 0.6rem 1.2rem;
  border: 1px solid ${Color.borderGray()};
  border-radius: 1.2rem;
  background: #fff;
`;

const placeholderClass = css`
  flex: 1;
  min-width: 0;
  font-size: 1.4rem;
  color: ${Color.gray()};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const clipClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3.6rem;
  height: 3.6rem;
  border-radius: 50%;
  color: ${Color.gray()};
  font-size: 1.4rem;
  flex-shrink: 0;
`;

const pulseClass = css`
  animation: ${wandPulse} 1.6s ease-out infinite;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    box-shadow: 0 0 0 3px rgba(217, 119, 6, 0.35);
  }
`;

const sheetClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 1rem;
  border: 1px solid ${Color.borderGray()};
  border-radius: 1.2rem;
  background: #fff;
`;

const sheetTitleClass = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 1.5rem;
  font-weight: 800;
  color: ${Color.black()};
`;

const labelClass = css`
  font-size: 1.35rem;
  font-weight: 700;
  color: ${Color.black()};
`;

const choiceWrapClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
`;

const choiceRowClass = css`
  display: flex;
  gap: 0.6rem;
`;

const rowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
`;

const choiceClass = css`
  padding: 0.6rem 1.2rem;
  border-radius: 999px;
  border: 1px solid ${Color.borderGray()};
  background: #fff;
  font-family: inherit;
  font-size: 1.3rem;
  font-weight: 600;
  line-height: 1.35;
  text-align: left;
  color: ${Color.darkerGray()};
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s,
    color 0.15s;
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }
`;

const smallChoiceClass = css`
  min-width: 6rem;
  text-align: center;
`;

const zeroOnClass = css`
  background: ${Color.logoBlue(0.12)};
  border-color: ${Color.logoBlue()};
  color: ${Color.logoBlue()};
`;

const cielOnClass = css`
  background: ${Color.pink(0.12)};
  border-color: ${Color.pink()};
  color: ${Color.pink()};
`;

const stepperClass = css`
  display: inline-flex;
  align-items: center;
  border: 1px solid ${Color.borderGray()};
  border-radius: 999px;
  overflow: hidden;
  background: #fff;
  button {
    width: 3.6rem;
    height: 3.2rem;
    border: none;
    background: transparent;
    font-size: 1.2rem;
    color: ${Color.darkerGray()};
    cursor: pointer;
    &:disabled {
      opacity: 0.35;
      cursor: not-allowed;
    }
  }
  span {
    min-width: 3rem;
    text-align: center;
    font-size: 1.4rem;
    font-weight: 800;
    color: ${Color.black()};
  }
`;

const insertClass = css`
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.8rem 1.4rem;
  border: none;
  border-radius: 999px;
  color: #fff;
  font-family: inherit;
  font-size: 1.35rem;
  font-weight: 800;
  cursor: pointer;
  transition: opacity 0.15s;
  &:hover {
    opacity: 0.9;
  }
  &:focus-visible {
    outline: 2px solid ${Color.black()};
    outline-offset: 2px;
  }
`;

const friendCardClass = css`
  border: 1px solid;
  border-radius: 1.2rem;
  overflow: hidden;
  background: #fff;
`;

const friendBannerClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.9rem;
  color: #fff;
  font-size: 1.15rem;
  font-weight: 800;
`;

const friendBodyClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 0.9rem;
`;

const friendRowClass = css`
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
`;

const portraitClass = css`
  width: 4rem;
  height: 4rem;
  flex-shrink: 0;
  border-radius: 50%;
  background-color: ${Color.highlightGray()};
  background-size: cover;
  background-position: top center;
  border: 2px solid ${Color.borderGray()};
`;

const friendMainClass = css`
  flex: 1;
  min-width: 0;
`;

const taskClass = css`
  font-size: 1.45rem;
  font-weight: 700;
  line-height: 1.35;
  color: ${Color.black()};
  overflow-wrap: anywhere;
`;

const spotsClass = css`
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.3rem;
  font-size: 1.2rem;
  font-weight: 700;
`;

const revealClass = css`
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.8rem 1rem;
  border-radius: 1rem;
  background: ${Color.highlightGray()};
  font-size: 1.35rem;
  line-height: 1.45;
  color: ${Color.black()};
  animation: ${enter} 0.22s ease-out;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  svg {
    margin-top: 0.25rem;
    flex-shrink: 0;
  }
`;
