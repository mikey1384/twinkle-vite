import React, { useState } from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import AssistantFace from '~/components/AssistantFace';
import Button from '~/components/Button';
import { borderRadius } from '~/constants/css';
import { isWebsiteAgentEnabledFor } from '~/constants/defaultValues';
import { summonAssistant } from '~/containers/App/QuickAsk/assistantMode';
import {
  getAssistantDockTopic,
  setAssistantDraft
} from '~/containers/App/AssistantDock/dockState';
import { useAppContext, useKeyContext } from '~/contexts';
import { countGuest, countGuide } from '~/helpers/koreanCounts';
import { useUserAssistant } from '~/helpers/assistantVoice';
import AskGuide from './AskGuide';

// "Zero and Ciel are always standing by" (Mikey, 2027-01-02), and true for
// whoever reads the guide: a member gets the real Zero or Ciel, who open the
// page and point at it; a parent, whose account has no chat, asks right here.
export default function ShowMe({
  asParent = false,
  feature
}: {
  // Mikey looking at the guide the way a parent sees it
  asParent?: boolean;
  feature?: { id: string; name: string };
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const limitedKind = useKeyContext((v) => v.myState.limitedAccountKind);
  const assistant = useUserAssistant(userId) || 'Zero';
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const [open, setOpen] = useState(false);

  if (limitedKind === 'parent' || asParent) {
    if (!feature) return <AskGuide />;
    const question = `${feature.name}, 어떻게 하는 건가요?`;
    return open ? (
      <AskGuide about={feature.id} first={question} />
    ) : (
      <Button
        variant="soft"
        color="logoBlue"
        onClick={() => {
          countGuide('show_me');
          setOpen(true);
        }}
      >
        <AssistantFace assistant="Zero" size="2.2rem" />
        <span>Zero와 Ciel에게 물어보기</span>
      </Button>
    );
  }
  if (limitedKind) return null;
  if (userId) {
    if (!isWebsiteAgentEnabledFor(userId)) return null;
    if (feature)
      return (
        <Button variant="soft" color="logoBlue" onClick={handleShow}>
          <AssistantFace assistant={assistant} size="2.2rem" />
          <span>{assistant}에게 안내받기</span>
        </Button>
      );
    return (
      <section className={panelClass}>
        <Faces />
        <p>
          <b>모르는 기능이 있으면 Zero와 Ciel에게 물어보세요.</b> 언제든 그
          화면을 열어 하나씩 짚어 드려요. 한국어로 물어보셔도 돼요.
        </p>
        <Button variant="solid" color="logoBlue" onClick={handleShow}>
          {assistant}에게 물어보기
        </Button>
      </section>
    );
  }
  if (feature) return null;
  return (
    <section className={panelClass}>
      <Faces />
      <p>
        <b>모르는 기능은 Zero와 Ciel이 하나씩 안내해 드려요.</b> 로그인하고
        물어보세요. 처음이신 학부모님은 <Link to="/parent">학부모 계정</Link>을
        먼저 만들어 주세요.
      </p>
      <Button
        variant="solid"
        color="logoBlue"
        onClick={() => {
          countGuest('guide_join');
          onOpenSigninModal();
        }}
      >
        로그인
      </Button>
    </section>
  );

  // The question is written for them and they press send: it uses their own
  // battery, like anything they ask.
  function handleShow() {
    countGuide('show_me');
    const question = feature
      ? `${feature.name} 사용법을 화면에서 하나씩 보여 주세요.`
      : '';
    const went = summonAssistant(
      assistant,
      feature
        ? { kind: 'page', label: feature.name, path: `/guide#${feature.id}` }
        : null,
      { question }
    );
    if (went === 'saved' && question)
      setAssistantDraft(assistant, getAssistantDockTopic(), question);
  }
}

function Faces() {
  return (
    <span className="faces">
      <AssistantFace assistant="Zero" size="4.4rem" />
      <AssistantFace assistant="Ciel" size="4.4rem" />
    </span>
  );
}

const panelClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.2rem 1.6rem;
  padding: 1.6rem 2rem;
  background: #fff;
  border: 1px solid var(--ui-border);
  border-radius: ${borderRadius};
  .faces {
    display: flex;
    gap: 0.4rem;
  }
  p {
    flex: 1 1 24rem;
    margin: 0 !important;
  }
`;
