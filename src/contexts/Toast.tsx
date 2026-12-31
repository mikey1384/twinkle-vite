import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState
} from 'react';
import { useNavigate } from 'react-router-dom';
import Toast from '~/components/Toast';
import AchievementToast from '~/components/AchievementToast';
import CompletionToast from '~/components/CompletionToast';
import KarmaGainToast from '~/components/KarmaGainToast';
import type { KarmaGainPage } from '~/helpers/karmaGains';
import LumineFinishedToast from '~/components/LumineFinishedToast';
import { useAppContext } from '~/contexts';

interface MessageToastOptions {
  kind?: 'message';
  message: string;
  duration?: number;
  linkTo?: string;
  // instead of a link: what a tap does (e.g. open the sign-up window)
  onClick?: () => void;
}

interface AchievementToastOptions {
  kind: 'achievement';
  mode?: 'progress' | 'unlock';
  title: string;
  badgeSrc?: string;
  currentValue?: number;
  targetValue?: number;
  prevValue?: number;
  delta?: number;
  ap?: number;
  duration?: number;
  linkTo?: string;
}

interface CompletionToastOptions {
  kind: 'completion';
  ownerUserId: number;
  title: string;
  message: string;
  imageSrc?: string;
  actionLabel: string;
  linkTo: string;
  duration?: number;
  onShown?: () => void;
  onClick?: () => void | Promise<void>;
}

// Lumine finished a run the member started (App/LumineRunNotifications).
interface LumineToastOptions {
  kind: 'lumine';
  ownerUserId: number;
  title: string;
  message: string;
  success: boolean;
  actionLabel: string;
  // left out: the button only closes the toast
  linkTo?: string;
  progress?: { label: string; value: number; max: number };
  duration?: number;
  onShown?: () => void;
  onClick?: () => void;
}

interface KarmaToastOptions {
  kind: 'karma';
  ownerUserId: number;
  page: KarmaGainPage;
  linkTo: string;
}

type ToastOptions =
  | KarmaToastOptions
  | MessageToastOptions
  | AchievementToastOptions
  | CompletionToastOptions
  | LumineToastOptions;
type QueuedToast = ToastOptions & { id: number };

type ShowToast = (options: ToastOptions) => void;

// Plain context exposing only the stable `showToast` dispatcher, so consumers
// that call it never re-render when a toast is shown. The provider owns the
// queue and renders the single global toast itself.
const ToastContext = createContext<ShowToast>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const userId = useAppContext((v) => Number(v.user.state.myState.userId || 0));
  // Queue so back-to-back events (e.g. finishing a grammar game that also
  // crosses a milestone) play one after another instead of clobbering.
  const [queue, setQueue] = useState<QueuedToast[]>([]);
  useEffect(() => {
    setQueue((items) =>
      items.filter(
        (item) =>
          !('ownerUserId' in item) ||
          item.ownerUserId === Number(userId)
      )
    );
  }, [userId]);

  const showToast = useCallback((options: ToastOptions) => {
    setQueue((q) => [...q, { ...options, id: Date.now() + Math.random() }]);
  }, []);

  // Private task results must never cross an account switch, even if an
  // achievement ahead of them kept them queued until after logout.
  const current =
    queue.find(
      (toast) =>
        !('ownerUserId' in toast) ||
        toast.ownerUserId === Number(userId)
    ) || null;
  const closeCurrent = useCallback(() => {
    setQueue((items) => items.filter((item) => item.id !== current?.id));
  }, [current?.id]);

  function renderCurrent() {
    if (!current) return null;
    if (current.kind === 'karma') {
      return (
        <KarmaGainToast
          key={current.id}
          page={current.page}
          onClose={closeCurrent}
          onClick={() => navigate(current.linkTo)}
        />
      );
    }
    const onTap = current.kind !== 'achievement' ? current.onClick : undefined;
    // A tap acts on the toast, so it closes first: a retry that succeeds must
    // not leave "try again" over the app, and repeated taps never stack toasts.
    const goLink = onTap
      ? () => {
          closeCurrent();
          return onTap();
        }
      : current.linkTo
          ? () => navigate(current.linkTo as string)
          : undefined;

    if (current.kind === 'completion') {
      // CompletionToast closes itself after its action succeeds and stays
      // open with "Couldn't open it" when the action fails, so it gets the
      // action itself rather than the close-first wrapper above.
      return (
        <CompletionToast
          key={current.id}
          {...current}
          onClose={closeCurrent}
          onClick={
            onTap ||
            (current.linkTo
              ? () => navigate(current.linkTo as string)
              : undefined)
          }
        />
      );
    }

    if (current.kind === 'lumine') {
      return (
        <LumineFinishedToast
          key={current.id}
          title={current.title}
          message={current.message}
          success={current.success}
          actionLabel={current.actionLabel}
          progress={current.progress}
          duration={current.duration}
          onShown={current.onShown}
          onClose={closeCurrent}
          onClick={
            current.linkTo
              ? () => navigate(current.linkTo as string)
              : undefined
          }
        />
      );
    }

    if (current.kind === 'achievement') {
      return (
        <AchievementToast
          key={current.id}
          variant={current.mode || 'progress'}
          title={current.title}
          badgeSrc={current.badgeSrc}
          currentValue={current.currentValue}
          targetValue={current.targetValue}
          prevValue={current.prevValue}
          delta={current.delta}
          ap={current.ap}
          duration={current.duration}
          onClose={closeCurrent}
          onClick={goLink}
        />
      );
    }

    return (
      <Toast
        key={current.id}
        message={current.message}
        duration={current.duration}
        onClose={closeCurrent}
        onClick={goLink}
      />
    );
  }

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {renderCurrent()}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
