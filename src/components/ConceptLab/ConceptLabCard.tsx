import React, { useCallback, useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import { useAppContext, useKeyContext } from '~/contexts';
import ConceptLabFrame, {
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
  getLiveConceptLabState,
  setLiveConceptLabState
} from '~/helpers/conceptLabStore';
import { openAssistantDock } from '~/containers/App/AssistantDock/dockState';

interface ConceptLabCardProps {
  lab: ConceptLabData;
  channelId?: number;
  topicId?: number;
  inAssistantDock?: boolean;
  assistantName?: 'Zero' | 'Ciel';
  fresh?: boolean;
  onExpandedChange?: (open: boolean) => void;
}

function initialContext(lab: ConceptLabData): ActiveLabContext {
  return {
    labId: lab.id,
    sourceKind: lab.sourceKind,
    title: lab.title,
    subject: lab.subject,
    summary: lab.summary || lab.title,
    state: null
  };
}

export default function ConceptLabCard({
  lab: original,
  channelId = 0,
  topicId = 0,
  inAssistantDock = false,
  assistantName,
  fresh,
  onExpandedChange
}: ConceptLabCardProps) {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const loadConceptLab = useAppContext((v) => v.requestHelpers.loadConceptLab);
  const remixConceptLab = useAppContext(
    (v) => v.requestHelpers.remixConceptLab
  );
  const assistant =
    assistantName || (original.persona === 'ciel' ? 'Ciel' : 'Zero');
  const [expanded, setExpanded] = useState(false);
  const [version, setVersion] = useState<ConceptLabData | null>(null);
  const lab = version || original;
  const [forward, setForward] = useState<ConceptLabData[]>([]);
  const [loadingVersion, setLoadingVersion] = useState(false);
  const [reload, setReload] = useState(0);
  const [loaded, setLoaded] = useState<{ id: number; html: string } | null>(
    null
  );
  const [previousLoaded, setPreviousLoaded] = useState<{
    id: number;
    html: string;
  } | null>(null);
  const html =
    lab.html ||
    (loaded?.id === lab.id ? loaded.html : getCachedConceptLabHtml(lab.id));
  const previousHtml = lab.previousLabId
    ? getCachedConceptLabHtml(lab.previousLabId) ||
      (previousLoaded?.id === lab.previousLabId ? previousLoaded.html : null)
    : null;
  const [error, setError] = useState('');
  const [remixing, setRemixing] = useState(false);
  const [attached, setAttached] = useState(false);
  const [reported, setReported] = useState<ActiveLabContext | null>(null);
  const live = reported?.labId === lab.id ? reported : initialContext(lab);
  const stage = useRef<HTMLDivElement>(null);
  const autoOpened = useRef(false);
  const versionRequest = useRef(0);
  const skipRestore = useRef<number | null>(null);

  useEffect(() => {
    if (html) {
      setCachedConceptLabHtml(lab.id, html);
      return;
    }
    let current = true;
    setError('');
    loadConceptLab(lab.id)
      .then((result: any) => {
        if (!current) return;
        if (!result?.lab?.html) throw new Error();
        setLoaded({ id: lab.id, html: result.lab.html });
      })
      .catch(() => {
        if (current) setError('Couldn’t load this artifact.');
      });
    return () => {
      current = false;
    };
    // Request helpers are stable context actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lab.id, html, reload]);

  useEffect(() => {
    const prevId = lab.previousLabId;
    if (!expanded || !prevId || previousHtml) return;
    let current = true;
    loadConceptLab(prevId)
      .then((result: any) => {
        if (!current) return;
        const prevSource = result?.lab?.html;
        if (typeof prevSource === 'string' && prevSource.trim()) {
          setCachedConceptLabHtml(prevId, prevSource);
          setPreviousLoaded({ id: prevId, html: prevSource });
        }
      })
      .catch(() => {
        /* Previous version diff is progressive; ignore fetch errors quietly. */
      });
    return () => {
      current = false;
    };
    // Request helpers are stable context actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded, lab.previousLabId, previousHtml]);

  const toggle = useCallback(
    (open: boolean) => {
      if (!open) {
        versionRequest.current++;
        setLoadingVersion(false);
        setVersion(null);
        setForward([]);
        setError('');
      }
      setExpanded(open);
      onExpandedChange?.(open);
    },
    [onExpandedChange]
  );

  useEffect(() => {
    if (!fresh || autoOpened.current || original.presentation !== 'workspace')
      return;
    autoOpened.current = true;
    if (
      document.visibilityState === 'visible' &&
      stage.current?.getClientRects().length &&
      !stage.current.closest('[inert], [aria-hidden="true"]') &&
      !document.querySelector('dialog:modal, [aria-modal="true"]')
    )
      toggle(true);
  }, [fresh, original.presentation, toggle]);

  const handleStateChange = useCallback(
    (next: ConceptLabLiveStateEvent) => {
      const updated = {
        ...initialContext(lab),
        summary: next.summary || lab.summary || lab.title,
        state: next.state
      };
      setReported(updated);
      setLiveConceptLabState('lab:' + lab.id, updated);
    },
    [lab]
  );

  const selectVersion = useCallback((next: ConceptLabData) => {
    versionRequest.current++;
    setLoadingVersion(false);
    setVersion(next);
    setReported(null);
    setError('');
    skipRestore.current = null;
  }, []);

  const handleRevision = useCallback(
    (next: ConceptLabData) => {
      setForward([]);
      selectVersion(next);
    },
    [selectVersion]
  );

  return (
    <div
      ref={stage}
      className={css`
        width: 100%;
        min-width: 0;
        margin-top: 10px;
      `}
    >
      <ConceptLabModal
        lab={lab}
        html={html}
        previousHtml={previousHtml}
        expanded={expanded}
        onToggle={toggle}
        assistant={assistant}
        channelId={userId ? channelId : 0}
        topicId={topicId}
        context={live}
        onAsk={handleAsk}
        attached={attached}
        onRemix={handleRemix}
        remixing={remixing}
        onRefresh={refresh}
        error={error}
        onRevision={handleRevision}
        onBack={lab.previousLabId ? handleBack : undefined}
        onForward={forward.length ? handleForward : undefined}
        loadingVersion={loadingVersion}
      >
        {html ? (
          <ConceptLabFrame
            key={lab.id + ':' + reload}
            labId={lab.id}
            title={lab.title}
            html={html}
            minHeight={240}
            maxHeight={720}
            fill={expanded}
            initialState={
              skipRestore.current === lab.id
                ? null
                : getLiveConceptLabState('lab:' + lab.id)?.state ||
                  (lab.previousLabId
                    ? getLiveConceptLabState('lab:' + lab.previousLabId)?.state
                    : null)
            }
            onStateChange={handleStateChange}
          />
        ) : (
          <div
            className={css`
              display: grid;
              place-items: center;
              min-height: 220px;
              font-size: 1.4rem;
              color: #64748b;
            `}
            role="status"
          >
            {error ? (
              <button
                type="button"
                onClick={refresh}
                className={css`
                  min-height: 42px;
                  padding: 0 14px;
                  border-radius: 10px;
                  border: 1px solid #d1dae8;
                  background: #f7f9fc;
                  color: #1f5bb5;
                  font: inherit;
                  font-weight: 600;
                  cursor: pointer;
                `}
              >
                Try again
              </button>
            ) : (
              'Opening preview…'
            )}
          </div>
        )}
      </ConceptLabModal>
    </div>
  );

  function refresh() {
    skipRestore.current = lab.id;
    setReported(null);
    setLiveConceptLabState('lab:' + lab.id, initialContext(lab));
    setError('');
    setReload((n) => n + 1);
  }

  async function handleBack() {
    if (!lab.previousLabId || loadingVersion) return;
    const request = ++versionRequest.current;
    setLoadingVersion(true);
    try {
      const result = await loadConceptLab(lab.previousLabId);
      if (request !== versionRequest.current) return;
      if (result?.lab?.id !== lab.previousLabId || !result.lab.html)
        throw new Error();
      setForward((stack) => [lab, ...stack]);
      selectVersion({ ...result.lab, persona: lab.persona });
    } catch {
      if (request === versionRequest.current)
        setError('Couldn’t open the earlier version.');
    } finally {
      if (request === versionRequest.current) setLoadingVersion(false);
    }
  }

  function handleForward() {
    selectVersion(forward[0]);
    setForward((stack) => stack.slice(1));
  }

  function handleAsk() {
    if (!inAssistantDock && channelId > 0)
      attachConceptLabToComposer(channelId, live);
    else
      openAssistantDock(assistant, {
        kind: 'page',
        label: live.summary || lab.title,
        activeLabContext: live
      });
    setAttached(true);
    setTimeout(() => setAttached(false), 1800);
  }

  async function handleRemix() {
    if (remixing) return;
    setRemixing(true);
    setError('');
    try {
      const res = await remixConceptLab({ labId: lab.id });
      if (!res?.editPath) throw new Error('Couldn’t start a Lumine draft.');
      toggle(false);
      navigate(res.editPath);
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Couldn’t start a Lumine draft.'
      );
    } finally {
      setRemixing(false);
    }
  }
}
