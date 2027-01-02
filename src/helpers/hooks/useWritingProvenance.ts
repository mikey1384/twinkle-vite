import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent
} from 'react';
import {
  featureHealthErrorCode,
  reportFeatureHealth
} from '~/helpers/featureHealthBeacon';
import { isPolishableText, ownWords } from '~/helpers/writingPolish';

export interface WritingProvenance {
  typingDurationSec: number;
  isCopyPasted: boolean;
  isAiPolished: boolean;
  originalContent?: string;
}

export interface WritingActivity {
  activeMs: number;
  pastedChars: number;
  originalContent?: string;
  // the draft as the last polish left it, to see what was written since
  polishedText?: string;
  polishedField?: 'title' | 'body';
}

const emptyActivity = (): WritingActivity => ({ activeMs: 0, pastedChars: 0 });

export function activeWritingGap(lastEdit: number | null, now: number) {
  const elapsed = lastEdit === null ? 0 : now - lastEdit;
  return elapsed >= 0 && elapsed <= 30_000 ? elapsed : 0;
}

export function writingProvenance(
  activity: WritingActivity,
  finalLength: number
): WritingProvenance {
  return {
    typingDurationSec: Math.min(7200, Math.floor(activity.activeMs / 1000)),
    isCopyPasted:
      activity.pastedChars >= 25 &&
      activity.pastedChars / Math.max(1, finalLength) >= 0.45,
    isAiPolished: !!activity.originalContent,
    ...(activity.originalContent
      ? { originalContent: activity.originalContent }
      : {})
  };
}

export default function useWritingProvenance({
  text,
  title,
  replaceText,
  initial,
  healthDetail
}: {
  text: string;
  title?: string;
  replaceText: (value: string, field: 'title' | 'body') => void;
  initial?: WritingActivity;
  // Feature Health (ai_polish_ui): set where the composer is tracked, e.g.
  // 'subject'; unset composers send nothing.
  healthDetail?: string;
}) {
  const activity = useRef({ ...(initial || emptyActivity()) });
  const lastEdit = useRef<number | null>(null);
  const generation = useRef(0);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState<{
    before: string;
    after: string;
    field: 'body' | 'title';
  } | null>(null);
  const [polished, setPolished] = useState(!!initial?.originalContent);
  const field =
    activity.current.polishedField ||
    (title !== undefined && !text.trim() ? 'title' : 'body');
  const source = field === 'title' ? title || '' : text;
  const changedSincePolish =
    polished && source.trim() !== activity.current.polishedText?.trim();

  // Closing the composer drops a polish still in flight: its late answer (or
  // rejection) is stale and never shows a notice or sends a health beacon.
  useEffect(
    () => () => {
      generation.current++;
    },
    []
  );

  const invalidate = useCallback(() => {
    generation.current++;
    setPending(false);
    setPreview(null);
    setNotice('');
  }, []);

  const restore = useCallback(
    (saved?: WritingActivity) => {
      invalidate();
      activity.current = { ...(saved || emptyActivity()) };
      lastEdit.current = null;
      setPolished(!!saved?.originalContent);
    },
    [invalidate]
  );

  function snapshot(now = Date.now()): WritingActivity {
    return {
      ...activity.current,
      activeMs:
        activity.current.activeMs + activeWritingGap(lastEdit.current, now)
    };
  }

  function recordEdit(value: string, editedField: 'title' | 'body' = 'body') {
    const otherText = editedField === 'title' ? text : title;
    if (!value && !otherText) {
      restore();
      return;
    }
    if (!value && activity.current.polishedField === editedField) {
      delete activity.current.originalContent;
      delete activity.current.polishedField;
      delete activity.current.polishedText;
      setPolished(false);
    }
    const now = Date.now();
    activity.current = snapshot(now);
    lastEdit.current = now;
    invalidate();
  }

  function recordPaste(event: ClipboardEvent) {
    if (!event.defaultPrevented)
      activity.current.pastedChars +=
        event.clipboardData.getData('text/plain').length;
  }

  async function polish(
    request: (
      text: string
    ) => Promise<{ polishedText: string; unchanged: boolean }>
  ) {
    if (pending || !isPolishableText(source)) return;
    const attempt = ++generation.current;
    setPending(true);
    setNotice('');
    setPreview(null);
    try {
      const result = await request(source);
      if (attempt !== generation.current) return;
      if (!result?.polishedText) throw new Error('Empty polish response');
      if (result.unchanged || source.trim() === result.polishedText.trim()) {
        setNotice('Your draft reads well as it is.');
      } else {
        setPreview({ before: source, after: result.polishedText, field });
      }
    } catch (error: any) {
      if (attempt === generation.current) {
        if (healthDetail) {
          reportFeatureHealth({
            feature: 'ai_polish_ui',
            outcome: 'error',
            detail: [healthDetail, featureHealthErrorCode(error)]
              .filter(Boolean)
              .join(':')
          });
        }
        setNotice(
          error?.response?.status === 429 || error?.status === 429
            ? 'Daily polish limit reached.'
            : 'Couldn’t polish this draft. Please try again.'
        );
      }
    } finally {
      if (attempt === generation.current) setPending(false);
    }
  }

  function accept() {
    if (!preview || preview.before !== source || preview.field !== field)
      return;
    activity.current.originalContent = originalNow() ?? preview.before;
    activity.current.polishedField = field;
    activity.current.polishedText = preview.after;
    setPolished(true);
    replaceText(preview.after, field);
    invalidate();
    if (healthDetail) {
      reportFeatureHealth({
        feature: 'ai_polish_ui',
        outcome: 'applied',
        detail: healthDetail
      });
    }
  }

  function originalNow() {
    const { originalContent, polishedText } = activity.current;
    return originalContent === undefined || polishedText === undefined
      ? originalContent
      : ownWords(originalContent, polishedText, source);
  }

  function revert() {
    const original = originalNow();
    const originalField = activity.current.polishedField;
    if (original === undefined || !originalField) return;
    delete activity.current.originalContent;
    delete activity.current.polishedField;
    delete activity.current.polishedText;
    setPolished(false);
    replaceText(original, originalField);
    invalidate();
    if (healthDetail) {
      reportFeatureHealth({
        feature: 'ai_polish_ui',
        outcome: 'undone',
        detail: healthDetail
      });
    }
  }

  return {
    recordEdit,
    recordPaste,
    restore,
    snapshot,
    getProvenance: (finalLength = text.length + (title?.length || 0)) =>
      writingProvenance(snapshot(), finalLength),
    polish,
    accept,
    revert,
    dismiss: invalidate,
    canPolish: isPolishableText(source),
    preview:
      preview?.before === source && preview.field === field
        ? preview.after
        : null,
    pending,
    polished,
    changedSincePolish,
    notice
  };
}
