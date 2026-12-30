import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE ||
    '/Users/mikey/.npm-packages/lib/node_modules/playwright'
);
const repo = fileURLToPath(new URL('..', import.meta.url));
const shots = process.env.MISSION_POSTER_SHOTS;
const feedSource = readFileSync(
  path.join(repo, 'src/containers/Home/Stories/FeedCard/index.tsx'),
  'utf8'
);
const cardStyles = feedSource.match(/const cardClass = css`[\s\S]*?\n`;/)[0];
const sizingStyle = `const sizingStyle = ${
  feedSource.match(/const sizingStyle = useMemo\(\(\) => \((\{[\s\S]*?\n  \})\)/)[1]
}`;

// The real feed body, target panel, rich text embed and content page pieces
const fixture = `
import React, {useState} from 'react';
// first, so the feed's own heading rules come after the poster's, as they can on the live site
import './src/components/MissionPoster';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {css} from '@emotion/css';
import {library} from '@fortawesome/fontawesome-svg-core';
import {faCheck,faCoins,faGlobe} from '@fortawesome/pro-solid-svg-icons';
import {Color,borderRadius,desktopMinWidth,mobileMaxWidth,tabletMaxWidth} from './src/constants/css';
import Body from './src/containers/Home/Stories/FeedCard/Body';
import TargetPassContent from './src/components/ContentPanel/TargetPassContent';
import PassContent from './src/components/ContentPanel/Body/PassContent';
import InternalComponent from './src/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent';
import {getFeedCardSizing} from './src/containers/Home/Stories/FeedCard/helpers/sizing';
const SHOWCASE_CARD_CLASS='home-feed-card--showcase';
${cardStyles}
const user={id:5,username:'lotte_giants'};
const missions={
 basics:{id:1,missionType:'basics',title:'Computer Basics',xpReward:5000,coinReward:500},
 long:{id:2,missionType:'system-prompt',title:'Design Your Own AI Character',xpReward:100000,coinReward:10000},
 task:{id:3,missionType:'time-travel',title:'Time Travel',isTask:1,xpReward:5000,coinReward:500,rootMission:{title:'Copy and Paste'}}
};
library.add(faCheck,faCoins,faGlobe);
function Fixture(){
 const [view,setView]=useState({place:'target',mission:'basics'});
 window.show=setView;
 const rootObj=missions[view.mission];
 const pass={id:9,contentId:9,contentType:'pass',rootType:'mission',rootId:rootObj.id,rootObj,uploader:user,loaded:true,timeStamp:Math.floor(Date.now()/1000)-600};
 window.pass=pass;
 if(view.place==='page')return <main className="fixture"><PassContent uploader={user} rootObj={rootObj} rootType="mission"/></main>;
 if(view.place==='page-target')return <main className="fixture"><TargetPassContent passContent={pass}/></main>;
 if(view.place==='message')return <main key={view.mission} className="fixture"><InternalComponent src="/mission-passes/9"/></main>;
 const comment=view.place==='feed'?pass:{id:2,contentId:2,contentType:'comment',loaded:true,uploader:{id:6,username:'ian19'},
  content:view.place==='target'?'ttf':(view.place==='embed'?'look at this, so cool!\\n\\n':'')+'![mission](https://www.twin-kle.com/mission-passes/9)',
  ...(view.place==='target'?{rootType:'pass',rootId:9}:{rootType:'user',rootId:0})};
 if(view.place==='embed-long')comment.content='I finally finished it after a really long afternoon and I am so proud of every single game in there. '.repeat(3)+comment.content;
 const quoted=view.place==='quoted'?{comment:{...comment,id:3,uploader:user,content:'I did it!\\n\\n![mission](https://www.twin-kle.com/mission-passes/9)'}}:{};
 if(view.place==='quoted')Object.assign(comment,{content:'congratulations!!',rootType:'subject',rootId:4,targetObj:quoted});
 if(view.place==='subject')Object.assign(comment,{contentType:'subject',title:'Who else finished this?',description:'Tell me which game was hardest.\\n\\n![mission](https://www.twin-kle.com/mission-passes/9)',content:''});
 const root=view.place==='target'?pass:view.place==='feed'?rootObj:view.place==='quoted'?{id:4,contentType:'subject',title:'Missions'}:{};
 const sizing=getFeedCardSizing({content:comment,rootObj:root,targetObj:quoted,userId:1});
 ${sizingStyle};
 return <main key={view.place+view.mission} className="fixture"><article className={cardClass} style={sizingStyle}>
  <header className="heading"><b>ian19 commented</b></header>
  <Body content={comment} rootObj={root} targetObj={quoted} loading={false} sizing={sizing} userId={1} onNavigate={()=>{}}/>
 </article></main>;
}
createRoot(document.getElementById('root')).render(<MemoryRouter><Fixture/></MemoryRouter>);
`;

