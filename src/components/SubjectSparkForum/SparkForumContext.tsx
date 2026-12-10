import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { useAppContext, useKeyContext } from '~/contexts';
import { useContentState } from '~/helpers/hooks';
import {
  SPARK_FORUM_BRANCH_POINT_LEVELS,
  createSparkForumResponseGate,
  createSparkMutationQueue,
  normalizeSparkForumState,
  type SparkForumCommentMetaPatch,
  type SparkForumPerkId,
  type SparkForumSettingsPatch,
  type SparkForumTicket,
  type SubjectSparkForumState
} from '~/helpers/subjectSparkForum';

export type SparkForumTab = 'thread' | 'hallOfFame' | 'chronicle';
export type SparkControlsTab = 'appearance' | 'content' | 'keepers';

export interface SparkMutationResult {
  ok: boolean;
  error?: string;
}

interface SparkForumContextValue {
  subjectId: number;
  sparkForum: SubjectSparkForumState | null;
  // keys of mutations waiting for their canonical answer
  pending: Record<string, boolean>;
  treeOpen: boolean;
  controlsTab: SparkControlsTab | null;
  activeTab: SparkForumTab;
  flairFilter: string | null;
  subBoardFilter: string | null;
  revealedCommentIds: Record<string, boolean>;
  setTreeOpen: (open: boolean) => void;
  openControls: (tab?: SparkControlsTab) => void;
  closeControls: () => void;
  setActiveTab: (tab: SparkForumTab) => void;
  setFlairFilter: (flairId: string | null) => void;
  setSubBoardFilter: (subBoardId: string | null) => void;
  toggleRevealComment: (commentId: number) => void;
  unlockPerk: (perkId: SparkForumPerkId) => Promise<SparkMutationResult>;
  respec: () => Promise<SparkMutationResult>;
  updateSettings: (
    settings: SparkForumSettingsPatch,
    pendingKey?: string
  ) => Promise<SparkMutationResult>;
  addCoKeeper: (username: string) => Promise<SparkMutationResult>;
  removeCoKeeper: (userId: number) => Promise<SparkMutationResult>;
  updateMemberTitle: (
    userId: number,
    title: string
  ) => Promise<SparkMutationResult>;
  updateCommentMeta: (
    commentId: number,
    meta: SparkForumCommentMetaPatch,
    pendingKey?: string
  ) => Promise<SparkMutationResult>;
  createPoll: (
    question: string,
    options: string[]
  ) => Promise<SparkMutationResult>;
  closePoll: (pollId: number) => Promise<SparkMutationResult>;
  votePoll: (pollId: number, optionIndex: number) => Promise<SparkMutationResult>;
}

const SparkForumContext = createContext<SparkForumContextValue | null>(null);

// Only the Subject page provides this. Home cards, profiles and every other
// content page see null and render exactly as before.
export function useSparkForum() {
  return useContext(SparkForumContext);
}

function errorMessage(error: any) {
  return (
    (typeof error?.message === 'string' && error.message) ||
    'Something went wrong. Please try again.'
  );
}

