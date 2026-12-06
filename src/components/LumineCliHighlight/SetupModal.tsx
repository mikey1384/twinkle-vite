import React, { useEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Modal from '~/components/Modal';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import { Color, mobileMaxWidth } from '~/constants/css';
import { SITE_NAME } from '~/constants/siteBrand';
import {
  buildLumineCliSetupPrompt,
  getLumineCliSetupSteps,
  LUMINE_CLI_NPX_PREFIX,
  LUMINE_CLI_PULL_DIR_COMMAND,
  LUMINE_CLI_SAVE_COMMAND,
  LUMINE_MCP_CONNECTIONS_PATH,
  LUMINE_REMOTE_MCP_URL,
  type ByoSetupLang
} from './commands';

export type ByoSetupTab = 'connect' | 'cli';

function selectElementText(element: HTMLElement | null) {
  if (!element || typeof window === 'undefined') return false;
  try {
    const selection = window.getSelection();
    if (!selection) return false;
    const range = document.createRange();
    range.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  } catch {
    return false;
  }
}

const MODAL_COPY = {
  en: {
    modalTitle: 'Build free with your own AI',
    freeBadge: '$0 AI Energy',
    close: 'Close',
    tablistAria: 'Choose how to connect your own AI',
    tabConnect: '1-Click Connect',
    tabCli: 'Terminal (lumine-cli)',
    connectLeadStrong: 'Works in Claude, ChatGPT, Cursor & VS Code',
    connectLeadRest:
      ' — zero terminal, works on iPad, Chromebook, and web. Uses your own AI subscription with ',
    connectLeadFree: `$0 ${SITE_NAME} AI Energy`,
    connectorLabel: 'Connector URL',
    copyUrl: 'Copy URL',
    copiedUrl: 'Copied!',
    selectUrl: 'Select URL',
    connectSteps: [
      {
        title: 'Add this connector URL in your AI app',
        body: 'In Claude, ChatGPT, Cursor, or VS Code, add a custom connector (MCP) and paste the URL above.'
      },
      {
        title: `Sign in and press Allow on ${SITE_NAME}`,
        body: `A ${SITE_NAME} permission page opens in your browser. Choose what to allow, then press Allow.`
      },
      {
        title: 'Build apps — or turn on Study Context',
        body: `Build and edit your own Lumine apps, or optionally turn on read-only Study Context so your AI can tutor you with your learning progress. Uses $0 ${SITE_NAME} AI Energy.`
      }
    ],
    safetyHeading: 'Safe for kids and parents',
    safetyItems: [
      'Cannot publish your apps without your review',
      'Cannot spend your Coins or AI Energy',
      'Cannot read your chats or messages (including Zero & Ciel)',
      'Cannot see or touch other members’ builds or profiles'
    ],
    manageTitle: 'Manage connected AI apps',
    manageSub: 'See what is connected or disconnect any app in one tap.',
    cliLeadStrong: 'Prefer working in a local folder?',
    cliLeadRest:
      ' Use Claude Code, Gemini CLI, or Codex on a computer in a terminal — ',
    cliLeadFree: `$0 ${SITE_NAME} AI Energy`,
    cliAfterHeading: `Save your changes back to ${SITE_NAME}`,
    cliAfterPrefix: 'Open the project folder (shown after ',
    cliAfterMid: ') with Claude Code, Gemini CLI, or Codex. Ask it to read ',
    cliAfterMid2:
      ' first, then make changes and run this inside that folder to send them back to ',
    cliAfterEnd: ':',
    cliPullDirTipPrefix:
      'If the project changed on the site since you downloaded it, run ',
    cliPullDirTipMid: ' inside that folder (your local edits move to ',
    cliPullDirTipEnd: ' so you can re-apply them before saving).',
    cliNodeNotePrefix:
      'Needs Node.js 18 or newer (free from nodejs.org). If step 1 is not allowed on your computer, type ',
    cliNodeNoteMid: ' in place of ',
    cliNodeNoteEnd: '.',
    promptHeading: 'Want your AI to set it up for you?',
    promptBody: ' Copy this prompt into Claude, Gemini, or ChatGPT.',
    copyPrompt: 'Copy prompt',
    copiedPrompt: 'Copied!',
    selectPrompt: 'Select prompt',
    copyBtn: 'Copy',
    copiedBtn: 'Copied',
    selectBtn: 'Select text',
    copyAria: (target: string) => `Copy ${target}`,
    copiedAria: (target: string) => `Copied ${target}`,
    selectAria: (target: string) => `Select ${target} to copy`,
    copiedStatus: (target: string) => `Copied ${target} to clipboard.`,
    selectedStatus: (target: string) =>
      `Clipboard is blocked. Selected ${target} so you can copy it.`,
    promptCopiedStatus: 'Setup prompt copied to clipboard.',
    promptRevealedStatus:
      'Clipboard is blocked. The setup prompt is shown and selected below so you can copy it.'
  },
  ko: {
    modalTitle: '가지고 있는 AI 구독으로 만들기',
    freeBadge: '트윈클 AI 에너지 소모 없음',
    close: '닫기',
    tablistAria: 'AI 연결 방법 선택',
    tabConnect: '1클릭 연결',
    tabCli: '터미널 (lumine-cli)',
    connectLeadStrong: 'Claude, ChatGPT, Cursor, VS Code에서 바로 연결됩니다',
    connectLeadRest:
      ' — 터미널 없이 아이패드·크롬북·웹에서도 사용할 수 있고, 이미 사용 중인 AI 구독을 그대로 쓰기 때문에 ',
    connectLeadFree: '트윈클 AI 에너지는 전혀 들지 않습니다',
    connectorLabel: '연결 주소',
    copyUrl: '주소 복사',
    copiedUrl: '복사됨!',
    selectUrl: '주소 선택',
    connectSteps: [
      {
        title: '사용 중인 AI 앱에 위 연결 주소를 추가하세요',
        body: 'Claude, ChatGPT, Cursor 또는 VS Code에서 사용자 지정 커넥터를 추가하고 위 주소를 붙여 넣으세요.'
      },
      {
        title: '트윈클에 로그인하고 허용을 누르세요',
        body: '브라우저에 트윈클 권한 확인 화면이 열립니다. 허용할 항목을 고른 뒤 허용을 누르면 연결이 끝납니다.'
      },
      {
        title: 'Lumine 앱을 만들거나 학습 기록을 연결해 보세요',
        body: '내 Lumine 앱을 자유롭게 만들거나, 원하면 읽기 전용 학습 기록을 켜서 맞춤 튜터링에 활용할 수 있습니다. 트윈클 AI 에너지는 전혀 들지 않습니다.'
      }
    ],
    safetyHeading: '아이와 부모님을 위한 안전 장치',
    safetyItems: [
      '직접 확인하기 전에는 앱을 공개(게시)할 수 없습니다',
      '코인이나 트윈클 AI 에너지를 사용할 수 없습니다',
      '개인 채팅·메시지(Zero, Ciel 대화 포함)를 읽을 수 없습니다',
      '다른 회원의 작품이나 프로필에 접근할 수 없습니다'
    ],
    manageTitle: '연결된 AI 앱 관리',
    manageSub: '연결된 앱을 확인하거나 언제든 한 번에 연결을 해제할 수 있습니다.',
    cliLeadStrong: '컴퓨터 폴더에서 직접 작업하고 싶으신가요?',
    cliLeadRest:
      ' 터미널에서 Claude Code, Gemini CLI, Codex와 함께 작업할 수 있으며, ',
    cliLeadFree: '트윈클 AI 에너지는 전혀 들지 않습니다',
    cliAfterHeading: '트윈클에 변경 사항 저장하기',
    cliAfterPrefix: '내려받기 후 표시되는 폴더(',
    cliAfterMid: ')를 Claude Code, Gemini CLI 또는 Codex로 열고, 먼저 ',
    cliAfterMid2:
      '를 읽게 한 뒤 수정하세요. 마음에 들면 해당 폴더 안에서 아래 명령으로 ',
    cliAfterEnd: '에 저장합니다:',
    cliPullDirTipPrefix:
      '내려받은 뒤 웹에서 프로젝트가 바뀌었다면, 해당 폴더 안에서 ',
    cliPullDirTipMid: '를 실행하세요(수정하던 파일은 ',
    cliPullDirTipEnd:
      '에 안전하게 백업되므로 다시 반영한 뒤 저장할 수 있습니다).',
    cliNodeNotePrefix:
      'Node.js 18 이상이 필요합니다(nodejs.org 무료 설치). 1단계 전역 설치가 막혀 있다면 ',
    cliNodeNoteMid: '를 ',
    cliNodeNoteEnd: ' 대신 입력해 실행하세요.',
    promptHeading: 'AI가 직접 설정해 주길 원하시나요?',
    promptBody: ' 아래 안내문을 Claude, Gemini 또는 ChatGPT에 붙여 넣으세요.',
    copyPrompt: '안내문 복사',
    copiedPrompt: '복사됨!',
    selectPrompt: '안내문 선택',
    copyBtn: '복사',
    copiedBtn: '복사됨',
    selectBtn: '직접 선택',
    copyAria: (target: string) => `${target} 복사`,
    copiedAria: (target: string) => `${target} 복사됨`,
    selectAria: (target: string) => `복사할 수 있도록 ${target} 선택`,
    copiedStatus: (target: string) => `${target}이(가) 클립보드에 복사되었습니다.`,
    selectedStatus: (target: string) =>
      `클립보드 접근이 제한되어 ${target}을(를) 선택했습니다. 직접 복사해 주세요.`,
    promptCopiedStatus: '설정 안내문이 클립보드에 복사되었습니다.',
    promptRevealedStatus:
      '클립보드 접근이 제한되어 아래에 설정 안내문을 표시하고 선택했습니다. 직접 복사해 주세요.'
  }
} as const;

export default function LumineCliSetupModal({
  buildId,
  lang = 'en',
  initialTab = 'connect',
  onHide,
  onNavigateAway
}: {
  buildId?: number | null;
  lang?: ByoSetupLang;
  initialTab?: ByoSetupTab;
  onHide: () => void;
  onNavigateAway?: () => void;
}) {
  const navigate = useNavigate();
  const t = MODAL_COPY[lang];
  const steps = getLumineCliSetupSteps(buildId, lang);
  const hasBuild =
    typeof buildId === 'number' && Number.isInteger(buildId) && buildId > 0;
  const [activeTab, setActiveTab] = useState<ByoSetupTab>(initialTab);
  const [copiedKey, setCopiedKey] = useState('');
  const [liveStatus, setLiveStatus] = useState('');
  const [promptTextShown, setPromptTextShown] = useState(false);
  const mountedRef = useRef(true);
  const copyResetTimerRef = useRef<number | null>(null);
  const connectTabRef = useRef<HTMLButtonElement | null>(null);
  const cliTabRef = useRef<HTMLButtonElement | null>(null);
  const mcpUrlRef = useRef<HTMLElement | null>(null);
  const promptPreRef = useRef<HTMLPreElement | null>(null);
  const prompt = hasBuild
    ? buildLumineCliSetupPrompt({
        buildId: buildId as number,
        origin:
          typeof window !== 'undefined'
            ? window.location.origin
            : 'https://www.twinkle.network'
      })
    : '';

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyResetTimerRef.current) {
        window.clearTimeout(copyResetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (promptTextShown && promptPreRef.current) {
      selectElementText(promptPreRef.current);
    }
  }, [promptTextShown]);

  const urlCopyState = getCopyState('mcp-url');
  const promptCopyState = getCopyState('prompt');

  return (
    <Modal
      modalKey="LumineCliSetupModal"
      isOpen
      onClose={onHide}
      hasHeader
      aria-label={t.modalTitle}
      header={
        <div className={modalHeaderClass} lang={lang}>
          <div className={modalBrandRowClass}>
            <div className={modalLogoWrapClass}>
              <TwinkleLogo
                alwaysVisible
                linkHome={false}
                style={{ width: 'auto' }}
              />
            </div>
            <span className={headerBadgeClass}>{t.freeBadge}</span>
          </div>
          <div className={modalTitleClass}>{t.modalTitle}</div>
        </div>
      }
      size="md"
      footer={
        <Button variant="ghost" uppercase={false} onClick={onHide}>
          {t.close}
        </Button>
      }
    >
      <div
        className={contentClass}
        lang={lang}
        data-testid="lumine-cli-setup"
      >
        <div role="status" aria-live="polite" className={srOnlyClass}>
          {liveStatus}
        </div>

        <div
          className={tabListClass}
          role="tablist"
          aria-label={t.tablistAria}
          onKeyDown={handleTabKeyDown}
        >
          <button
            ref={connectTabRef}
            type="button"
            id="byo-tab-connect"
            role="tab"
            aria-selected={activeTab === 'connect'}
            aria-controls="byo-panel-connect"
            tabIndex={activeTab === 'connect' ? 0 : -1}
            className={cx(
              tabButtonClass,
              activeTab === 'connect' && activeTabClass
            )}
            onClick={() => setActiveTab('connect')}
            data-testid="byo-tab-connect"
          >
            <Icon icon="link" />
            <span>{t.tabConnect}</span>
          </button>
          <button
            ref={cliTabRef}
            type="button"
            id="byo-tab-cli"
            role="tab"
            aria-selected={activeTab === 'cli'}
            aria-controls="byo-panel-cli"
            tabIndex={activeTab === 'cli' ? 0 : -1}
            className={cx(
              tabButtonClass,
              activeTab === 'cli' && activeTabClass
            )}
            onClick={() => setActiveTab('cli')}
            data-testid="byo-tab-cli"
          >
            <Icon icon="laptop-code" />
            <span>{t.tabCli}</span>
          </button>
        </div>

        {activeTab === 'connect' ? (
          <div
            id="byo-panel-connect"
            role="tabpanel"
            aria-labelledby="byo-tab-connect"
            className={panelClass}
            data-testid="byo-panel-connect"
          >
            <p className={leadClass}>
              <strong>{t.connectLeadStrong}</strong>
              {t.connectLeadRest}
              <span className={freeTextClass}>{t.connectLeadFree}</span>.
            </p>

            <div className={connectorBoxClass}>
              <div className={connectorHeaderClass}>
                <span className={connectorLabelClass}>{t.connectorLabel}</span>
              </div>
              <div className={connectorRowClass}>
                <code
                  ref={mcpUrlRef}
                  className={connectorUrlClass}
                  data-testid="byo-mcp-url"
                >
                  {LUMINE_REMOTE_MCP_URL}
                </code>
                <button
                  type="button"
                  className={primaryCopyButtonClass}
                  onClick={() =>
                    handleCopy('mcp-url', LUMINE_REMOTE_MCP_URL, {
                      element: mcpUrlRef.current
                    })
                  }
                  aria-label={
                    urlCopyState === 'copied'
                      ? t.copiedAria(LUMINE_REMOTE_MCP_URL)
                      : urlCopyState === 'failed'
                        ? t.selectAria(LUMINE_REMOTE_MCP_URL)
                        : t.copyAria(LUMINE_REMOTE_MCP_URL)
                  }
                  data-testid="byo-copy-mcp-url"
                >
                  <Icon icon={urlCopyState === 'copied' ? 'check' : 'copy'} />
                  <span>
                    {urlCopyState === 'copied'
                      ? t.copiedUrl
                      : urlCopyState === 'failed'
                        ? t.selectUrl
                        : t.copyUrl}
                  </span>
                </button>
              </div>
            </div>

            <ol className={stepListClass}>
              {t.connectSteps.map((step, index) => (
                <li key={step.title} className={stepClass}>
                  <span className={stepNumberClass}>{index + 1}</span>
                  <div className={stepBodyClass}>
                    <div className={stepLabelClass}>{step.title}</div>
                    <p className={stepDescClass}>{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className={safetyBoxClass}>
              <div className={safetyHeaderClass}>
                <span className={safetyIconClass} aria-hidden="true">
                  <Icon icon="lock" />
                </span>
                <strong>{t.safetyHeading}</strong>
              </div>
              <ul className={safetyListClass}>
                {t.safetyItems.map((item) => (
                  <li key={item}>
                    <Icon icon="check" className={safetyCheckClass} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <a
              href={LUMINE_MCP_CONNECTIONS_PATH}
              className={manageLinkClass}
              onClick={handleOpenConnections}
              data-testid="byo-manage-connections-link"
            >
              <span className={manageIconClass} aria-hidden="true">
                <Icon icon="sliders-h" />
              </span>
              <span className={manageTextClass}>
                <strong>{t.manageTitle}</strong>
                <span>{t.manageSub}</span>
              </span>
              <Icon icon="arrow-right" className={manageArrowClass} />
            </a>
          </div>
        ) : (
          <div
            id="byo-panel-cli"
            role="tabpanel"
            aria-labelledby="byo-tab-cli"
            className={cx(panelClass, cliPanelClass)}
            data-testid="byo-panel-cli"
          >
            <p className={leadClass}>
              <strong>{t.cliLeadStrong}</strong>
              {t.cliLeadRest}
              <span className={freeTextClass}>{t.cliLeadFree}</span>.
            </p>

            <ol className={cx(stepListClass, cliStepListClass)}>
              {steps.map((step, index) => (
                <li key={step.command} className={stepClass}>
                  <span className={stepNumberClass}>{index + 1}</span>
                  <div className={stepBodyClass}>
                    <div className={stepLabelClass}>{step.label}</div>
                    <CommandRow
                      command={step.command}
                      copyState={getCopyState(`cmd:${step.command}`)}
                      copyLabel={t.copyBtn}
                      copiedLabel={t.copiedBtn}
                      selectLabel={t.selectBtn}
                      copyAria={t.copyAria(step.command)}
                      copiedAria={t.copiedAria(step.command)}
                      selectAria={t.selectAria(step.command)}
                      onCopy={(el) =>
                        handleCopy(`cmd:${step.command}`, step.command, {
                          element: el
                        })
                      }
                    />
                  </div>
                </li>
              ))}
            </ol>

            <div className={afterClass}>
              <div className={stepLabelClass}>{t.cliAfterHeading}</div>
              <p className={afterBodyClass}>
                {t.cliAfterPrefix}
                <code>Next: cd</code>
                {t.cliAfterMid}
                <code>AGENTS.md</code>
                {t.cliAfterMid2}
                {lang === 'ko' ? '트윈클' : SITE_NAME}
                {t.cliAfterEnd}
              </p>
              <CommandRow
                command={LUMINE_CLI_SAVE_COMMAND}
                copyState={getCopyState(`cmd:${LUMINE_CLI_SAVE_COMMAND}`)}
                copyLabel={t.copyBtn}
                copiedLabel={t.copiedBtn}
                selectLabel={t.selectBtn}
                copyAria={t.copyAria(LUMINE_CLI_SAVE_COMMAND)}
                copiedAria={t.copiedAria(LUMINE_CLI_SAVE_COMMAND)}
                selectAria={t.selectAria(LUMINE_CLI_SAVE_COMMAND)}
                onCopy={(el) =>
                  handleCopy(
                    `cmd:${LUMINE_CLI_SAVE_COMMAND}`,
                    LUMINE_CLI_SAVE_COMMAND,
                    { element: el }
                  )
                }
              />
            </div>

            <div className={pullDirBoxClass}>
              <p className={noteClass}>
                {t.cliPullDirTipPrefix}
                <code>{LUMINE_CLI_PULL_DIR_COMMAND}</code>
                {t.cliPullDirTipMid}
                <code>.twinkle/removed/</code>
                {t.cliPullDirTipEnd}
              </p>
              <CommandRow
                command={LUMINE_CLI_PULL_DIR_COMMAND}
                copyState={getCopyState(`cmd:${LUMINE_CLI_PULL_DIR_COMMAND}`)}
                copyLabel={t.copyBtn}
                copiedLabel={t.copiedBtn}
                selectLabel={t.selectBtn}
                copyAria={t.copyAria(LUMINE_CLI_PULL_DIR_COMMAND)}
                copiedAria={t.copiedAria(LUMINE_CLI_PULL_DIR_COMMAND)}
                selectAria={t.selectAria(LUMINE_CLI_PULL_DIR_COMMAND)}
                onCopy={(el) =>
                  handleCopy(
                    `cmd:${LUMINE_CLI_PULL_DIR_COMMAND}`,
                    LUMINE_CLI_PULL_DIR_COMMAND,
                    { element: el }
                  )
                }
              />
            </div>

            <p className={noteClass}>
              {t.cliNodeNotePrefix}
              <code>{LUMINE_CLI_NPX_PREFIX}</code>
              {t.cliNodeNoteMid}
              <code>lumine</code>
              {t.cliNodeNoteEnd}
            </p>

            {hasBuild ? (
              <div className={promptBoxClass}>
                <div className={promptTextClass}>
                  <strong>{t.promptHeading}</strong>
                  {t.promptBody}
                </div>
                <Button
                  color="logoBlue"
                  variant="soft"
                  tone="flat"
                  size="sm"
                  uppercase={false}
                  onClick={() =>
                    handleCopy('prompt', prompt, {
                      isPrompt: true,
                      element: promptPreRef.current
                    })
                  }
                >
                  <Icon icon={promptCopyState === 'copied' ? 'check' : 'copy'} />
                  <span>
                    {promptCopyState === 'copied'
                      ? t.copiedPrompt
                      : promptCopyState === 'failed'
                        ? t.selectPrompt
                        : t.copyPrompt}
                  </span>
                </Button>
                {promptTextShown ? (
                  <pre ref={promptPreRef} className={promptPreClass}>
                    {prompt}
                  </pre>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </Modal>
  );

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (
      event.key === 'ArrowRight' ||
      event.key === 'ArrowLeft' ||
      event.key === 'Home' ||
      event.key === 'End'
    ) {
      event.preventDefault();
      const nextTab: ByoSetupTab =
        event.key === 'Home'
          ? 'connect'
          : event.key === 'End'
            ? 'cli'
            : activeTab === 'connect'
              ? 'cli'
              : 'connect';
      setActiveTab(nextTab);
      if (nextTab === 'connect') {
        connectTabRef.current?.focus();
      } else {
        cliTabRef.current?.focus();
      }
    }
  }

  function handleOpenConnections(event: React.MouseEvent<HTMLAnchorElement>) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    onHide();
    onNavigateAway?.();
    navigate(LUMINE_MCP_CONNECTIONS_PATH);
  }

  function getCopyState(key: string): CopyState {
    if (copiedKey === key) return 'copied';
    if (copiedKey === `failed:${key}`) return 'failed';
    return 'idle';
  }

  function scheduleCopiedReset(delayMs: number) {
    if (copyResetTimerRef.current) {
      window.clearTimeout(copyResetTimerRef.current);
    }
    copyResetTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setCopiedKey('');
    }, delayMs);
  }

  async function handleCopy(
    key: string,
    text: string,
    options?: { isPrompt?: boolean; element?: HTMLElement | null }
  ) {
    const isPrompt = Boolean(options?.isPrompt);
    const element = options?.element ?? null;

    // If a prior click already hit clipboard failure on this target, clicking
    // the "Select URL" / "Select text" / "Select prompt" button selects the
    // visible text directly instead of retrying a blocked clipboard write.
    if (copiedKey === `failed:${key}`) {
      if (isPrompt) {
        setPromptTextShown(true);
        selectElementText(promptPreRef.current);
        setLiveStatus(t.promptRevealedStatus);
      } else {
        selectElementText(element);
        setLiveStatus(t.selectedStatus(text));
      }
      scheduleCopiedReset(3500);
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
      if (!mountedRef.current) return;
      setCopiedKey(key);
      setLiveStatus(isPrompt ? t.promptCopiedStatus : t.copiedStatus(text));
      scheduleCopiedReset(2000);
    } catch {
      if (!mountedRef.current) return;
      // Clipboard can be blocked (school Chromebooks, WebViews, non-HTTPS):
      // select the text programmatically so a single Cmd/Ctrl+C copies it,
      // and reveal + select the prompt text when copying the setup prompt.
      setCopiedKey(`failed:${key}`);
      if (isPrompt) {
        setPromptTextShown(true);
        selectElementText(promptPreRef.current);
        setLiveStatus(t.promptRevealedStatus);
      } else {
        selectElementText(element);
        setLiveStatus(t.selectedStatus(text));
      }
      scheduleCopiedReset(3500);
    }
  }
}

type CopyState = 'idle' | 'copied' | 'failed';

function CommandRow({
  command,
  copyState,
  copyLabel,
  copiedLabel,
  selectLabel,
  copyAria,
  copiedAria,
  selectAria,
  onCopy
}: {
  command: string;
  copyState: CopyState;
  copyLabel: string;
  copiedLabel: string;
  selectLabel: string;
  copyAria: string;
  copiedAria: string;
  selectAria: string;
  onCopy: (codeEl: HTMLElement | null) => void;
}) {
  const codeRef = useRef<HTMLElement | null>(null);
  const label =
    copyState === 'copied'
      ? copiedLabel
      : copyState === 'failed'
        ? selectLabel
        : copyLabel;
  const ariaLabel =
    copyState === 'copied'
      ? copiedAria
      : copyState === 'failed'
        ? selectAria
        : copyAria;

  return (
    <div className={commandRowClass}>
      <code ref={codeRef} className={commandClass}>
        {command}
      </code>
      <button
        type="button"
        className={copyButtonClass}
        onClick={() => onCopy(codeRef.current)}
        aria-label={ariaLabel}
      >
        <Icon icon={copyState === 'copied' ? 'check' : 'copy'} />
        <span>{label}</span>
      </button>
    </div>
  );
}

const srOnlyClass = css`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`;

const modalHeaderClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  text-align: left;
  min-width: 0;
`;

const modalBrandRowClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.7rem;
`;

const modalLogoWrapClass = css`
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
`;

const headerBadgeClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.18rem 0.65rem;
  border: 1px solid #b7e6b9;
  border-radius: 999px;
  background: #eaf8eb;
  color: #1d7a20;
  font-size: 1.15rem;
  font-weight: 800;
  line-height: 1.3;
  white-space: nowrap;
`;

const modalTitleClass = css`
  color: #0f172a;
  font-size: 1.95rem;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.02em;

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.7rem;
  }
`;

const contentClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  color: #1e293b;
  text-align: left;

  &:lang(ko) {
    word-break: keep-all;
  }
`;

const tabListClass = css`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.35rem;
  padding: 0.35rem;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #f5f7fa;
`;

const tabButtonClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  min-height: 3.8rem;
  padding: 0.6rem 0.9rem;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: #64748b;
  font-size: 1.3rem;
  font-weight: 700;
  line-height: 1.25;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    color: #0f172a;
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 1px;
  }

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.2rem;
    padding: 0.55rem 0.6rem;
    gap: 0.4rem;
    white-space: normal;
    text-align: center;
  }
`;

const activeTabClass = css`
  background: #ffffff;
  border-color: #e2e8f0;
  color: #0f172a;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);

  svg {
    color: ${Color.logoBlue()};
  }
`;

const panelClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  min-width: 0;
`;

const cliPanelClass = css`
  gap: 0.9rem;
`;

const cliStepListClass = css`
  gap: 0.65rem;
`;

const leadClass = css`
  margin: 0;
  font-size: 1.35rem;
  line-height: 1.55;
  color: #334155;

  strong {
    color: #0f172a;
  }
`;

const freeTextClass = css`
  color: #1d7a20;
  font-weight: 800;
`;

const connectorBoxClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 1.1rem 1.2rem;
  border: 1px solid #d4e4fb;
  border-radius: 12px;
  background: #f5f7fa;
`;

const connectorHeaderClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
`;

const connectorLabelClass = css`
  color: #2a6fc9;
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  text-transform: uppercase;
`;

const connectorRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.7rem;

  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    align-items: stretch;
  }
`;

const connectorUrlClass = css`
  flex: 1;
  min-width: 0;
  padding: 0.8rem 1rem;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  background: #ffffff;
  color: #0f172a;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 1.3rem;
  font-weight: 600;
  overflow-x: auto;
  white-space: nowrap;
  user-select: all;

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.2rem;
    padding: 0.75rem 0.85rem;
  }
`;

const primaryCopyButtonClass = css`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 3.9rem;
  padding: 0 1.4rem;
  border: 0;
  border-radius: 9px;
  background: ${Color.logoBlue()};
  color: #ffffff;
  font-size: 1.3rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 0 #2a6fc9;
  transition: background-color 0.15s ease;

  &:hover,
  &:focus-visible {
    background: #2f7ce0;
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }

  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
  }
`;

const stepListClass = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
`;

const stepClass = css`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.8rem;
  align-items: start;
`;

const stepNumberClass = css`
  width: 2.2rem;
  height: 2.2rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: ${Color.logoBlue()};
  color: #ffffff;
  font-size: 1.15rem;
  font-weight: 800;
  margin-top: 0.05rem;
  flex-shrink: 0;
`;

const stepBodyClass = css`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
`;

const stepLabelClass = css`
  font-size: 1.3rem;
  font-weight: 800;
  line-height: 1.4;
  color: #0f172a;

  code {
    padding: 0.05rem 0.35rem;
    border: 1px solid #e2e8f0;
    border-radius: 5px;
    background: #f5f7fa;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.92em;
    font-weight: 600;
    white-space: nowrap;
  }
`;

const stepDescClass = css`
  margin: 0;
  font-size: 1.25rem;
  line-height: 1.5;
  color: #475569;
`;

const safetyBoxClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  padding: 1.1rem 1.2rem;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #f5f7fa;
`;

const safetyHeaderClass = css`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  color: #0f172a;
  font-size: 1.3rem;
`;

const safetyIconClass = css`
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 8px;
  background: #eaf8eb;
  color: #1d7a20;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.15rem;
  flex-shrink: 0;
`;

const safetyListClass = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.55rem 1rem;

  li {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    font-size: 1.2rem;
    line-height: 1.45;
    color: #334155;
  }

  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const safetyCheckClass = css`
  color: #28b62c;
  margin-top: 0.25rem;
  flex-shrink: 0;
  font-size: 1.1rem;
`;

const manageLinkClass = css`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.85rem;
  padding: 0.95rem 1.1rem;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #ffffff;
  color: #0f172a;
  text-decoration: none;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;

  &:hover,
  &:focus-visible {
    background: #f5f7fa;
    border-color: ${Color.logoBlue(0.55)};
    text-decoration: none;
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }
`;

const manageIconClass = css`
  width: 2.8rem;
  height: 2.8rem;
  border-radius: 9px;
  background: #eaf3fe;
  color: ${Color.logoBlue()};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.2rem;
  flex-shrink: 0;
`;

const manageTextClass = css`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;

  strong {
    font-size: 1.3rem;
    font-weight: 800;
    color: #0f172a;
    line-height: 1.3;
  }

  span {
    font-size: 1.15rem;
    color: #64748b;
    line-height: 1.4;
  }
`;

const manageArrowClass = css`
  color: ${Color.logoBlue()};
  font-size: 1.2rem;
  flex-shrink: 0;
`;

const commandRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.45rem 0.45rem 0.45rem 0.85rem;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  background: #f5f7fa;
`;

const commandClass = css`
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  white-space: nowrap;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 1.25rem;
  color: #0f172a;
  user-select: all;
`;

const copyButtonClass = css`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.8rem;
  border: 1px solid ${Color.logoBlue(0.35)};
  border-radius: 7px;
  background: #ffffff;
  color: ${Color.logoBlue()};
  font-size: 1.1rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;

  &:hover,
  &:focus-visible {
    border-color: ${Color.logoBlue(0.6)};
    background: #eaf3fe;
  }
`;

const afterClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding-top: 0.85rem;
  border-top: 1px solid #e2e8f0;
`;

const afterBodyClass = css`
  margin: 0;
  font-size: 1.2rem;
  font-weight: 400;
  line-height: 1.5;
  color: #475569;

  code {
    padding: 0.05rem 0.35rem;
    border: 1px solid #e2e8f0;
    border-radius: 5px;
    background: #f5f7fa;
    color: #0f172a;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.92em;
    font-weight: 600;
    white-space: nowrap;
  }
`;

const pullDirBoxClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.8rem 0.95rem;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #ffffff;
`;

const noteClass = css`
  margin: 0;
  color: #64748b;
  font-size: 1.15rem;
  line-height: 1.5;

  code {
    padding: 0.05rem 0.35rem;
    border: 1px solid #e2e8f0;
    border-radius: 5px;
    background: #f5f7fa;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.92em;
    color: #0f172a;
    white-space: nowrap;
  }
`;

const promptBoxClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1rem 1.1rem;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f5f7fa;

  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    align-items: stretch;
  }
`;

const promptTextClass = css`
  flex: 1 1 18rem;
  font-size: 1.25rem;
  line-height: 1.45;
  color: #334155;

  strong {
    color: #0f172a;
  }

  @media (max-width: ${mobileMaxWidth}) {
    flex: 0 0 auto;
  }
`;

const promptPreClass = css`
  flex: 1 1 100%;

  @media (max-width: ${mobileMaxWidth}) {
    flex: 0 0 auto;
  }

  margin: 0;
  padding: 0.85rem;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  font-size: 1.15rem;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  user-select: all;
`;
