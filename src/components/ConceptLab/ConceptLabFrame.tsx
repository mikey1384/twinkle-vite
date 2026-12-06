import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import {
  buildSandboxedConceptLabSrcDoc,
  clampConceptLabHeight,
  CONCEPT_LAB_MAX_STATE_BYTES,
  generateConceptLabToken,
  type ConceptLabCommandData
} from '~/helpers/conceptLab';
import { subscribeConceptLabCommands } from '~/helpers/conceptLabStore';

export interface ConceptLabFrameHandle {
  sendAction: (action: string, payload?: Record<string, unknown>) => void;
}

export interface ConceptLabLiveStateEvent {
  summary: string;
  state: Record<string, unknown> | null;
}

interface ConceptLabFrameProps {
  labId?: number;
  title: string;
  html: string;
  minHeight?: number;
  maxHeight?: number;
  initialState?: Record<string, unknown> | null;
  paused?: boolean;
  onStateChange?: (next: ConceptLabLiveStateEvent) => void;
}

const ConceptLabFrame = React.forwardRef<
  ConceptLabFrameHandle,
  ConceptLabFrameProps
>(function ConceptLabFrame(
  {
    labId,
    title,
    html,
    minHeight = 260,
    maxHeight = 760,
    initialState = null,
    paused = false,
    onStateChange
  },
  ref
) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;
  const pendingInitialStateRef = useRef<Record<string, unknown> | null>(
    initialState
  );
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const { outToken, inToken, srcDoc } = useMemo(() => {
    const nextOutToken = generateConceptLabToken();
    const nextInToken = generateConceptLabToken();
    const nextScriptNonce = generateConceptLabToken().replace(/[^a-zA-Z0-9_-]/g, '');
    return {
      outToken: nextOutToken,
      inToken: nextInToken,
      srcDoc: buildSandboxedConceptLabSrcDoc({
        html,
        outToken: nextOutToken,
        inToken: nextInToken,
        scriptNonce: nextScriptNonce
      })
    };
  }, [html]);
  const [height, setHeight] = useState<number>(() =>
    Math.max(260, Math.min(maxHeight, minHeight))
  );

  const sendActionToFrame = useCallback(
    (action: string, payload: Record<string, unknown> = {}) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      win.postMessage(
        {
          source: 'twinkle_concept_lab_host',
          token: inToken,
          type: 'lab_action',
          action,
          payload
        },
        '*'
      );
    },
    [inToken]
  );

  useImperativeHandle(
    ref,
    () => ({
      sendAction: sendActionToFrame
    }),
    [sendActionToFrame]
  );

  // Listen to 2-way postMessages strictly verified by iframe source + opaque token
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (!iframeRef.current?.contentWindow) return;
      if (event.source !== iframeRef.current.contentWindow) return;
      if (event.origin !== 'null') return;
      const data = event.data;
      if (
        !data ||
        typeof data !== 'object' ||
        data.source !== 'twinkle_concept_lab' ||
        data.token !== outToken
      ) {
        return;
      }
      if (data.type === 'lab_resize') {
        const clamped = Math.min(
          maxHeight,
          Math.max(minHeight, clampConceptLabHeight(data.height))
        );
        setHeight((prev) => (Math.abs(prev - clamped) >= 2 ? clamped : prev));
      } else if (data.type === 'lab_state') {
        if (pendingInitialStateRef.current) {
          const toRestore = pendingInitialStateRef.current;
          pendingInitialStateRef.current = null;
          sendActionToFrame('restore_state', toRestore);
          return;
        }
        if (pausedRef.current) return;
        const summary =
          typeof data.summary === 'string'
            ? data.summary.trim().slice(0, 280)
            : '';
        let state: Record<string, unknown> | null = null;
        if (
          data.state &&
          typeof data.state === 'object' &&
          !Array.isArray(data.state)
        ) {
          try {
            const serialized = JSON.stringify(data.state);
            if (serialized && serialized.length <= CONCEPT_LAB_MAX_STATE_BYTES) {
              state = JSON.parse(serialized);
            }
          } catch {
            state = null;
          }
        }
        if (summary || state) {
          onStateChangeRef.current?.({ summary, state });
        }
      }
    }

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [outToken, minHeight, maxHeight, sendActionToFrame]);

  // Subscribe to Zero/Ciel live drive_interactive_lab commands targeting THIS exact lab
  useEffect(() => {
    return subscribeConceptLabCommands((cmd: ConceptLabCommandData) => {
      if (pausedRef.current) return;
      if (!cmd.labId || !labId || cmd.labId !== labId) return;
      sendActionToFrame(cmd.action, cmd.payload);
    });
  }, [labId, sendActionToFrame]);

  return (
    <div
      className={css`
        width: 100%;
        background: #ffffff;
        overflow: hidden;
        transition: height 180ms ease;
      `}
      style={{ height: `${height}px` }}
    >
      <iframe
        ref={iframeRef}
        title={title || 'Twinkle Concept Lab'}
        srcDoc={srcDoc}
        sandbox="allow-scripts"
        scrolling="no"
        className={css`
          width: 100%;
          height: 100%;
          border: 0;
          display: block;
          background: #ffffff;
        `}
      />
    </div>
  );
});

export default ConceptLabFrame;