export function SparkForumProvider({
  subjectId,
  children
}: {
  subjectId: number;
  children: React.ReactNode;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const loadSubjectSparkForum = useAppContext(
    (v) => v.requestHelpers.loadSubjectSparkForum
  );
  const unlockSubjectSparkPerk = useAppContext(
    (v) => v.requestHelpers.unlockSubjectSparkPerk
  );
  const respecSubjectSparkPerks = useAppContext(
    (v) => v.requestHelpers.respecSubjectSparkPerks
  );
  const updateSubjectSparkSettings = useAppContext(
    (v) => v.requestHelpers.updateSubjectSparkSettings
  );
  const addSubjectSparkCoKeeper = useAppContext(
    (v) => v.requestHelpers.addSubjectSparkCoKeeper
  );
  const removeSubjectSparkCoKeeper = useAppContext(
    (v) => v.requestHelpers.removeSubjectSparkCoKeeper
  );
  const updateSubjectSparkMemberTitle = useAppContext(
    (v) => v.requestHelpers.updateSubjectSparkMemberTitle
  );
  const updateSubjectSparkCommentMeta = useAppContext(
    (v) => v.requestHelpers.updateSubjectSparkCommentMeta
  );
  const createSubjectSparkPoll = useAppContext(
    (v) => v.requestHelpers.createSubjectSparkPoll
  );
  const closeSubjectSparkPoll = useAppContext(
    (v) => v.requestHelpers.closeSubjectSparkPoll
  );
  const voteSubjectSparkPoll = useAppContext(
    (v) => v.requestHelpers.voteSubjectSparkPoll
  );

  const [sparkForum, setSparkForum] = useState<SubjectSparkForumState | null>(
    null
  );
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [treeOpen, setTreeOpen] = useState(false);
  const [controlsTab, setControlsTab] = useState<SparkControlsTab | null>(null);
  const [activeTab, setActiveTab] = useState<SparkForumTab>('thread');
  const [flairFilter, setFlairFilter] = useState<string | null>(null);
  const [subBoardFilter, setSubBoardFilter] = useState<string | null>(null);
  const [revealedCommentIds, setRevealedCommentIds] = useState<
    Record<string, boolean>
  >({});
  const pendingRef = useRef<Record<string, boolean>>({});
  // Answers from a previous viewer/Subject or older than the newest applied
  // answer never land; mutations go out one at a time (see the helpers).
  const [gate] = useState(createSparkForumResponseGate);
  const [mutationQueue] = useState(createSparkMutationQueue);
  const [reloadNonce, setReloadNonce] = useState(0);

  const subjectState = useContentState({
    contentType: 'subject',
    contentId: subjectId
  });
  const subjectLevel = Number(subjectState.prestigeLevel);
  // A Subject already loaded locally below Lv.10 can never show a forum, so
  // skip the GET. Unknown level (not loaded yet) still fetches.
  const skipLoad =
    !!subjectState.loaded &&
    subjectState.prestigeLevel !== undefined &&
    Number.isFinite(subjectLevel) &&
    subjectLevel < SPARK_FORUM_BRANCH_POINT_LEVELS[0];
  // Unlocking the secret answer reveals replies the forum state left out;
  // re-read so they get their tucks, flairs, chapters and pins right away.
  const secretShown = !!subjectState.secretShown;

  // New Subject or new viewer: a fresh session. Must stay above the load
  // effect so the load below is ticketed in the new epoch.
  useEffect(() => {
    gate.nextSession();
    mutationQueue.reset();
    pendingRef.current = {};
    setPending({});
    setSparkForum(null);
    setRevealedCommentIds({});
    setTreeOpen(false);
    setControlsTab(null);
    setActiveTab('thread');
    setFlairFilter(null);
    setSubBoardFilter(null);
  }, [gate, mutationQueue, subjectId, userId]);

  const applyCanonical = useCallback(
    (next: SubjectSparkForumState | null, ticket: SparkForumTicket) => {
      if (!gate.accept(ticket)) return false;
      setSparkForum(next);
      return true;
    },
    [gate]
  );

  useEffect(() => {
    if (!(subjectId > 0) || skipLoad) return;
    let active = true;
    const ticket = gate.begin();
    load();
    async function load() {
      try {
        const { sparkForum: next } = await loadSubjectSparkForum(subjectId);
        if (active) applyCanonical(normalizeSparkForumState(next), ticket);
      } catch {
        // An API without the route (web and API deploy separately) or a
        // missing Subject keeps the page plain (the session reset already
        // cleared it). A failed refresh keeps the last canonical state.
      }
    }
    return () => {
      // unmount, Subject/viewer change or a newer refresh: ignore this GET
      active = false;
    };
  }, [
    applyCanonical,
    gate,
    loadSubjectSparkForum,
    reloadNonce,
    secretShown,
    skipLoad,
    subjectId,
    userId
  ]);

  // Dropped filters and the tab fall back when the owner turns a feature off.
  useEffect(() => {
    if (!sparkForum) return;
    if (
      flairFilter &&
      !sparkForum.config.flairs.some((flair) => flair.id === flairFilter)
    ) {
      setFlairFilter(null);
    }
    if (
      subBoardFilter &&
      !sparkForum.config.subBoards.some((board) => board.id === subBoardFilter)
    ) {
      setSubBoardFilter(null);
    }
  }, [flairFilter, sparkForum, subBoardFilter]);

  const runMutation = useCallback(
    async (
      key: string,
      send: () => Promise<{ sparkForum: SubjectSparkForumState }>
    ): Promise<SparkMutationResult> => {
      if (pendingRef.current[key]) return { ok: false };
      const sessionEpoch = gate.epoch;
      pendingRef.current = { ...pendingRef.current, [key]: true };
      setPending(pendingRef.current);
      try {
        return await mutationQueue.run(async (): Promise<SparkMutationResult> => {
          // queued behind a request from a viewer/Subject that is gone
          if (!gate.isCurrent(sessionEpoch)) return { ok: false };
          const ticket = gate.begin();
          try {
            const { sparkForum: next } = await send();
            const normalized = normalizeSparkForumState(next);
            if (!gate.isCurrent(sessionEpoch)) return { ok: false };
            if (!normalized) {
              return { ok: false, error: 'The forum did not answer. Please retry.' };
            }
            if (!applyCanonical(normalized, ticket)) {
              // A GET sent after this write already landed and may have been
              // read before the write on the server. Re-read once.
              setReloadNonce((nonce) => nonce + 1);
            }
            return { ok: true };
          } catch (error) {
            return { ok: false, error: errorMessage(error) };
          }
        });
      } finally {
        // the session reset already cleared pending for a previous session
        if (gate.isCurrent(sessionEpoch)) {
          const { [key]: _done, ...rest } = pendingRef.current;
          pendingRef.current = rest;
          setPending(rest);
        }
      }
    },
    [applyCanonical, gate, mutationQueue]
  );

  const toggleRevealComment = useCallback((commentId: number) => {
    setRevealedCommentIds((prev) => {
      const key = String(commentId);
      const { [key]: wasRevealed, ...rest } = prev;
      return wasRevealed ? rest : { ...rest, [key]: true };
    });
  }, []);

  const value = useMemo<SparkForumContextValue>(
    () => ({
      subjectId,
      sparkForum,
      pending,
      treeOpen,
      controlsTab,
      activeTab,
      flairFilter,
      subBoardFilter,
      revealedCommentIds,
      setTreeOpen,
      openControls: (tab = 'appearance') => {
        setTreeOpen(false);
        setControlsTab(tab);
      },
      closeControls: () => setControlsTab(null),
      setActiveTab,
      setFlairFilter,
      setSubBoardFilter,
      toggleRevealComment,
      unlockPerk: (perkId) =>
        runMutation(`perk:${perkId}`, () =>
          unlockSubjectSparkPerk({ subjectId, perkId })
        ),
      respec: () =>
        runMutation('respec', () => respecSubjectSparkPerks(subjectId)),
      updateSettings: (settings, pendingKey) =>
        runMutation(
          pendingKey || `settings:${Object.keys(settings).sort().join(',')}`,
          () => updateSubjectSparkSettings({ subjectId, settings })
        ),
      addCoKeeper: (username) =>
        runMutation('coKeeper:add', () =>
          addSubjectSparkCoKeeper({ subjectId, username })
        ),
      removeCoKeeper: (keeperUserId) =>
        runMutation(`coKeeper:remove:${keeperUserId}`, () =>
          removeSubjectSparkCoKeeper({ subjectId, userId: keeperUserId })
        ),
      updateMemberTitle: (memberUserId, title) =>
        runMutation(`title:${memberUserId}`, () =>
          updateSubjectSparkMemberTitle({
            subjectId,
            userId: memberUserId,
            title
          })
        ),
      updateCommentMeta: (commentId, meta, pendingKey) =>
        runMutation(pendingKey || `comment:${commentId}`, () =>
          updateSubjectSparkCommentMeta({ subjectId, commentId, meta })
        ),
      createPoll: (question, options) =>
        runMutation('poll:create', () =>
          createSubjectSparkPoll({ subjectId, question, options })
        ),
      closePoll: (pollId) =>
        runMutation(`poll:close:${pollId}`, () =>
          closeSubjectSparkPoll({ subjectId, pollId })
        ),
      votePoll: (pollId, optionIndex) =>
        runMutation(`poll:vote:${pollId}`, () =>
          voteSubjectSparkPoll({ subjectId, pollId, optionIndex })
        )
    }),
    [
      activeTab,
      addSubjectSparkCoKeeper,
      closeSubjectSparkPoll,
      controlsTab,
      createSubjectSparkPoll,
      flairFilter,
      pending,
      removeSubjectSparkCoKeeper,
      respecSubjectSparkPerks,
      revealedCommentIds,
      runMutation,
      sparkForum,
      subBoardFilter,
      subjectId,
      toggleRevealComment,
      treeOpen,
      unlockSubjectSparkPerk,
      updateSubjectSparkCommentMeta,
      updateSubjectSparkMemberTitle,
      updateSubjectSparkSettings,
      voteSubjectSparkPoll
    ]
  );

  return (
    <SparkForumContext.Provider value={value}>
      {children}
    </SparkForumContext.Provider>
  );
}