const empty = 'export default ()=>null;';
const stubs = {
  '~/contexts':
    'const state={state:{},myState:{userId:1,level:20},user:{actions:{}},helpers:{checkUserChange:()=>false},requestHelpers:{},actions:{}};export const useAppContext=s=>s(state);export const useContentContext=s=>s(state);export const useKeyContext=s=>s(state);export const useMissionContext=s=>s(state);export const useChatContext=s=>s(state);export const useViewContext=s=>s(state);export const useProfileContext=s=>s(state);export const useHomeContext=s=>s(state);export const useBuildContext=s=>s(state);',
  '~/helpers':
    'export const isMobile=()=>false;export const isTablet=()=>false;export const determineUserCanRewardThis=()=>true;export const determineXpButtonDisabled=()=>false;export const scrollElementToCenter=()=>{};',
  '~/helpers/hooks':
    'export const useLazyLoad=()=>{};export const useLiveComment=v=>v;export const useContentState=({contentType})=>contentType==="pass"?window.pass:{};export const useMyLevel=()=>({canReward:true});',
  '~/helpers/hooks/useOwnerTrace': 'export const useOwnerFeedCardFrameCount=()=>{};',
  '~/helpers/ownerTrace':
    'export const isOwnerTraceActive=()=>false;export const measureOwnerFeedText=fn=>fn();export const measureOwnerLayout=fn=>fn();export const measureOwnerBlockPreview=fn=>fn();export const noteOwnerTraceTap=()=>{};export const recordOwnerTrace=()=>{};export const takeOwnerTraceTap=()=>null;',
  '~/helpers/analytics': 'export const trackEvent=()=>{};',
  '~/theme/hooks/useRoleColor':
    'export const useRoleColor=()=>({getColor:()=>"#126bb5",color:"#126bb5",colorKey:"logoBlue",themeName:"logoBlue"});',
  '~/theme/hooks/useThemedCardVars':
    'export const useThemedCardVars=()=>({accentColor:"#418ceb",borderColor:"#ccc"});',
  '~/components/Link': 'export {Link as default} from "react-router-dom";',
  '~/components/ErrorBoundary': 'export default ({children})=>children;',
  '~/components/Texts/UsernameText':
    'import React from "react";export default ({user})=><strong style={{color:"#126bb5"}}>{user?.username}</strong>;',
  '~/components/ProfilePic':
    'import React from "react";export default ()=><span style={{display:"block",width:38,height:38,borderRadius:"50%",background:"#9db4d0"}}/>;',
  '~/components/Comments/AiEnergySponsorButton':
    'export const getAiEnergyPlaceholderName=()=>null;export const shouldRenderAiEnergySponsorNotice=()=>false;export default ()=>null;',
  './MainContentComponent':
    'export const LazyProfileAppEmbed=()=>null;export default ()=>null;',
  'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url': 'export default "";',
  ...Object.fromEntries(
    [
      '~/components/Build/Cards',
      '~/components/AICardSummonContent',
      '~/components/AICardDetails',
      'react-sanitized-html',
      '~/components/CardThumb',
      '~/components/AchievementItem',
      '~/components/SharedPromptBlock',
      '~/components/SecretComment',
      '~/components/Modals/ImageModal',
      '~/components/ArenaChallengePanel',
      '~/components/Embedly',
      '~/components/VideoThumbImage',
      '~/components/Texts/FullTextReveal',
      '~/components/Texts/RichText/Markdown/EmbeddedComponent/YouTubeVideo',
      '~/components/LandEmbed',
      '~/components/BookEmbed',
      './MeetupStepPreview',
      './FileInfo',
      './MediaPlayer',
      './ProfilePanelPreview',
      './DailyGoalsPreview',
      './VideoPreview',
      './AIAudioButton',
      './ChatMessageTools',
      './MissionComponent',
      './UserComponent',
      './AICardComponent',
      './SharedPromptComponent',
      './AchievementUnlockComponent',
      './AchievementComponent',
      './MagazineEmbed',
      './NewspaperEmbed',
      './DailyGoalsEmbed'
    ].map((name) => [
      name,
      name.endsWith('Build/Cards') ? 'export const BuildMiniCard=()=>null;' : empty
    ])
  )
};

