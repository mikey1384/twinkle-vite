import { SITE_NAME } from '~/constants/siteBrand';

// Hosted Remote MCP connector URL and local CLI commands for building with a
// member's own AI subscription (Claude, ChatGPT, Cursor, VS Code, Gemini CLI,
// or Codex) using $0 Twinkle AI Energy.
export const LUMINE_REMOTE_MCP_URL = 'https://api.twinkle.network/mcp';
export const LUMINE_MCP_CONNECTIONS_PATH = '/mcp/connections';

export interface LumineCliCommandStep {
  label: string;
  command: string;
}

export const LUMINE_CLI_INSTALL_COMMAND = 'npm i -g @stage5/lumine';
export const LUMINE_CLI_NPX_PREFIX = 'npx @stage5/lumine@latest';
export const LUMINE_CLI_SAVE_COMMAND = 'lumine save';
export const LUMINE_CLI_PULL_DIR_COMMAND = 'lumine pull --dir .';

export type ByoSetupLang = 'en' | 'ko';

export function getLumineCliSetupSteps(
  buildId?: number | null,
  lang: ByoSetupLang = 'en'
): LumineCliCommandStep[] {
  const validBuildId =
    typeof buildId === 'number' && Number.isInteger(buildId) && buildId > 0
      ? buildId
      : null;

  if (lang === 'ko') {
    return [
      { label: 'lumine-cli 설치하기', command: LUMINE_CLI_INSTALL_COMMAND },
      {
        label: '트윈클 계정으로 로그인하기',
        command: 'lumine login'
      },
      validBuildId
        ? {
            label: '이 프로젝트 내려받기',
            command: `lumine pull ${validBuildId}`
          }
        : {
            label: '내 프로젝트 중 하나를 골라 내려받기',
            command: 'lumine'
          }
    ];
  }

  return [
    { label: 'Install lumine-cli', command: LUMINE_CLI_INSTALL_COMMAND },
    {
      label: `Sign in with your ${SITE_NAME} account`,
      command: 'lumine login'
    },
    validBuildId
      ? {
          label: 'Download this project',
          command: `lumine pull ${validBuildId}`
        }
      : {
          label: 'Pick one of your projects and download it',
          command: 'lumine'
        }
  ];
}

export function buildLumineCliSetupPrompt({
  buildId,
  origin
}: {
  buildId: number;
  origin: string;
}) {
  const buildUrl = `${origin}/build/${buildId}`;
  return [
    `I build apps on ${SITE_NAME} with an AI called Lumine. I want to keep building my project on my own computer with my own AI subscription (Claude, Gemini or ChatGPT/Codex) so it uses no ${SITE_NAME} AI Energy. Please help me set it up.`,
    '',
    `1. Ask which AI tool I want to use (for example Claude Code, Gemini CLI or Codex). If it isn't installed and signed in with my subscription yet, walk me through it. Never ask me to paste a provider token into ${SITE_NAME}.`,
    `2. Install the Lumine CLI: ${LUMINE_CLI_INSTALL_COMMAND}  (if a global install isn't allowed, use "${LUMINE_CLI_NPX_PREFIX}" in place of "lumine" below)`,
    `3. Sign in to ${SITE_NAME}: lumine login`,
    `4. Download my project: lumine pull ${buildUrl}`,
    `5. The download prints the folder it used ("Next: cd ..."). Open that folder. It has AGENTS.md and CLAUDE.md with the ${SITE_NAME} Build rules and the SDK reference, so read those first. Make the changes I ask for in that folder.`,
    `6. When I'm happy, run this inside the project folder to send the changes back to ${SITE_NAME}: ${LUMINE_CLI_SAVE_COMMAND}`,
    `   If it says the project changed on ${SITE_NAME} since I downloaded it, run ${LUMINE_CLI_PULL_DIR_COMMAND} inside that folder (the --dir . matters; without it the files go into a new subfolder). That loads the newest files and moves my edited copies into .twinkle/removed/. Re-apply my changes from there (do not just save the pulled files, or my changes are lost), then run lumine save again. Never use --force unless I clearly ask to overwrite.`,
    `7. With Codex or Claude Code, I can also run Lumine's own build loop on my subscription from that folder: lumine agent --provider codex "<my request>" or lumine agent --provider claude-code "<my request>"`
  ].join('\n');
}
