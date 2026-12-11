import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const repo = fileURLToPath(new URL('..', import.meta.url));

function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    'playwright',
    path.join(os.homedir(), '.npm-packages/lib/node_modules/playwright')
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function launchBrowser() {
  const pw = loadPlaywright();
  if (!pw?.chromium) return null;
  try {
    return await pw.chromium.launch();
  } catch {
    try {
      return await pw.chromium.launch({ channel: 'chrome' });
    } catch {
      return null;
    }
  }
}

// Pull the real CSS of a caller's emotion class out of its source file, so the
// fixture tests the shipped styles instead of a hand-copied approximation.
function readCssBlock(file, name, replacements = {}) {
  const source = readFileSync(path.join(repo, file), 'utf8');
  const match = source.match(new RegExp(`const ${name} = css\`([^\`]*)\``));
  assert.ok(match, `${name} exists in ${file}`);
  return match[1].replace(/\$\{([^}]+)\}/g, (_, expr) => {
    assert.ok(expr in replacements, `no replacement for \${${expr}} in ${name}`);
    return replacements[expr];
  });
}

const tallText = Array.from({ length: 8 }, (_, i) => `Line ${i + 1} of a long note.`).join(' ');
const longName = 'Teacher' + 'x'.repeat(60);

async function compileFixture() {
  const stubs = {
    '~/contexts': `export const useAppContext=fn=>fn({user:{state:{userObj:{}}}});
      export const useKeyContext=fn=>fn({myState:{userId:999}});
      export const useChatContext=fn=>fn({state:{chatStatus:{}}});`,
    '~/helpers': 'export const isMobile=()=>false;',
    '~/helpers/hiddenPresence': 'export const isActivityShown=()=>false;export const isPresenceHidden=()=>false;',
    '~/constants/defaultValues': 'export const cloudFrontURL="";',
    '~/components/Icon': 'export default ()=>null;',
    './StatusTag': 'export default ()=>null;',
    './ActivityBadge': 'export default ()=>null;'
  };
  const callerCss = {
    picked: readCssBlock('src/containers/Classrooms/AskTeacher.tsx', 'pickedClass', {
      borderRadius: '5px',
      'Color.black()': '#000'
    }),
    pickedName: readCssBlock('src/containers/Classrooms/AskTeacher.tsx', 'pickedNameClass'),
    extraNote: readCssBlock('src/components/Notification/MainFeeds/RewardsVault/RevealModal.tsx', 'extraNoteClass'),
    extraNoteBody: readCssBlock('src/components/Notification/MainFeeds/RewardsVault/RevealModal.tsx', 'extraNoteBodyClass')
  };
  const fixture = `
    import React from 'react';
    import {createRoot} from 'react-dom/client';
    import {css} from '@emotion/css';
    import ProfilePic from './src/components/ProfilePic';
    const cssText = ${JSON.stringify(callerCss)};
    const cls = Object.fromEntries(Object.entries(cssText).map(([k, v]) => [k, css(v)]));
    const text = ${JSON.stringify(tallText)};
    function Row({id, rowStyle, wrapStyle, children}){
      return <div data-case={id} style={{display:'flex',gap:'0.7rem',width:'220px',...rowStyle}}>
        <div data-pic style={wrapStyle?{...wrapStyle}:{display:'contents'}}>{children}</div>
        <div data-text style={{flex:1,minWidth:0,lineHeight:1.45}}>{text}</div>
      </div>;
    }
    function Fixture(){
      return <main>
        <Row id="stretch"><ProfilePic userId={1} size="2.6rem"/></Row>
        <div data-case="stretchDefault" style={{display:'flex',width:'300px'}}>
          <ProfilePic userId={1}/>
          <div data-text style={{height:'120px',flex:1}}/>
        </div>
        <Row id="center" rowStyle={{alignItems:'center'}}><ProfilePic userId={1} size="3.6rem"/></Row>
        <Row id="narrow" rowStyle={{width:'60px'}}><ProfilePic userId={1} size="2.6rem"/></Row>
        <Row id="styleWidth"><ProfilePic userId={1} style={{width:'3rem'}}/></Row>
        <div data-case="embedClamp" style={{display:'flex',alignItems:'center',justifyContent:'center',minWidth:0,width:'4.2rem',height:'4.2rem',border:'2px solid #fff',boxSizing:'border-box',overflow:'hidden',borderRadius:'999px'}}>
          <ProfilePic userId={1} style={{width:'5.45rem'}}/>
        </div>
        <div data-case="avatarVar" style={{width:'80px',height:'120px','--avatar':'50%'}}>
          <ProfilePic userId={1} size="var(--avatar)"/>
        </div>
        <div data-case="avatarVarFlex" style={{display:'flex',width:'80px',height:'120px','--avatar':'50%'}}>
          <ProfilePic userId={1} size="var(--avatar)"/>
        </div>
        <div data-case="percent" style={{width:'50px'}}><ProfilePic userId={1} style={{width:'100%'}}/></div>
        <div data-case="percentBoth" style={{width:'40px',height:'40px'}}><ProfilePic userId={1} style={{width:'100%',height:'100%'}}/></div>
        <div data-case="percentSize" style={{width:'64px'}}><ProfilePic userId={1} size="100%"/></div>
        <div data-case="className" style={{display:'flex',alignItems:'center'}}><div><ProfilePic userId={1} className="w4"/></div><span>{text}</span></div>
        <div data-case="classNameStretch" style={{display:'flex'}}><ProfilePic userId={1} className="w3"/><span data-text style={{width:'200px'}}>{text}</span></div>
        <div data-case="legacy" data-legacy style={{display:'flex',width:'220px'}}>
          <ProfilePic userId={1} size="2.6rem"/>
          <div data-text style={{flex:1,minWidth:0}}>{text}</div>
        </div>
        <div data-case="askTeacher" style={{width:'300px'}}>
          <div data-row className={cls.picked}>
            <ProfilePic userId={1} size="4.6rem"/>
            <b className={cls.pickedName} title=${JSON.stringify(longName)}>${longName}</b>
            <button style={{padding:'0.4rem 1rem',whiteSpace:'nowrap'}}>Change</button>
          </div>
        </div>
        <div data-case="revealModal" style={{width:'260px'}}>
          <div className={cls.extraNote}>
            <ProfilePic userId={1} size="2.6rem" activityBadgeShown={false}/>
            <div data-text className={cls.extraNoteBody}><span>someone</span> {text}</div>
          </div>
        </div>
      </main>;
    }
    createRoot(document.getElementById('root')).render(<Fixture/>);
  `;
  const result = await build({
    stdin: { contents: fixture, loader: 'tsx', resolveDir: repo },
    bundle: true, write: false, format: 'iife', platform: 'browser',
    alias: { '~': path.join(repo, 'src') },
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"development"' },
    plugins: [{ name: 'profile-pic-stubs', setup(builder) {
      builder.onResolve({ filter: /.*/ }, ({ path: name }) => stubs[name] ? { path: name, namespace: 'fixture' } : undefined);
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path: name }) => ({ contents: stubs[name], loader: 'jsx', resolveDir: repo }));
    } }]
  });
  return result.outputFiles[0].text;
}

