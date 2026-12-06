import React, { useCallback, useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import ConceptLabFrame, {
  type ConceptLabFrameHandle,
  type ConceptLabLiveStateEvent
} from './ConceptLabFrame';
import ConceptLabModal from './ConceptLabModal';
import {
  getCachedConceptLabHtml,
  setCachedConceptLabHtml,
  type ActiveLabContext,
  type ConceptLabData
} from '~/helpers/conceptLab';
import {
  attachConceptLabToComposer,
  setLiveConceptLabState
} from '~/helpers/conceptLabStore';
import { openAssistantDock } from '~/containers/App/AssistantDock/dockState';

interface ConceptLabCardProps {
  lab: ConceptLabData;
  channelId?: number;
  topicId?: number;
  inAssistantDock?: boolean;
  assistantName?: 'Zero' | 'Ciel';
  onAskDirect?: (question: string, context: ActiveLabContext) => Promise<void> | void;
}

export default function ConceptLabCard({
  lab,
  channelId = 0,
  topicId = 0,
  inAssistantDock = false,
  assistantName,
  onAskDirect
}: ConceptLabCardProps) {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const loadConceptLab = useAppContext((v) => v.requestHelpers.loadConceptLab);
  const remixConceptLab = useAppContext((v) => v.requestHelpers.remixConceptLab);
  const saveChatMessage = useAppContext((v) => v.requestHelpers.saveChatMessage);

  const resolvedAssistant: 'Zero' | 'Ciel' =
    assistantName || (lab.persona === 'ciel' ? 'Ciel' : 'Zero');

  const [html, setHtml] = useState<string>(
    () => lab.html || getCachedConceptLabHtml(lab.id) || ''
  );
  const [loading, setLoading] = useState<boolean>(!html);
  const [loadError, setLoadError] = useState<string>('');
  const inlineFrameRef = useRef<ConceptLabFrameHandle | null>(null);
  const [expanded, setExpanded] = useState<boolean>(false);
  const [remixing, setRemixing] = useState<boolean>(false);
  const [remixError, setRemixError] = useState<string>('');
  const [attachedFlash, setAttachedFlash] = useState<boolean>(false);

  const [liveState, setLiveState] = useState<ActiveLabContext>(() => ({
    labId: lab.id,
    sourceKind: lab.sourceKind,
    title: lab.title,
    ...(lab.subject ? { subject: lab.subject } : {}),
    summary: lab.summary || lab.title,
    state: null
  }));

  const prevLabIdRef = useRef<number>(lab.id);

  useEffect(() => {
    if (prevLabIdRef.current === lab.id) return;
    prevLabIdRef.current = lab.id;
    setLiveState({
      labId: lab.id,
      sourceKind: lab.sourceKind,
      title: lab.title,
      ...(lab.subject ? { subject: lab.subject } : {}),
      summary: lab.summary || lab.title,
      state: null
    });
    setExpanded(false);
    setLoadError('');
    setRemixError('');
    setAttachedFlash(false);
  }, [lab.id, lab.sourceKind, lab.subject, lab.summary, lab.title]);

  useEffect(() => {
    if (lab.html) {
      setCachedConceptLabHtml(lab.id, lab.html);
      setHtml(lab.html);
      setLoading(false);
      return;
    }
    const cached = getCachedConceptLabHtml(lab.id);
    if (cached) {
      setHtml(cached);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    loadConceptLab(lab.id)
      .then((res: any) => {
        if (cancelled) return;
        const fetchedHtml = String(res?.lab?.html || '');
        if (fetchedHtml) {
          setCachedConceptLabHtml(lab.id, fetchedHtml);
          setHtml(fetchedHtml);
        } else {
          setLoadError('This Concept Lab could not be loaded.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('This Concept Lab could not be loaded right now.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lab.id, lab.html, loadConceptLab]);

  const handleStateChange = useCallback(
    (next: ConceptLabLiveStateEvent) => {
      const updated: ActiveLabContext = {
        labId: lab.id,
        sourceKind: lab.sourceKind,
        title: lab.title,
        ...(lab.subject ? { subject: lab.subject } : {}),
        summary: next.summary || lab.summary || lab.title,
        state: next.state
      };
      setLiveState(updated);
      setLiveConceptLabState(`lab:${lab.id}`, updated);
    },
    [lab.id, lab.sourceKind, lab.subject, lab.summary, lab.title]
  );

  const handleAskAboutThis = useCallback(() => {
    if (!inAssistantDock && channelId > 0) {
      attachConceptLabToComposer(channelId, liveState);
      setAttachedFlash(true);
      setTimeout(() => setAttachedFlash(false), 1800);
      return;
    }
    openAssistantDock(resolvedAssistant, {
      kind: 'page',
      label: liveState.summary || lab.title,
      activeLabContext: liveState
    });
    setAttachedFlash(true);
    setTimeout(() => setAttachedFlash(false), 1800);
  }, [channelId, inAssistantDock, liveState, resolvedAssistant, lab.title]);

  const handleRemix = useCallback(async () => {
    if (remixing) return;
    setRemixing(true);
    setRemixError('');
    try {
      const res = await remixConceptLab({ labId: lab.id });
      const editPath = String(res?.editPath || '');
      if (editPath) {
        setExpanded(false);
        navigate(editPath);
      } else {
        setRemixError('Could not create a Lumine Build draft right now.');
      }
    } catch (error: any) {
      setRemixError(
        error?.response?.data?.error ||
          error?.message ||
          'Could not create a Lumine Build draft right now.'
      );
    } finally {
      setRemixing(false);
    }
  }, [lab.id, navigate, remixConceptLab, remixing]);

  const handleModalQuestion = useCallback(
    async (question: string, context: ActiveLabContext) => {
      if (onAskDirect) {
        await onAskDirect(question, context);
        return;
      }
      if (channelId > 0 && userId) {
        const res = await saveChatMessage({
          message: {
            userId,
            content: question,
            channelId,
            isNotification: false,
            subjectId: topicId || 0,
            settings: {
              activeLabContext: context
            }
          },
          targetMessageId: null,
          targetSubject: null,
          isCielChat: resolvedAssistant === 'Ciel',
          isZeroChat: resolvedAssistant === 'Zero',
          thinkHard: false
        });
        if (!res || res.error || res.message?.settings?.saveFailed) {
          throw new Error(
            String(
              res?.error ||
                'Could not send your question right now. Please try again.'
            )
          );
        }
      }
    },
    [channelId, onAskDirect, resolvedAssistant, saveChatMessage, topicId, userId]
  );

  return (
    <section
      aria-label={`Concept Lab: ${lab.title}`}
      className={css`
        margin-top: 10px;
        width: 100%;
        max-width: 680px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 20px;
        overflow: hidden;
      `}
    >
      {/* Calm top bar: subtle Concept Lab pill + crisp title + single Expand button */}
      <div
        className={css`
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 12px 14px 10px 16px;
          border-bottom: 1px solid #f1f5f9;
        `}
      >
        <div
          className={css`
            display: flex;
            align-items: center;
            gap: 9px;
            min-width: 0;
          `}
        >
          <span
            className={css`
              flex: 0 0 auto;
              display: inline-flex;
              align-items: center;
              padding: 3px 9px;
              border-radius: 999px;
              background: #eff6ff;
              border: 1px solid #bfdbfe;
              color: #2563eb;
              font-size: 11.5px;
              font-weight: 700;
              white-space: nowrap;
            `}
          >
            Concept Lab
          </span>
          <h4
            className={css`
              margin: 0;
              font-size: 15px;
              font-weight: 700;
              color: #0f172a;
              line-height: 1.3;
              min-width: 0;
              display: -webkit-box;
              -webkit-line-clamp: 2;
              -webkit-box-orient: vertical;
              overflow: hidden;
            `}
          >
            {lab.title}
          </h4>
        </div>

        <button
          type="button"
          onClick={() => setExpanded(true)}
          disabled={!html}
          aria-label="Expand Concept Lab"
          title="Expand"
          className={css`
            flex: 0 0 auto;
            width: 44px;
            height: 44px;
            border-radius: 12px;
            border: 1px solid #e2e8f0;
            background: #ffffff;
            color: #475569;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: background 140ms ease, color 140ms ease;
            &:hover:not(:disabled) {
              background: #f5f7fa;
              color: #0f172a;
            }
            &:disabled {
              opacity: 0.45;
              cursor: not-allowed;
            }
          `}
        >
          <Icon icon="expand" />
        </button>
      </div>

      {/* Sandboxed interactive stage */}
      <div
        className={css`
          width: 100%;
          background: #ffffff;
        `}
      >
        {loading ? (
          <div
            className={css`
              min-height: 220px;
              display: flex;
              align-items: center;
              justify-content: center;
              color: #64748b;
              font-size: 14px;
            `}
          >
            Preparing Concept Lab…
          </div>
        ) : loadError ? (
          <div
            className={css`
              padding: 24px 16px;
              text-align: center;
              color: #64748b;
              font-size: 14px;
            `}
          >
            {loadError}
          </div>
        ) : (
          <ConceptLabFrame
            ref={inlineFrameRef}
            labId={lab.id}
            title={lab.title}
            html={html}
            minHeight={240}
            maxHeight={720}
            paused={expanded}
            onStateChange={handleStateChange}
          />
        )}
      </div>

      {/* Calm bottom bar: at most 2 clear actions on one non-wrapping row */}
      <div
        className={css`
          display: flex;
          flex-wrap: nowrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 10px 14px 12px;
          border-top: 1px solid #f1f5f9;
          background: #fafbfd;
        `}
      >
        <button
          type="button"
          onClick={handleAskAboutThis}
          className={css`
            flex: 0 0 auto;
            min-height: 44px;
            padding: 0 14px;
            border-radius: 12px;
            border: 1px solid ${attachedFlash ? '#86efac' : '#bfdbfe'};
            background: ${attachedFlash ? '#f0fdf4' : '#eff6ff'};
            color: ${attachedFlash ? '#15803d' : '#1d4ed8'};
            font-size: 13.5px;
            font-weight: 700;
            white-space: nowrap;
            display: inline-flex;
            align-items: center;
            gap: 7px;
            cursor: pointer;
            transition: background 140ms ease, border-color 140ms ease;
            &:hover {
              background: ${attachedFlash ? '#dcfce7' : '#dbeafe'};
            }
          `}
        >
          <Icon icon={attachedFlash ? 'check' : 'comment-dots'} />
          <span>{attachedFlash ? 'Attached' : 'Ask about this'}</span>
        </button>

        <button
          type="button"
          disabled={remixing || !html}
          onClick={handleRemix}
          aria-label="Remix in Lumine"
          className={css`
            min-width: 0;
            min-height: 44px;
            padding: 0 12px;
            border-radius: 12px;
            border: 1px solid transparent;
            background: transparent;
            color: #64748b;
            font-size: 13px;
            font-weight: 600;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            display: inline-flex;
            align-items: center;
            gap: 6px;
            cursor: pointer;
            &:hover:not(:disabled) {
              background: #f1f5f9;
              color: #0f172a;
            }
            &:disabled {
              opacity: 0.45;
              cursor: not-allowed;
            }
          `}
        >
          <Icon icon="code-branch" />
          <span>{remixing ? 'Opening…' : 'Remix in Lumine'}</span>
        </button>
      </div>

      {remixError && (
        <div
          role="alert"
          className={css`
            padding: 8px 16px 12px;
            font-size: 12.5px;
            color: #dc2626;
            background: #fafbfd;
          `}
        >
          {remixError}
        </div>
      )}

      {expanded && html && (
        <ConceptLabModal
          lab={lab}
          html={html}
          liveState={liveState}
          assistantName={resolvedAssistant}
          onLiveStateChange={handleStateChange}
          onSubmitQuestion={
            onAskDirect || (channelId > 0 && userId)
              ? handleModalQuestion
              : undefined
          }
          onRemix={handleRemix}
          remixing={remixing}
          onClose={() => {
            setExpanded(false);
            if (liveState.state) {
              inlineFrameRef.current?.sendAction('restore_state', liveState.state);
            }
          }}
        />
      )}
    </section>
  );
}
