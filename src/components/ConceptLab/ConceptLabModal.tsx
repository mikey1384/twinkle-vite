import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import ConceptLabFrame, {
  type ConceptLabLiveStateEvent
} from './ConceptLabFrame';
import type { ActiveLabContext, ConceptLabData } from '~/helpers/conceptLab';

interface ConceptLabModalProps {
  lab: ConceptLabData;
  html: string;
  liveState: ActiveLabContext;
  assistantName: 'Zero' | 'Ciel';
  onLiveStateChange: (next: ConceptLabLiveStateEvent) => void;
  onSubmitQuestion?: (question: string, context: ActiveLabContext) => Promise<void> | void;
  onRemix?: () => void;
  remixing?: boolean;
  onClose: () => void;
}

export default function ConceptLabModal({
  lab,
  html,
  liveState,
  assistantName,
  onLiveStateChange,
  onSubmitQuestion,
  onRemix,
  remixing = false,
  onClose
}: ConceptLabModalProps) {
  const [askOpen, setAskOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState('');
  const [sendError, setSendError] = useState('');

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (askOpen) setAskOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [askOpen, onClose]);

  async function handleAskSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || sending || !onSubmitQuestion) return;
    setSending(true);
    setSentNotice('');
    setSendError('');
    try {
      await onSubmitQuestion(trimmed, liveState);
      setQuestion('');
      setSentNotice(`Sent to ${assistantName} with your current board state.`);
    } catch (error: any) {
      setSendError(
        error?.response?.data?.error ||
          error?.message ||
          `Could not send to ${assistantName} right now.`
      );
    } finally {
      setSending(false);
    }
  }

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lab.title}
      className={css`
        position: fixed;
        inset: 0;
        z-index: 10000;
        background: #f5f7fa;
        display: flex;
        flex-direction: column;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto,
          sans-serif;
      `}
    >
      {/* Calm uncluttered top header */}
      <header
        className={css`
          flex: 0 0 auto;
          background: #ffffff;
          border-bottom: 1px solid #e2e8f0;
          padding: 10px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          min-height: 60px;
        `}
      >
        <div
          className={css`
            display: flex;
            align-items: center;
            gap: 10px;
            min-width: 0;
          `}
        >
          <span
            className={css`
              flex: 0 0 auto;
              display: inline-flex;
              align-items: center;
              padding: 4px 10px;
              border-radius: 999px;
              background: #eff6ff;
              border: 1px solid #bfdbfe;
              color: #2563eb;
              font-size: 12px;
              font-weight: 700;
              letter-spacing: 0.01em;
            `}
          >
            Concept Lab
          </span>
          <h2
            className={css`
              margin: 0;
              font-size: 16px;
              font-weight: 700;
              color: #0f172a;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            `}
          >
            {lab.title}
          </h2>
        </div>

        <div
          className={css`
            display: flex;
            align-items: center;
            gap: 8px;
            flex: 0 0 auto;
          `}
        >
          {onRemix && (
            <button
              type="button"
              disabled={remixing}
              onClick={onRemix}
              className={css`
                display: none;
                @media (min-width: 768px) {
                  display: inline-flex;
                }
                align-items: center;
                gap: 6px;
                min-height: 44px;
                padding: 0 14px;
                border-radius: 12px;
                border: 1px solid #e2e8f0;
                background: #ffffff;
                color: #475569;
                font-size: 13.5px;
                font-weight: 600;
                cursor: pointer;
                &:hover:not(:disabled) {
                  background: #f8fafc;
                  color: #0f172a;
                }
              `}
            >
              <Icon icon="code-branch" />
              <span>{remixing ? 'Creating draft…' : 'Remix in Lumine'}</span>
            </button>
          )}
          {onSubmitQuestion && (
            <button
              type="button"
              onClick={() => setAskOpen((prev) => !prev)}
              aria-expanded={askOpen}
              className={css`
                display: none;
                @media (min-width: 960px) {
                  display: inline-flex;
                }
                align-items: center;
                gap: 7px;
                min-height: 44px;
                padding: 0 15px;
                border-radius: 12px;
                border: 1px solid ${askOpen ? '#418ceb' : '#bfdbfe'};
                background: ${askOpen ? '#418ceb' : '#eff6ff'};
                color: ${askOpen ? '#ffffff' : '#1d4ed8'};
                font-size: 13.5px;
                font-weight: 700;
                cursor: pointer;
              `}
            >
              <Icon icon="comment-dots" />
              <span>{askOpen ? `Hide ${assistantName}` : `Ask ${assistantName}`}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close expanded Concept Lab"
            className={css`
              width: 44px;
              height: 44px;
              border-radius: 12px;
              border: 1px solid #e2e8f0;
              background: #ffffff;
              color: #334155;
              display: inline-flex;
              align-items: center;
              justify-content: center;
              cursor: pointer;
              font-size: 16px;
              &:hover {
                background: #f1f5f9;
                color: #0f172a;
              }
            `}
          >
            <Icon icon="times" />
          </button>
        </div>
      </header>

      {/* Main layout: Desktop/Tablet-landscape canvas + optional collapsible drawer */}
      <div
        className={css`
          flex: 1 1 auto;
          min-height: 0;
          display: flex;
          overflow: hidden;
        `}
      >
        <div
          className={css`
            flex: 1 1 auto;
            overflow-y: auto;
            padding: 10px 4px 92px;
            display: flex;
            justify-content: center;
            align-items: flex-start;
            @media (min-width: 640px) {
              padding: 20px 16px 96px;
            }
            @media (min-width: 960px) {
              padding: 28px 28px 36px;
            }
          `}
        >
          <div
            className={css`
              width: 100%;
              max-width: 780px;
              background: #ffffff;
              border: 1px solid #e2e8f0;
              border-radius: 16px;
              overflow: hidden;
              @media (min-width: 640px) {
                border-radius: 20px;
              }
            `}
          >
            <ConceptLabFrame
              labId={lab.id}
              title={lab.title}
              html={html}
              minHeight={260}
              maxHeight={760}
              initialState={liveState.state}
              onStateChange={onLiveStateChange}
            />
          </div>
        </div>

        {/* Collapsible slim right Q&A drawer on Desktop & Tablet Landscape (>= 960px) */}
        {askOpen && onSubmitQuestion && (
          <aside
            aria-label={`Ask ${assistantName} about this Concept Lab`}
            className={css`
              display: none;
              @media (min-width: 960px) {
                display: flex;
              }
              flex: 0 0 340px;
              background: #ffffff;
              box-shadow: inset 1px 0 0 #e2e8f0;
              flex-direction: column;
              padding: 20px;
              gap: 14px;
            `}
          >
            <div
              className={css`
                display: flex;
                align-items: center;
                justify-content: space-between;
              `}
            >
              <strong
                className={css`
                  font-size: 15px;
                  color: #0f172a;
                `}
              >
                Ask {assistantName}
              </strong>
              <span
                className={css`
                  font-size: 12px;
                  font-weight: 600;
                  color: #16a34a;
                `}
              >
                Live state synced
              </span>
            </div>

            <div
              className={css`
                background: #f5f7fa;
                border: 1px solid #e2e8f0;
                border-radius: 14px;
                padding: 12px 14px;
                font-size: 13px;
                line-height: 1.5;
                color: #334155;
              `}
            >
              <div
                className={css`
                  font-size: 11.5px;
                  font-weight: 700;
                  color: #64748b;
                  margin-bottom: 4px;
                `}
              >
                ATTACHED BOARD STATE
              </div>
              {liveState.summary || lab.title}
            </div>

            <form
              onSubmit={handleAskSubmit}
              className={css`
                display: flex;
                flex-direction: column;
                gap: 10px;
              `}
            >
              <textarea
                rows={4}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={`Ask ${assistantName} anything about what you see here…`}
                className={css`
                  width: 100%;
                  border: 1px solid #cbd5e1;
                  border-radius: 14px;
                  padding: 12px;
                  font-size: 16px;
                  line-height: 1.45;
                  resize: vertical;
                  color: #0f172a;
                  &:focus {
                    outline: none;
                    border-color: #418ceb;
                  }
                `}
              />
              <button
                type="submit"
                disabled={!question.trim() || sending}
                className={css`
                  min-height: 44px;
                  border-radius: 12px;
                  border: 0;
                  background: #418ceb;
                  color: #ffffff;
                  font-size: 14px;
                  font-weight: 700;
                  cursor: pointer;
                  &:disabled {
                    opacity: 0.5;
                    cursor: not-allowed;
                  }
                `}
              >
                {sending ? 'Sending…' : `Send to ${assistantName}`}
              </button>
              {sentNotice && (
                <div
                  role="status"
                  className={css`
                    font-size: 13px;
                    color: #15803d;
                    background: #f0fdf4;
                    border: 1px solid #bbf7d0;
                    border-radius: 10px;
                    padding: 8px 10px;
                  `}
                >
                  {sentNotice}
                </div>
              )}
              {sendError && (
                <div
                  role="alert"
                  className={css`
                    font-size: 13px;
                    color: #b91c1c;
                    background: #fef2f2;
                    border: 1px solid #fecaca;
                    border-radius: 10px;
                    padding: 8px 10px;
                  `}
                >
                  {sendError}
                </div>
              )}
            </form>
          </aside>
        )}
      </div>

      {/* Phone & Tablet Portrait (< 960px): ONE floating bottom Ask pill -> clean bottom sheet */}
      {onSubmitQuestion && !askOpen && (
        <div
          className={css`
            position: fixed;
            left: 0;
            right: 0;
            bottom: max(18px, env(safe-area-inset-bottom));
            display: flex;
            justify-content: center;
            pointer-events: none;
            @media (min-width: 960px) {
              display: none;
            }
          `}
        >
          <button
            type="button"
            onClick={() => setAskOpen(true)}
            className={css`
              pointer-events: auto;
              min-height: 48px;
              padding: 0 22px;
              border-radius: 999px;
              border: 1px solid #2563eb;
              background: #418ceb;
              color: #ffffff;
              font-size: 14.5px;
              font-weight: 700;
              display: inline-flex;
              align-items: center;
              gap: 8px;
              box-shadow: 0 6px 20px rgba(15, 23, 42, 0.16);
              cursor: pointer;
            `}
          >
            <Icon icon="comment-dots" />
            <span>Ask {assistantName}</span>
          </button>
        </div>
      )}

      {/* Clean Bottom Sheet for Phone & Tablet Portrait (< 960px) */}
      {askOpen && onSubmitQuestion && (
        <div
          className={css`
            position: fixed;
            inset: 0;
            background: rgba(15, 23, 42, 0.35);
            display: flex;
            align-items: flex-end;
            justify-content: center;
            z-index: 10001;
            @media (min-width: 960px) {
              display: none;
            }
          `}
          onClick={() => setAskOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={css`
              width: 100%;
              max-width: 560px;
              background: #ffffff;
              border-top-left-radius: 22px;
              border-top-right-radius: 22px;
              border-top: 1px solid #e2e8f0;
              padding: 16px 18px max(20px, env(safe-area-inset-bottom));
              display: flex;
              flex-direction: column;
              gap: 12px;
            `}
          >
            <div
              className={css`
                width: 40px;
                height: 4px;
                border-radius: 999px;
                background: #cbd5e1;
                margin: 0 auto 4px;
              `}
            />
            <div
              className={css`
                display: flex;
                align-items: center;
                justify-content: space-between;
              `}
            >
              <strong style={{ fontSize: '15px', color: '#0f172a' }}>
                Ask {assistantName}
              </strong>
              <button
                type="button"
                onClick={() => setAskOpen(false)}
                aria-label="Close Ask sheet"
                className={css`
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
                `}
              >
                <Icon icon="times" />
              </button>
            </div>
            <div
              className={css`
                background: #f5f7fa;
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                padding: 10px 12px;
                font-size: 13px;
                color: #334155;
              `}
            >
              <strong>Attached:</strong> {liveState.summary || lab.title}
            </div>
            <form
              onSubmit={handleAskSubmit}
              className={css`
                display: flex;
                flex-direction: column;
                gap: 10px;
              `}
            >
              <textarea
                rows={3}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={`What do you want to ask ${assistantName}?`}
                className={css`
                  width: 100%;
                  border: 1px solid #cbd5e1;
                  border-radius: 14px;
                  padding: 12px;
                  font-size: 16px;
                  color: #0f172a;
                  &:focus {
                    outline: none;
                    border-color: #418ceb;
                  }
                `}
              />
              <button
                type="submit"
                disabled={!question.trim() || sending}
                className={css`
                  min-height: 46px;
                  border-radius: 12px;
                  border: 0;
                  background: #418ceb;
                  color: #ffffff;
                  font-size: 15px;
                  font-weight: 700;
                  cursor: pointer;
                  &:disabled {
                    opacity: 0.5;
                  }
                `}
              >
                {sending ? 'Sending…' : `Send to ${assistantName}`}
              </button>
              {sentNotice && (
                <div
                  role="status"
                  className={css`
                    font-size: 13px;
                    color: #15803d;
                    background: #f0fdf4;
                    border: 1px solid #bbf7d0;
                    border-radius: 10px;
                    padding: 8px 10px;
                  `}
                >
                  {sentNotice}
                </div>
              )}
              {sendError && (
                <div
                  role="alert"
                  className={css`
                    font-size: 13px;
                    color: #b91c1c;
                    background: #fef2f2;
                    border: 1px solid #fecaca;
                    border-radius: 10px;
                    padding: 8px 10px;
                  `}
                >
                  {sendError}
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(content, document.body)
    : null;
}
