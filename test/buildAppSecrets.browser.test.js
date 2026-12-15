import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE ||
    '/Users/mikey/.npm-packages/lib/node_modules/playwright'
);
const repo = fileURLToPath(new URL('..', import.meta.url));

const fixture = `
import React, { useRef, useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { createRoot } from 'react-dom/client';
import AppSecretsSheet from './src/containers/Build/Editor/AppSecretsSheet';
import SecretPromptBubble from './src/containers/Build/Editor/ChatPanel/SecretPromptBubble';
import { latestSecretRequest, appSecretRequest } from './src/containers/Build/Editor/ChatPanel/helpers/appSecretRequest';
import Composer from './src/containers/Build/Editor/ChatPanel/Composer';
import { DraftSecretNotice } from './src/containers/Build/Editor/ChatPanel/SecretNotice';
import AppSecretsParent from './src/containers/AppSecretsParent';
import { library } from '@fortawesome/fontawesome-svg-core';
import { faLock } from '@fortawesome/pro-solid-svg-icons/faLock';
import { faArrowLeft } from '@fortawesome/pro-solid-svg-icons/faArrowLeft';
import { faKey } from '@fortawesome/pro-solid-svg-icons/faKey';
import { faGlobe } from '@fortawesome/pro-solid-svg-icons/faGlobe';
import { faCheck } from '@fortawesome/pro-solid-svg-icons/faCheck';
import { faPlus } from '@fortawesome/pro-solid-svg-icons/faPlus';
library.add(faLock,faArrowLeft,faKey,faGlobe,faCheck,faPlus);
window.sent = [];
window.tests = [];
window.helpers = {
  auth: () => ({headers:{authorization:'mock-session'}}),
  getBuildApiToken: () => ({token:'test-token'}),
  fetchBuildSecret: (payload) => { window.tests.push(payload); return {data:{text:'ok'}}; }
};
function Studio() {
  const [open,setOpen]=useState(false);
  const [message,setMessage]=useState('');
  const [blocked,setBlocked]=useState(false);
  const onOpen=location.pathname==='/branch' ? undefined : ()=>setOpen(true);
  if (location.pathname === '/inline') {
    const assistant = {
      id: 12, role: 'assistant',
      content: 'Add your key here to connect your app.\\n\\n' +
        (location.search === '?deepseek' ? '🔒 Settings → App Secrets → DeepSeek' : '🔒 Settings → App Secrets → OpenAI')
    };
    const request = latestSecretRequest([assistant], false);
    return <main className="inline">
      <h2>Lumine</h2>
      <p>{appSecretRequest(assistant)?.content}</p>
      {request && !blocked && <SecretPromptBubble buildId={9} provider={request.provider}
        intercepted={false} blocked={false} onUseAI={()=>{}}
        onDismiss={()=>setBlocked(true)}
        onSendMessage={(...args)=>{window.sent.push(args);return true;}}/>}
      <textarea aria-label="Message Lumine" defaultValue="Unrelated draft" />
    </main>;
  }
  return <section className="workspace">
    <aside>
      <h2>Lumine</h2>
      {location.pathname==='/legacy' && <DraftSecretNotice path="/app.js" line={7} onOpen={onOpen}/>}
      <Composer isOwner buildId={9} referenceApps={[]} commentFeedback={[]} inputRef={useRef(null)}
        draftMessage={message} onDraftMessageChange={v=>{setMessage(v);setBlocked(false);}}
        onSubmitMessage={()=>window.sent.push(message)} secretNoticeShown={blocked}
        onSecretDetected={()=>{setBlocked(true);setMessage('');}} onOpenAppSecrets={onOpen} />
    </aside>
    <div/><div/>
    {open && <AppSecretsSheet buildId={9} onClose={()=>setOpen(false)}/>}
  </section>;
}
createRoot(document.getElementById('root')).render(<React.StrictMode>
  <MemoryRouter initialEntries={[location.pathname+location.hash]}>
    {location.pathname.endsWith('/parent') ? <AppSecretsParent/> : <Studio/>}
  </MemoryRouter>
</React.StrictMode>);
`;