test('a finished mission is a poster everywhere it is shown', { timeout: 120000 }, async () => {
  const bundle = (
    await build({
      stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
      alias: { '~': path.join(repo, 'src') },
      define: {
        'import.meta.env': JSON.stringify({
          VITE_CLOUDFRONT_KEY: process.env.MISSION_POSTER_CDN || 'cdn'
        }),
        'process.env.NODE_ENV': '"development"'
      },
      plugins: [
        {
          name: 'stubs',
          setup(b) {
            b.onResolve({ filter: /.*/ }, ({ path: name }) =>
              Object.hasOwn(stubs, name) ? { path: name, namespace: 'stub' } : undefined
            );
            b.onLoad({ filter: /.*/, namespace: 'stub' }, ({ path: name }) => ({
              // CommonJS stubs: a name nobody calls here may stay missing
              contents: stubs[name].includes('export default')
                ? stubs[name]
                : stubs[name].replace(/export const (\w+)=/g, 'exports.$1='),
              loader: 'tsx',
              resolveDir: repo
            }));
          }
        }
      ],
      loader: { '.ttf': 'dataurl', '.webp': 'empty', '.png': 'empty', '.mp3': 'empty', '.wav': 'empty', '.svg': 'empty', '.gif': 'empty', '.jpg': 'empty' }
    })
  ).outputFiles[0].text;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    if (!shots) {
      await page.route('**/*', (route) =>
        route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#f70"/></svg>'
        })
      );
    }
    await page.setContent(
      `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${readFileSync(path.join(repo, 'src/styles.css'), 'utf8')}body{background:#f5f6f8}.fixture{width:100%;max-width:660px;margin:0 auto;padding:16px 0}.heading{padding:0 0 10px;font-size:16px}</style><div id="root"></div>`
    );
    await page.addScriptTag({ content: bundle });
    await page.waitForTimeout(200);
    assert.deepEqual(errors, []);
    if (shots) mkdirSync(shots, { recursive: true });
    const failures = [];
    for (const width of [320, 390, 820, 1280]) {
      await page.setViewportSize({ width, height: 700 });
      for (const place of ['feed', 'target', 'embed', 'embed-long', 'embed-only', 'quoted', 'subject', 'page', 'page-target', 'message']) {
        for (const mission of ['basics', 'long', 'task']) {
          await page.evaluate((view) => window.show(view), { place, mission });
          await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          });
          await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15000 });
          if (shots)
            await page.locator('.fixture').screenshot({
              path: path.join(shots, `${place}-${mission}-${width}.png`)
            });
          const found = await page.evaluate(() => {
            const poster = document.querySelector('.art')?.parentElement;
            const box = poster?.getBoundingClientRect();
            const art = poster?.querySelector('.art').getBoundingClientRect();
            const inside = (el) => {
              const r = el.getBoundingClientRect();
              return (
                r.left >= box.left - 1 && r.right <= box.right + 1 &&
                r.top >= box.top - 1 && r.bottom <= box.bottom + 1
              );
            };
            const panel = poster?.closest('.home-feed-card__target-preview, .home-feed-card__rich-embed-image');
            const frame = panel?.getBoundingClientRect();
            return {
              text: document.body.innerText,
              title: (() => {
                const style = poster && getComputedStyle(poster.querySelector('h3'));
                return style && { fill: style.webkitTextFillColor, size: parseFloat(style.fontSize), shown: style.display !== 'none' && poster.querySelector('.words').getClientRects().length > 0 };
              })(),
              wide: document.documentElement.scrollWidth > innerWidth,
              poster: Boolean(poster),
              artHeight: art?.height,
              spills: poster
                ? [...poster.querySelectorAll('h3, p, .stamp, .rewards')].filter((el) => el.getClientRects().length && !inside(el)).map((el) => el.textContent)
                : [],
              clipped: frame ? box.bottom > frame.bottom + 1 || box.right > frame.right + 1 : false
            };
          });
          const at = `${place} ${mission} ${width}`;
          const check = (ok, what) => ok || failures.push(`${at}: ${what} ${JSON.stringify({ ...found, text: undefined })}`);
          check(!found.wide, 'page scrolls sideways');
          if (mission === 'task') {
            check(!found.text.includes('Mission complete!') || place.startsWith('embed') || place === 'message', 'a task is not a mission');
          } else {
            check(found.poster, 'no poster');
            check(found.artHeight >= 60, 'picture too small');
            if (found.title.shown) {
              check(found.title.fill === 'rgb(255, 225, 42)', 'title is not yellow');
              check(found.title.size >= 22, 'title too small');
            }
            check(!found.spills.length, 'words outside the poster');
            check(!found.clipped, 'poster cut off by its frame');
          }
        }
      }
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(failures, []);
  } finally {
    await browser.close();
  }
});
