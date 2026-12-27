import React, { useEffect, useRef, useState } from 'react';
import AiFrame from '~/components/Avatar/AiFrame';
import { noBorderInAiFrame } from '~/components/Avatar/AvatarFrame';
import { css } from '@emotion/css';
import { useArtifactWorkspacePortalContainer } from '~/components/ArtifactWorkspace';
import Icon from '~/components/Icon';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import {
  handleLumineAvatarError,
  LUMINE_AVATAR_URL
} from '~/components/ZeroPic/lumineAvatar';

// Note: Twinkle's root font-size in src/styles.css is 10px (1rem = 10px).
const bodyClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
  color: #0f172a;
  font-size: 1.45rem;
  line-height: 1.54;
  text-align: left;
  width: 100%;
`;

const modalScrollMainClass = css`
  width: 100%;
`;

const welcomeBannerClass = css`
  display: flex;
  align-items: center;
  gap: 1.6rem;
  padding: 1.2rem 1.4rem;
  border-radius: 16px;
  background: linear-gradient(135deg, #eff6ff 0%, #f5f3ff 100%);
  border: 1px solid #dbeafe;
`;

const bannerPortraitWrapClass = css`
  width: 52px;
  height: 52px;
  border-radius: 999px;
  overflow: hidden;
  flex-shrink: 0;
  background: #1c2541;
  border: 2px solid #93c5fd;
  ${noBorderInAiFrame}
  box-shadow: 0 3px 10px rgba(59, 130, 246, 0.2);
`;

const bannerPortraitImgClass = css`
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scale(1.8);
  transform-origin: 50% 22%;
  display: block;
`;

const aiHeroCardClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.05rem;
  padding: 1.4rem 1.5rem;
  border-radius: 18px;
  background: linear-gradient(180deg, #f8fbff 0%, #eff6ff 100%);
  border: 1.5px solid #bfdbfe;
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.08);
`;

const aiHeroTitleClass = css`
  display: flex;
  align-items: center;
  gap: 0.7rem;
  font-size: 1.5rem;
  font-weight: 800;
  color: #1e3a8a;
  line-height: 1.35;
`;

const aiPromptBubbleClass = css`
  background: #ffffff;
  border: 1.5px solid #dbeafe;
  border-radius: 14px;
  padding: 1.2rem 1.35rem;
  color: #1e293b;
  font-size: 1.36rem;
  line-height: 1.58;
  white-space: pre-wrap;
  word-break: break-word;
  box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.03);
`;

const aiPromptActionsRowClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem;
`;

const copyPromptPrimaryBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  min-height: 44px;
  padding: 0.85rem 1.5rem;
  border-radius: 12px;
  border: 1px solid #1e40af;
  background: #2563eb;
  color: #ffffff;
  font-size: 1.4rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 2px 0 #1e40af;
  transition: transform 0.08s ease, box-shadow 0.08s ease, background-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #1d4ed8;
    }
  }
  &:active {
    transform: translateY(1px);
    box-shadow: 0 1px 0 #1e40af;
  }
  &[data-copied='true'] {
    background: #15803d;
    border-color: #166534;
    box-shadow: 0 2px 0 #166534;
  }
  @media (max-width: 520px) {
    width: 100%;
  }
`;

const aiReassureNoteClass = css`
  margin: 0;
  font-size: 1.28rem;
  color: #475569;
  font-weight: 600;
`;

const devDisclosureWrapClass = css`
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  background: #ffffff;
  overflow: hidden;
`;

const devDisclosureToggleClass = css`
  width: 100%;
  min-height: 44px;
  padding: 0.95rem 1.3rem;
  border: 0;
  background: #f8fafc;
  color: #334155;
  font-size: 1.32rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  cursor: pointer;
  text-align: left;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #f1f5f9;
      color: #0f172a;
    }
  }
`;

const devDisclosureToggleLeftClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
`;

const devDisclosureBodyClass = css`
  padding: 1.2rem 1.3rem 1.3rem;
  border-top: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 1.05rem;
  background: #ffffff;
`;

const stepCardClass = css`
  border: 1px solid #dbeafe;
  border-radius: 14px;
  background: #f8fbff;
  padding: 1.15rem 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const stepHeaderClass = css`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-weight: 800;
  font-size: 1.38rem;
  color: #1e293b;
`;

const stepNumberClass = css`
  width: 24px;
  height: 24px;
  border-radius: 999px;
  background: #2563eb;
  color: #ffffff;
  font-size: 1.2rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const codeRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  background: #1e293b;
  color: #f1f5f9;
  padding: 0.8rem 1.05rem;
  border-radius: 12px;
  font-family: 'Roboto Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 1.24rem;
  overflow: hidden;
`;

const codeCommandTextClass = css`
  display: block;
  white-space: pre;
  overflow-x: auto;
  min-width: 0;
  flex: 1 1 auto;
  padding-right: 0.9rem;
  border-right: 1px solid #475569;
  scrollbar-width: thin;
  scrollbar-color: #64748b transparent;
`;

const copyBtnClass = css`
  border: 1px solid #64748b;
  background: #334155;
  color: #f8fafc;
  border-radius: 10px;
  min-height: 32px;
  padding: 0.42rem 0.95rem;
  font-size: 1.2rem;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #475569;
    }
  }
  @media (max-width: 520px) {
    min-height: 40px;
    padding: 0.5rem 1.05rem;
  }
`;

const footnoteClass = css`
  margin: 0;
  font-size: 1.28rem;
  color: #475569;
  line-height: 1.5;
  code {
    font-family: 'Roboto Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 1.18rem;
    background: #f1f5f9;
    color: #1e293b;
    padding: 0.12rem 0.42rem;
    border-radius: 4px;
  }
`;

export function buildAiAssistantPrompt({
  buildId,
  projectTitle
}: {
  buildId?: number;
  projectTitle?: string | null;
}) {
  const cleanTitle = String(projectTitle || '').trim();
  if (buildId && cleanTitle) {
    return `Help me build my Twinkle project "${cleanTitle}" (#${buildId}) with Lumine CLI. First check if I'm signed in (run npx @stage5/lumine login if needed and walk me through any click in simple steps). Then run npx @stage5/lumine pull ${buildId}, follow the pulled AGENTS.md / CLAUDE.md guide, and whenever we save a change, run npx @stage5/lumine save --mirror-prompt "<what I asked>" --mirror-reply "<friendly Lumine update>" so a playable preview appears in our team chat!`;
  }
  if (buildId) {
    return `Help me build my Twinkle project #${buildId} with Lumine CLI. First check if I'm signed in (run npx @stage5/lumine login if needed and walk me through any click in simple steps). Then run npx @stage5/lumine pull ${buildId}, follow the pulled AGENTS.md / CLAUDE.md guide, and whenever we save a change, run npx @stage5/lumine save --mirror-prompt "<what I asked>" --mirror-reply "<friendly Lumine update>" so a playable preview appears in our team chat!`;
  }
  return `Help me build my Twinkle project with Lumine CLI. First run npx @stage5/lumine login (and walk me through any browser click in simple steps), ask me for my project number, run npx @stage5/lumine pull <buildId>, follow the pulled AGENTS.md / CLAUDE.md guide, and whenever we save a change, run npx @stage5/lumine save --mirror-prompt "<what I asked>" --mirror-reply "<friendly Lumine update>" so a playable preview appears in our team chat!`;
}

export function CliGuideContent({
  buildId,
  projectTitle,
  agentLabel
}: {
  buildId?: number;
  projectTitle?: string | null;
  agentLabel?: string | null;
}) {
  const [promptCopied, setPromptCopied] = useState(false);
  const [showDevCommands, setShowDevCommands] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const devSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (showDevCommands) {
      devSectionRef.current?.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth'
      });
    }
  }, [showDevCommands]);
  const aiPrompt = buildAiAssistantPrompt({ buildId, projectTitle });
  const pullCmd = buildId
    ? `npx @stage5/lumine pull ${buildId}`
    : 'npx @stage5/lumine pull <buildId>';
  const steps = [
    {
      num: '1',
      title: 'Sign in to Twinkle from your terminal',
      cmd: 'npx @stage5/lumine login'
    },
    {
      num: '2',
      title: 'Pull your project onto your computer',
      cmd: pullCmd
    },
    {
      num: '3',
      title: 'Save & post playable previews to your team chat',
      cmd: 'npx @stage5/lumine save --mirror-prompt "..." --mirror-reply "..."'
    }
  ];

  function copyPrompt() {
    if (navigator?.clipboard?.writeText) {
      void navigator.clipboard.writeText(aiPrompt);
    }
    setPromptCopied(true);
    window.setTimeout(() => setPromptCopied(false), 2000);
  }

  function copyCommand(cmd: string, idx: number) {
    if (navigator?.clipboard?.writeText) {
      void navigator.clipboard.writeText(cmd);
    }
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx(null), 1600);
  }

  return (
    <div className={bodyClass}>
      <div className={welcomeBannerClass}>
        <AiFrame ai="Lumine">
          <div className={bannerPortraitWrapClass}>
            <img
              src={LUMINE_AVATAR_URL}
              alt="Lumine"
              loading="eager"
              decoding="async"
              onError={handleLumineAvatarError}
              className={bannerPortraitImgClass}
            />
          </div>
        </AiFrame>
        <p style={{ margin: 0 }}>
          Want to build with your own{' '}
          <strong>Claude, ChatGPT/Codex, or Gemini</strong>?
          {agentLabel ? ` (This update was made with ${agentLabel}!)` : ''}{' '}
          Your AI can pull{' '}
          {projectTitle ? <strong>{projectTitle}</strong> : 'your project'} and
          post playable previews right into your team&rsquo;s chat, tagged{' '}
          <strong>via Lumine CLI</strong>.
        </p>
      </div>

      <div className={aiHeroCardClass} data-testid="cli-guide-ai-prompt-card">
        <div className={aiHeroTitleClass}>
          <Icon icon="sparkles" style={{ color: '#2563eb' }} />
          <span>
            Just copy this and paste it into Claude, ChatGPT/Codex, or Gemini:
          </span>
        </div>
        <div className={aiPromptBubbleClass} data-testid="cli-guide-ai-prompt">
          {aiPrompt}
        </div>
        <div className={aiPromptActionsRowClass}>
          <button
            type="button"
            className={copyPromptPrimaryBtnClass}
            data-copied={promptCopied ? 'true' : 'false'}
            data-testid="cli-guide-copy-prompt-btn"
            onClick={copyPrompt}
          >
            <Icon icon={promptCopied ? 'check' : 'copy'} />
            <span>
              {promptCopied
                ? 'Copied! Paste into your AI'
                : 'Copy prompt for your AI'}
            </span>
          </button>
          <p className={aiReassureNoteClass}>
            Your AI handles the setup and tells you if you need to click
            anything.
          </p>
        </div>
      </div>

      <div ref={devSectionRef} className={devDisclosureWrapClass}>
        <button
          type="button"
          className={devDisclosureToggleClass}
          aria-expanded={showDevCommands}
          data-testid="cli-guide-dev-toggle"
          onClick={() => setShowDevCommands((prev) => !prev)}
        >
          <span className={devDisclosureToggleLeftClass}>
            <Icon icon="terminal" style={{ color: '#475569' }} />
            <span>Show terminal commands (for developers)</span>
          </span>
          <Icon icon={showDevCommands ? 'chevron-up' : 'chevron-down'} />
        </button>
        {showDevCommands ? (
          <div
            className={devDisclosureBodyClass}
            data-testid="cli-guide-dev-commands"
          >
            {steps.map((step, idx) => (
              <div key={step.num} className={stepCardClass}>
                <div className={stepHeaderClass}>
                  <span className={stepNumberClass}>{step.num}</span>
                  <span>{step.title}</span>
                </div>
                <div className={codeRowClass}>
                  <code className={codeCommandTextClass}>{step.cmd}</code>
                  <button
                    type="button"
                    className={copyBtnClass}
                    onClick={() => copyCommand(step.cmd, idx)}
                  >
                    {copiedIdx === idx ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>
            ))}
            <p className={footnoteClass}>
              Pulled projects include ready-to-use <code>AGENTS.md</code> and{' '}
              <code>CLAUDE.md</code> guides so any coding agent knows Twinkle
              Build SDKs and keeps your secrets private automatically.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function CliGuideModal({
  isOpen,
  buildId,
  projectTitle,
  agentLabel,
  portalTarget,
  onClose
}: {
  isOpen: boolean;
  buildId?: number;
  projectTitle?: string | null;
  agentLabel?: string | null;
  portalTarget?: HTMLElement | null;
  onClose: () => void;
}) {
  const workspacePortalContainer = useArtifactWorkspacePortalContainer();
  if (!isOpen) return null;
  const resolvedPortalTarget = portalTarget ?? workspacePortalContainer ?? undefined;
  return (
    <Modal
      modalKey="ProjectChannelCliGuideModal"
      isOpen
      onClose={onClose}
      portalTarget={resolvedPortalTarget}
      size="md"
      title="Build with your own AI"
      closeOnBackdropClick
      footer={
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className={modalScrollMainClass}>
        <CliGuideContent
          buildId={buildId}
          projectTitle={projectTitle}
          agentLabel={agentLabel}
        />
      </div>
    </Modal>
  );
}