async function bundle() {
  const output = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    alias: { '~': path.join(repo, 'src') },
    define: {
      'import.meta.env': '{"VITE_URL":"http://studio.test"}',
      'process.env.NODE_ENV': '"development"'
    },
    plugins: [
      {
        name: 'studio-fixture',
        setup(b) {
          // Leave the actual composer, guard, vault forms, consent and transport intact.
          b.onResolve(
            {
              filter:
                /^(~\/contexts|~\/components\/(LumineRescueEntry|LumineCliHighlight|AIDisabledNotice|Button|Buttons\/GameCTAButton|Build\/AppAddress\/checkout\/ui)|\.\/DomainParentConsent\/ParentConsentView|\.\/(AppReferencePicker|CommentFeedbackQuotes|AppReferenceChips))$/
            },
            (args) => ({ path: args.path, namespace: 'stub' })
          );
          b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
            contents: `
        import React from 'react';
        export const useAppContext = fn=>fn({requestHelpers:window.helpers});
        export const CheckoutSurface = ({children,topRight})=><>{topRight}{children}</>;
        export const ParentLangToggle = ({onMode})=><button onClick={()=>onMode('en')}>English</button>;
        export default function Stub(){return null;}
      `,
            loader: 'jsx',
            resolveDir: repo
          }));
        }
      }
    ]
  });
  return output.outputFiles[0].text;
}
const providers = [
  {
    provider: 'deepseek',
    operation: 'deepseek.chat',
    allowedHost: 'api.deepseek.com'
  },
  {
    provider: 'openai',
    operation: 'openai.text',
    allowedHost: 'api.openai.com'
  },
  {
    provider: 'openweather',
    operation: 'weather.current',
    allowedHost: 'api.openweathermap.org'
  }
];
const html = `<!doctype html><meta charset="utf-8"><style>
  * {box-sizing:border-box} html{font:10px system-ui} body{margin:0;background:#f3f5fa}
  .inline{max-width:380px;margin:auto;padding:12px;background:white;font-size:1.5rem}
  .inline p{white-space:pre-line}.inline textarea{width:100%;margin-top:12px}
  .workspace{height:calc(100dvh - 92px);margin:76px 16px 16px;position:relative;display:grid;grid-template-columns:380px 12px minmax(0,1fr);background:white}
  aside{display:flex;flex-direction:column;justify-content:space-between;min-width:0;padding:15px}
  @media (max-width:767px){.workspace{grid-template-columns:1fr}}
</style><div id="root"></div>`;
const sample = 'sk-proj-' + 'a1B2C3d4'.repeat(4);
test('Studio blocks chat keys and supports owner and parent actions at both widths', async () => {
  const script = await bundle();
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH
  });
  try {
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 375, height: 812 }
    ]) {
      const page = await browser.newPage({ viewport });
      page.setDefaultTimeout(4000);
      const errors = [];
      page.on('pageerror', (e) => {
        errors.push(e.message);
        console.error(e.message);
      });
      let inline = false,
        adult = true,
        status = 'none',
        secrets = [],
        requests = 0,
        decisions = 0,
        failedRequests = 0;
      await page.route('**/*', async (route) => {
        const req = route.request();
        const url = new URL(req.url());
        if (url.host !== 'studio.test') return route.abort();
        if (req.isNavigationRequest())
          return route.fulfill({ contentType: 'text/html', body: html });
        const body = req.postDataJSON();
        if (url.pathname === '/build/secrets/parent') {
          assert.equal(req.headers()['x-parent-token'], 'signed-test');
          if (req.method() === 'POST') {
            decisions++;
            status = body.action === 'approve' ? 'approved' : 'revoked';
          }
          return route.fulfill({
            json: { status, username: 'Maker', buildTitle: 'Clouds' }
          });
        }
        assert.equal(req.headers().authorization, 'mock-session');
        assert.match(url.pathname, /^\/build\/9\/secrets/);
        if (failedRequests > 0) {
          if (failedRequests-- === 2) {
            assert.equal(req.method(), 'PATCH');
            assert.deepEqual(body, { revision: 2, paused: true });
            return route.fulfill({
              status: 409,
              json: { code: 'stale_revision' }
            });
          }
          assert.equal(req.method(), 'GET');
          return route.fulfill({ status: 503, json: {} });
        }
        if (url.pathname.endsWith('/request')) {
          assert.deepEqual(
            body,
            requests++ ? {} : { email: 'parent@example.test' }
          );
          status = 'pending';
        } else if (req.method() === 'POST') {
          assert.deepEqual(body, {
            provider: inline ? 'openai' : 'deepseek',
            name: inline ? 'OPENAI_API_KEY' : 'DEEPSEEK_API_KEY',
            value: sample
          });
          secrets = [
            {
              ...providers[inline ? 1 : 0],
              id: 3,
              revision: 1,
              name: body.name,
              paused: false
            }
          ];
        } else if (req.method() === 'PUT') {
          assert.deepEqual(body, { revision: 1, value: sample + 'new' });
          secrets[0].revision++;
        } else if (req.method() === 'PATCH') {
          await new Promise((resolve) => setTimeout(resolve, 180));
          assert.deepEqual(body, {
            revision: secrets[0].revision,
            paused: !secrets[0].paused
          });
          secrets[0].revision++;
          secrets[0].paused = body.paused;
        } else if (req.method() === 'DELETE') {
          assert.deepEqual(body, { revision: 4 });
          secrets = [];
        }
        return route.fulfill({
          json: {
            secrets,
            eligibility: {
              isAdult: adult,
              parentApprovalStatus: status,
              canManageSecrets: adult || status === 'approved',
              parentEmailMasked: requests ? 'p•••@example.test' : null,
              supportedProviders: providers
            }
          }
        });
      });
      const show = async (path = '/') => {
        await page.goto('http://studio.test' + path);
        await page.addScriptTag({ content: script });
      };
      const check = async (state) => {
        const overflow = await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll(
              'dialog, dialog div, fieldset, article, form, main, [role="alert"]'
            )
          ].some((el) => el.scrollWidth > el.clientWidth + 1)
        );
        assert.equal(overflow, false, state);
        const shots =
          process.env.BUILD_SECRET_SCREENSHOTS || process.env.SECRET_SHOTS;
        if (shots)
          await page.screenshot({
            fullPage: state.startsWith('inline-'),
            path: path.join(shots, viewport.width + '-' + state + '.png')
          });
      };
      const button = (name) => page.getByRole('button', { name, exact: true });
      const click = (name) => button(name).click();
      const composer = page.getByRole('textbox', { name: 'Message Lumine' });
      await show('/branch');
      await composer.fill(sample);
      await page.getByText('The owner can connect keys on Main.').waitFor();
      assert.equal(await button('Open App Secrets').count(), 0);
      await show('/legacy');
      await page.getByText(/Preview is paused.*app\.js on line 7/).waitFor();
      await check('legacy');
      await click('Open App Secrets');
      await page.getByText('No keys yet').waitFor();
      await show();
      await composer.evaluate((el, s) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', s);
        if (
          el.dispatchEvent(
            new ClipboardEvent('paste', {
              clipboardData,
              bubbles: true,
              cancelable: true
            })
          )
        )
          throw new Error('paste was not blocked');
      }, sample);
      await button('Open App Secrets').waitFor();
      assert.equal(await composer.inputValue(), '');
      await check('notice');
      await click('Or use Twinkle’s built-in AI (no key needed)');
      assert.match(await composer.inputValue(), /Twinkle\.ai/);
      await composer.fill(sample);
      await composer.press('Enter');
      assert.equal(await composer.inputValue(), '');
      assert.ok(
        !(await page.evaluate(() => JSON.stringify(window.sent))).includes(
          sample
        )
      );
      await click('Open App Secrets');
      await page.getByText('No keys yet').waitFor();
      const box = await page.locator('dialog').boundingBox();
      assert.equal(box.x, viewport.width === 375 ? 0 : 408);
      assert.equal(box.width, viewport.width === 375 ? 375 : 856);
      await check('empty');
      await click('Add secret');
      const value = page.locator('[type=password]');
      assert.equal(await value.getAttribute('autocomplete'), 'off');
      await value.fill(sample);
      await page.locator('select').selectOption('openweather');
      assert.equal(await value.inputValue(), '');
      assert.equal(
        await page.getByLabel('Name').inputValue(),
        'OPENWEATHER_API_KEY'
      );
      assert.equal(
        await page.getByLabel('Only send to this website').inputValue(),
        'api.openweathermap.org'
      );
      await page.locator('select').selectOption('deepseek');
      await check('add');
      await value.fill(sample);
      await click('Save secret');
      await button('Replace').waitFor();
      await check('saved');
      await click('Replace');
      assert.equal(await value.inputValue(), '');
      await value.fill(sample + 'new');
      await click('Replace key');
      await click('Test with my key');
      await page.getByText('DeepSeek connected successfully.').waitFor();
      assert.deepEqual(await page.evaluate(() => window.tests), [
        {
          name: 'DEEPSEEK_API_KEY',
          buildId: 9,
          token: 'test-token',
          operation: 'deepseek.chat',
          input: { message: 'Reply with OK.' }
        }
      ]);
      failedRequests = 2;
      await click('Pause');
      await page.getByText(/This key changed in another window/).waitFor();
      await page.getByText('Saving changes…').waitFor({ state: 'hidden' });
      assert.equal(failedRequests, 0);
      assert.ok(await button('Replace').isVisible());
      assert.ok(await button('Pause').isEnabled());
      await check('refresh-error');
      await click('Pause');
      assert.ok(await button('Pause').isDisabled());
      await click('Resume');
      await button('Pause').waitFor();
      await click('Delete');
      await click('Delete key');
      await page.getByText('No keys yet').waitFor();
      await click('Back');
      adult = false;
      await click('Open App Secrets');
      await page.getByText('Parent Approval', { exact: true }).waitFor();
      assert.equal(await button('Add secret').count(), 0);
      await check('parent');
      await page.getByLabel('Parent’s email').fill('parent@example.test');
      await click('Send approval email');
      await page.getByText('Waiting for parent approval').waitFor();
      await click('Resend');
      await button('Resend').waitFor();
      await page.getByText('Approval email sent.').waitFor();
      assert.equal(requests, 2);
      await check('waiting');
      await show('/app-secrets/parent#token=signed-test&action=approve');
      await click('English');
      await button('Approve').waitFor();
      assert.equal(decisions, 0);
      await check('consent');
      await click('Approve');
      await click('Withdraw and pause all keys');
      await page.getByText(/Approval withdrawn/).waitFor();
      assert.equal(decisions, 2);
      inline = true;
      status = 'approved';
      await show('/inline?deepseek');
      await value.waitFor();
      assert.equal(await page.locator('select').inputValue(), 'deepseek');
      await page.getByText('Only sent to api.deepseek.com').waitFor();
      assert.ok(
        !(await page.locator('main').innerText()).includes('🔒 Settings → App Secrets → ')
      );
      await check('inline-deepseek');
      status = 'pending';
      await show('/inline');
      await page.getByText('Waiting for parent approval').waitFor();
      assert.equal(await value.count(), 0);
      assert.equal(await page.locator('dialog').count(), 0);
      await check('inline-pending');
      await composer.focus();
      status = 'approved';
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await value.waitFor();
      assert.equal(await page.locator('select').inputValue(), 'openai');
      assert.equal(
        await page.getByLabel('Name').inputValue(),
        'OPENAI_API_KEY'
      );
      await page.getByText('Only sent to api.openai.com').waitFor();
      assert.equal(await page.getByLabel('Name').isVisible(), false);
      assert.ok(await page.getByLabel('API key', { exact: true }).isVisible());
      assert.equal(
        await page
          .locator('[data-agent-off-limits="appSecrets"] input[type=password]')
          .count(),
        1
      );
      assert.ok(await composer.evaluate((el) => el === document.activeElement));
      await check('inline-add');
      await value.fill(sample);
      const previous = await value.elementHandle();
      await click('Dismiss');
      await value.waitFor({ state: 'detached' });
      assert.equal(await previous.evaluate((el) => el.value), '');
      assert.deepEqual(await page.evaluate(() => window.sent), []);
      await show('/inline');
      await value.fill(sample);
      await value.press('Enter');
      await button('Continue with Lumine').waitFor();
      assert.equal(await value.count(), 0);
      assert.deepEqual(await page.evaluate(() => [window.sent, window.tests]), [
        [],
        []
      ]);
      assert.ok(!(await page.locator('body').innerText()).includes(sample));
      await check('inline-saved');
      await click('Test with my key');
      await page.getByText('OpenAI connected successfully.').waitFor();
      assert.deepEqual(await page.evaluate(() => window.tests), [
        {
          name: 'OPENAI_API_KEY',
          buildId: 9,
          token: 'test-token',
          operation: 'openai.text',
          input: { message: 'Reply with OK.' }
        }
      ]);
      await click('Continue with Lumine');
      await button('Continue with Lumine').waitFor({ state: 'detached' });
      assert.equal(await composer.inputValue(), 'Unrelated draft');
      assert.deepEqual(await page.evaluate(() => window.sent), [
        ['Please continue using the App Secret named OPENAI_API_KEY.']
      ]);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
