import { useEffect, useRef, useState } from 'react';
import type { BranchCreatorChange } from '~/components/Build/ProjectChannel/types';
import { useAppContext } from '~/contexts';
import type { BranchMainUpdateNoticeControl } from './BranchMainUpdateNotice';
import type { BranchSwitchState } from './SuggestionAgreement';

export type SuggestionStep =
  | 'idle'
  | 'checking'
  | 'updating' // bringing in the latest Main
  | 'combining' // Lumine is settling what both sides changed, on the branch
  | 'agree';

export interface SuggestionReady {
  checkKey: string;
  changes: BranchCreatorChange[];
  switching?: BranchSwitchState;
}

type Prepare = Pick<
  BranchMainUpdateNoticeControl,
  'onUpdate' | 'lumineRunActive' | 'branchLumineFixControl'
> & { onReload?: () => Promise<unknown> | void };

const SWITCH_POLL_MS = 4000;
// Lumine's run shows up within seconds, or it didn't start.
const COMBINE_START_MS = 20_000;
const GIVE_UP = 'That didn’t work. Try again.';

// From pressing Share to something ready to send. The server decides every
// step; this only does what it says is missing, then asks again.
export default function useSuggestionSteps({
  rootBuildId,
  branchBuildId,
  note,
  expectedRevision,
  onStale,
  prepare,
  onReady
}: {
  rootBuildId: number;
  branchBuildId: number;
  note: string;
  expectedRevision?: string;
  onStale?: () => void;
  prepare?: Prepare | null;
  // Nothing to agree to: send it.
  onReady: (checkKey: string) => void;
}) {
  const check = useAppContext((v) => v.requestHelpers.checkBuildSuggestion);
  const useCreators = useAppContext(
    (v) => v.requestHelpers.useCreatorVersionOnBranch
  );
  const loadSwitch = useAppContext(
    (v) => v.requestHelpers.loadCreatorVersionSwitch
  );
  const [step, setStep] = useState<SuggestionStep>('idle');
  const [ready, setReady] = useState<SuggestionReady | null>(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const [switched, setSwitched] = useState(false);
  // The update and Lumine's run change these while a step is waiting on them.
  const latest = useRef({ note, prepare, onReady });
  latest.current = { note, prepare, onReady };
  const mounted = useRef(true);
  const fix = useRef({ asked: false, ran: false });
  // Going back or starting over leaves whatever was still being waited for.
  const turn = useRef(0);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const lumineRunActive = Boolean(prepare?.lumineRunActive);
  const fixControl = prepare?.branchLumineFixControl;
  // Lumine's own chat run does the combining. When it ends, look again.
  useEffect(() => {
    if (step !== 'combining') return;
    if (!fix.current.asked && fixControl && !lumineRunActive) {
      fix.current.asked = true;
      fixControl.onFix();
    } else if (fix.current.asked && lumineRunActive) {
      fix.current.ran = true;
    } else if (fix.current.ran && !lumineRunActive) {
      fix.current = { asked: true, ran: false };
      void look({ mayUpdate: true, mayCombine: false });
    }
    // look reads everything else from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, fixControl, lumineRunActive]);

  // No energy, no connection, or nothing to press: don't leave them waiting.
  const waitingForRun = step === 'combining' && !lumineRunActive;
  useEffect(() => {
    if (!waitingForRun) return;
    const timer = setTimeout(
      () =>
        stop(
          'Lumine didn’t start combining them. Look in your chat, then try again.'
        ),
      COMBINE_START_MS
    );
    return () => clearTimeout(timer);
  }, [waitingForRun]);

  const isSwitching = step === 'agree' && ready?.switching === 'working';
  useEffect(() => {
    if (!isSwitching) return;
    const timer = setInterval(() => void pollSwitch(), SWITCH_POLL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSwitching]);
  const polling = useRef(false);

  return {
    step,
    ready,
    asking,
    switched,
    error,
    setError,
    start: () => {
      if (latest.current.prepare?.lumineRunActive) {
        setError(
          'Lumine is still working on your branch. Send it when it’s done.'
        );
        return;
      }
      fix.current = { asked: false, ran: false };
      setSwitched(false);
      void look({ mayUpdate: true, mayCombine: true });
    },
    back: () => {
      turn.current++;
      setStep('idle');
      setReady(null);
      setError('');
    },
    switchToCreators
  };

  async function ask() {
    const result = await check({
      buildId: rootBuildId,
      contributionBuildId: branchBuildId,
      note: latest.current.note.trim()
    });
    if (!result?.check) throw new Error(result?.error || GIVE_UP);
    return result;
  }

  // Each kind of help is tried once, so nothing here can go round in circles.
  async function look({
    mayUpdate,
    mayCombine
  }: {
    mayUpdate: boolean;
    mayCombine: boolean;
  }): Promise<void> {
    const mine = ++turn.current;
    const isOver = () => !mounted.current || mine !== turn.current;
    setError('');
    setReady(null);
    setStep('checking');
    try {
      const { check: found, revisionHash } = await ask();
      if (isOver()) return;
      if (expectedRevision && revisionHash !== expectedRevision) {
        onStale?.();
        return stop(
          'Your branch changed. Check the latest version before sharing.'
        );
      }
      if (found.status === 'behind_main' || found.status === 'conflicts') {
        onStale?.();
      }
      if (found.status === 'behind_main') {
        const update = latest.current.prepare?.onUpdate;
        if (!mayUpdate || !update)
          return stop('Update your branch from Main first, then send it.');
        setStep('updating');
        await update();
        if (!isOver()) await look({ mayUpdate: false, mayCombine });
        return;
      }
      if (found.status === 'conflicts') {
        if (!mayCombine || !latest.current.prepare)
          return stop(
            'Your branch and the project still overlap. Ask Lumine to finish combining them, then send it.'
          );
        setStep('combining');
        // A tab that hasn't seen the conflict yet has no way to start on it.
        if (!latest.current.prepare.branchLumineFixControl)
          void latest.current.prepare.onReload?.();
        return;
      }
      if (found.status !== 'ready') return stop(GIVE_UP);
      const changes = (found.changes || []).filter(
        (change: BranchCreatorChange) => !change.isPoint
      );
      if (changes.length) {
        setReady({
          checkKey: found.checkKey,
          changes,
          switching: found.switching
        });
        setStep('agree');
        return;
      }
      setStep('idle');
      latest.current.onReady(found.checkKey);
    } catch (err: any) {
      if (!isOver()) stop(err?.message || GIVE_UP);
    }
  }

  function stop(message: string) {
    setStep('idle');
    setError(message);
  }

  async function switchToCreators() {
    if (!ready || asking) return;
    const mine = turn.current;
    const isOver = () => !mounted.current || mine !== turn.current;
    setAsking(true);
    setError('');
    try {
      const result = await useCreators({
        buildId: rootBuildId,
        contributionBuildId: branchBuildId,
        note: latest.current.note.trim(),
        checkKey: ready.checkKey
      });
      if (!result?.success) throw new Error(result?.error || GIVE_UP);
      if (!isOver()) setReady({ ...ready, switching: 'working' });
    } catch (err: any) {
      if (!isOver()) setError(err?.message || GIVE_UP);
    } finally {
      if (mounted.current) setAsking(false);
    }
  }

  async function pollSwitch() {
    if (polling.current || !ready) return;
    polling.current = true;
    const mine = turn.current;
    const isOver = () => !mounted.current || mine !== turn.current;
    try {
      const { switching } = await loadSwitch({
        buildId: rootBuildId,
        contributionBuildId: branchBuildId,
        checkKey: ready.checkKey
      });
      if (isOver() || switching === 'working') return;
      if (switching && switching !== 'done') {
        setReady((current) => current && { ...current, switching });
        return;
      }
      // Switched and saved. Show the new files, and let the member press send:
      // they asked for a switch, not for it to go out.
      await latest.current.prepare?.onReload?.();
      if (isOver()) return;
      // Looked at from another tab since: the branch shows how it went.
      setSwitched(switching === 'done');
      setReady(null);
      setStep('idle');
    } catch {
      // A dropped connection: the next look tells.
    } finally {
      polling.current = false;
    }
  }
}