// Chromium supports aspect-ratio, so emulate the @supports-not fallback by
// disabling aspect-ratio and applying the fallback declarations by hand.
const legacyCss = `
  [data-legacy] * { aspect-ratio: auto !important; }
`;

test('ProfilePic avatar stays a 1:1 circle for every caller layout (chromium)', { timeout: 60000 }, async (t) => {
  const browser = await launchBrowser();
  if (!browser) {
    t.skip('Playwright Chromium is not available');
    return;
  }
  try {
    const script = await compileFixture();
    const page = await browser.newPage({ viewport: { width: 800, height: 1400 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => route.request().url() === 'http://localhost:3000/'
      ? route.fulfill({ contentType: 'text/html', body: `<!doctype html><style>html{font-size:10px}body{margin:0;font-size:14px}main .w4{width:4rem}main .w3{width:3rem}${legacyCss}</style><div id="root"></div>` })
      : route.abort());
    await page.goto('http://localhost:3000/');
    await page.addScriptTag({ content: script });
    await page.waitForSelector('[data-case="revealModal"] img');
    // Apply the legacy fallback declarations to the legacy case's frame.
    await page.evaluate(() => {
      const frame = document.querySelector('[data-legacy] img').parentElement.parentElement;
      frame.style.height = '0';
      frame.style.paddingBottom = '100%';
    });
    const boxes = await page.evaluate(() => {
      const rect = el => {
        const r = el.getBoundingClientRect();
        return { w: r.width, h: r.height, top: r.top };
      };
      const out = {};
      for (const el of document.querySelectorAll('[data-case]')) {
        const img = el.querySelector('img');
        const circle = img.parentElement;
        const frame = circle.parentElement;
        const outer = frame.parentElement;
        const text = el.querySelector('[data-text]');
        const row = el.querySelector('[data-row]');
        out[el.dataset.case] = {
          img: rect(img),
          circle: rect(circle),
          frame: rect(frame),
          outer: rect(outer),
          text: text ? rect(text) : null,
          radius: getComputedStyle(circle).borderRadius,
          overflow: getComputedStyle(circle).overflow,
          row: row ? { scrollWidth: row.scrollWidth, clientWidth: row.clientWidth } : null
        };
      }
      return out;
    });
    const round = (name, size) => {
      const b = boxes[name];
      const info = JSON.stringify(b);
      for (const part of ['img', 'circle', 'frame']) {
        assert.ok(Math.abs(b[part].w - b[part].h) < 0.5, `${name} ${part} is square: ${info}`);
        assert.ok(Math.abs(b[part].w - size) < 0.5, `${name} ${part} is ${size}px: ${info}`);
      }
      assert.equal(b.radius, '50%', `${name} circle radius`);
      assert.equal(b.overflow, 'hidden', `${name} circle clips`);
    };
    const topAligned = name => {
      const b = boxes[name];
      assert.ok(Math.abs(b.circle.top - b.text.top) < 0.5, `${name} avatar sits at the top: ${JSON.stringify(b)}`);
    };

    // Unaligned (align-items: stretch) rows next to tall content.
    assert.ok(boxes.stretch.text.h > 26 * 2, 'text is multi-line and taller than the avatar');
    round('stretch', 26);
    topAligned('stretch');
    round('stretchDefault', 70);
    topAligned('stretchDefault');
    // align-items: center keeps it centered and square.
    round('center', 36);
    const c = boxes.center;
    assert.ok(Math.abs((c.circle.top + c.circle.h / 2) - (c.text.top + c.text.h / 2)) < 1, `center row avatar centered: ${JSON.stringify(c)}`);
    // Narrow row: flex-shrink: 0 keeps the width from being crushed.
    round('narrow', 26);
    round('styleWidth', 30);
    // CompactCommentEmbedPreview: 5.45rem avatar clamped by a 4.2rem bordered box.
    round('embedClamp', 38);
    assert.ok(Math.abs(boxes.embedClamp.outer.h - 38) < 0.5, `embed clamp outer is not stretched: ${JSON.stringify(boxes.embedClamp)}`);
    // var(--avatar) resolving to 50% inside an 80 x 120 box.
    round('avatarVar', 40);
    assert.ok(Math.abs(boxes.avatarVar.outer.h - 40) < 0.5, `avatarVar outer is 40 tall: ${JSON.stringify(boxes.avatarVar)}`);
    round('avatarVarFlex', 40);
    // Percentage sizes.
    round('percent', 50);
    round('percentBoth', 40);
    round('percentSize', 64);
    // className-sized callers (no size prop) follow their own width.
    round('className', 40);
    round('classNameStretch', 30);
    // Legacy no-aspect-ratio fallback (padding-bottom frame).
    round('legacy', 26);
    topAligned('legacy');
    // AskTeacher picked-teacher row at 300px with a long unbroken username.
    round('askTeacher', 46);
    const row = boxes.askTeacher.row;
    assert.ok(row.scrollWidth <= row.clientWidth, `AskTeacher row does not overflow: ${JSON.stringify(row)}`);
    // RevealModal extra note row: round 26px avatar aligned to the top.
    round('revealModal', 26);
    topAligned('revealModal');

    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
