import React, { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { library } from '@fortawesome/fontawesome-svg-core';
import * as icons from '@fortawesome/pro-solid-svg-icons';
import ChatPanel from '~/containers/Build/Editor/ChatPanel';

// A made-up project; no member's work.
library.add((icons as any).fas);
const noop = () => {};
const Panel = ChatPanel as any;
const w = window as any;

const taste = (sky: string, ground: string, hero: string, jump: number) => `
<style>#labRoot{margin:0}canvas{display:block;width:100%;height:260px}</style>
<main id="labRoot"><canvas id="c" width="640" height="520"></canvas></main>
<script>
const c=document.getElementById('c'),g=c.getContext('2d');let t=0;
function draw(){t+=1;g.fillStyle='${sky}';g.fillRect(0,0,640,520);
g.fillStyle='rgba(255,255,255,.8)';for(let i=0;i<24;i++)g.fillRect((i*97+t)%640,(i*53)%300,4,4);
g.fillStyle='${ground}';g.fillRect(0,420,640,100);for(let i=0;i<4;i++)g.fillRect((i*200+640-t*2%800+800)%800-120,330-i%2*70,110,22);
g.fillStyle='${hero}';g.fillRect(140,360-Math.abs(Math.sin(t/20))*${jump},56,56);
requestAnimationFrame(draw)}draw();
window.TwinkleLab.reportState({summary:'Playing',state:{}});
</script>`;
const show = {
  id: 7,
  kind: 'directions',
  question: 'Where should Star Hopper go next?',
  chosenCard: null,
  cards: [
    {
      title: 'Keep it like this',
      note: 'Your version stays as it is.',
      message: '',
      html: null,
      keep: true
    },
    {
      title: 'Moon jumps',
      note: 'Low gravity, so every hop floats far.',
      message: 'Give Star Hopper low moon gravity.',
      html: taste('#1e1b4b', '#94a3b8', '#facc15', 220)
    },
    {
      title: 'Lava rush',
      note: 'The ground is hot. Keep hopping!',
      message: 'Add a lava floor to Star Hopper.',
      html: taste('#7f1d1d', '#f97316', '#e0f2fe', 120)
    }
  ]
};
const followUps: Record<string, any> = {
  next: {
    mode: 'product_next_step',
    question: 'Want me to add a second level to Star Hopper?',
    suggestedMessage: 'Add a second level.'
  },
  clarify: {
    mode: 'clarify_direction',
    question: 'Should falling off the edge end the game?',
    suggestedMessage: 'Yes, falling ends the game.'
  }
};
const modes = ['auto', 'light', 'medium', 'heavy'].map((mode, i) => ({
  model: ['auto', 'gpt-6.1-terra', 'claude-sonnet-5-6', 'claude-opus-5-6'][i],
  mode,
  label: mode,
  description: mode,
  reasoningEffort: 'medium',
  defaultReasoningEffort: 'medium',
  supportedReasoningEfforts: ['medium'],
  typicalCallEnergyUnits: 1000,
  handoffReserveEnergyUnits: 1000
}));
const copilot = {
  limits: {
    maxProjectBytes: 10000000,
    maxPublishedBuildStorageBytes: 100000000,
    maxRuntimeFileStorageBytes: 10000000,
    maxFilesPerProject: 100,
    maxFileLines: 2000,
    maxRuntimeFileBytes: 1000000
  },
  usage: {
    currentProjectBytes: 2000,
    projectBytesRemaining: 9998000,
    publishedBuildStorageBytes: 10000,
    publishedBuildStorageRemaining: 99990000,
    publishedBuildCount: 1,
    runtimeFileStorageBytes: 1000,
    runtimeFileStorageRemaining: 9999000,
    runtimeFileCount: 2,
    projectFileCount: 4
  }
};
const firstMessages = [
  ['user', 'Make a game where a star hops between platforms.'],
  [
    'assistant',
    'I made Star Hopper. Your star runs by itself and hops when you tap. There are three platforms and a score at the top.'
  ],
  ['user', 'Can the platforms move? And make the star yellow.'],
  [
    'assistant',
    'Done! The platforms now slide to the left, and your star is bright yellow. The score goes up each time you land.\n\nTry it in the preview. It gets harder the longer you stay up, so see how far you can go. Next, I would add a second level so there is somewhere to go after 20 points.'
  ]
].map(([role, content], i) => ({
  id: i + 1,
  role,
  content,
  createdAt: Math.floor(Date.now() / 1000) - 300 + i,
  codeGenerated: null
}));

w.fixtureContext = {
  requestHelpers: new Proxy(
    {
      loadLatestBuildReplyShow: async () => null,
      loadBuildReplyShow: async () => {
        if (w.cardFails) throw new Error('offline');
        return show;
      },
      recordBuildReplyShowEvent: async (event: any) =>
        (w.events ||= []).push(event.event)
    } as any,
    { get: (target, key) => target[key] || (async () => ({})) }
  ),
  user: {
    state: { myState: { lumineHeaderMinimized: false } },
    actions: { onSetLumineHeaderMinimized: noop }
  }
};

function Fixture() {
  const params = new URLSearchParams(location.search);
  const [followUp, setFollowUp] = useState(params.get('mode') || 'next');
  const [nudge, setNudge] = useState(params.get('nudge') !== '0');
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<any[]>(firstMessages);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  w.pane = () => scrollRef.current;
  w.setNudge = setNudge;
  w.setFollowUp = setFollowUp;
  w.addUserMessage = () =>
    setMessages((list) => [
      ...list,
      { ...list[0], id: list.length + 1, content: 'Moon jumps please' }
    ]);
  return (
    <main style={{ width: '100vw', height: '100vh', display: 'flex' }}>
      <Panel
        buildId={42}
        isOwner
        runMode="user"
        generating={false}
        generatingStatus={null}
        assistantStatusSteps={[]}
        runEvents={[]}
        pageFeedbackEvents={[]}
        runError={null}
        activeStreamMessageIds={[]}
        messages={messages}
        executionPlan={null}
        followUpPrompt={followUps[followUp]}
        thumbnailNudgePrompt={
          nudge
            ? {
                question:
                  "This build doesn't have a thumbnail yet — want to set one up now?",
                options: [
                  {
                    key: 'capture',
                    label: 'Screenshot the app',
                    tone: 'positive'
                  },
                  {
                    key: 'generate',
                    label: 'Generate one with AI',
                    detail: 'uses battery',
                    tone: 'neutral'
                  },
                  { key: 'dismiss', label: 'Not now', tone: 'neutral' }
                ]
              }
            : null
        }
        onThumbnailNudgeSelect={noop}
        aiUsagePolicy={{
          energyPercent: 57,
          energySegments: 5,
          energySegmentsRemaining: 2.85,
          energyUnitsRemaining: 684000,
          dailyEnergyUnits: 1200000
        }}
        copilotPolicy={copilot}
        lumineModelSelectionControl={{
          value: modes[0],
          savedValue: modes[0],
          modelOptions: modes,
          loading: false,
          error: '',
          onSave: noop
        }}
        lumineChatVisibilityControl={{
          value: 'private',
          savedValue: 'private',
          loading: false,
          error: '',
          choiceRecorded: true,
          onSave: noop
        }}
        chatScrollRef={scrollRef}
        chatEndRef={endRef}
        onChatScroll={noop}
        draftMessage={draft}
        onDraftMessageChange={setDraft}
        draftAppReferences={[]}
        onDraftAppReferencesChange={noop}
        draftCommentFeedback={[]}
        onDraftCommentFeedbackChange={noop}
        onSendMessage={async () => true}
        onAcceptFollowUpPrompt={noop}
        onDismissFollowUpPrompt={noop}
        onOpenBuildChatUpload={noop}
        uploadInFlight={false}
        runtimeUploadsModalShown={false}
        onDismissSecretNotice={noop}
        onStopGeneration={noop}
        onFixRuntimeObservationMessage={noop}
        onDeleteMessage={noop}
      />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <Fixture />
  </MemoryRouter>
);
