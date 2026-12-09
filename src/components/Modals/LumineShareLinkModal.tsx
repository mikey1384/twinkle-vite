import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import LumineCampaignOffer from '~/components/LumineCampaignOffer';
import { useAppContext } from '~/contexts';
import {
  readCampaignPayout,
  type CampaignPayout
} from '~/helpers/lumineCampaignPayout';

const LABEL_MAX = 60;

// "Share & Earn KP" on a published Lumine app: one labeled campaign link to
// the app's own standalone address (never a twin-kle.com/app link, which
// earns no visit KP). The URL shown is exactly what the server returned.
export default function LumineShareLinkModal({
  buildId,
  appTitle,
  host,
  onHide
}: {
  buildId: number;
  appTitle: string;
  host?: string | null;
  onHide: () => void;
}) {
  const navigate = useNavigate();
  const createLumineShareLink = useAppContext(
    (v) => v.requestHelpers.createLumineShareLink
  );
  const creatingRef = useRef(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [label, setLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [link, setLink] = useState<{
    url: string;
    label: string;
    payout: CampaignPayout | null;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  useEffect(
    () => () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    },
    []
  );

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setCopyFailed(false);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopyFailed(true);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (creatingRef.current) return;
    creatingRef.current = true;
    setCreating(true);
    setError('');
    try {
      const data = await createLumineShareLink({
        buildId,
        label: label.trim() || undefined
      });
      const created = data?.link;
      if (!created?.url) throw new Error('This app can’t be shared right now.');
      setLink({
        url: created.url,
        label: created.label,
        payout: readCampaignPayout(created)
      });
      await copy(created.url);
    } catch (err: any) {
      setError(err?.message || 'Could not create a share link right now.');
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }

  return (
    <Modal
      modalKey="LumineShareLinkModal"
      isOpen
      onClose={onHide}
      hasHeader
      title="Share & Earn KP"
      size="sm"
    >
      <div className={bodyCls}>
        {/* Rates are unknown until the server quotes them for the created
            link (and are zero during a rollback), so the lead is neutral;
            the offer card below shows exactly what this link pays. */}
        <p className="lead">
          Share <strong>{appTitle}</strong> outside Twinkle with your own
          link, and see the real visitors and new learners it brings.
        </p>
        {link ? (
          <div className={resultCls} role="status">
            <span className="result-title">
              <Icon icon="circle-check" />
              {copied
                ? 'Copied — paste it anywhere'
                : copyFailed
                  ? 'Link ready — copy it below'
                  : 'Link ready'}
            </span>
            <code className="result-url">{link.url}</code>
            {link.payout && (
              <LumineCampaignOffer payout={link.payout} className={offerCls} />
            )}
            <div className="result-actions">
              <Button
                variant="solid"
                color="logoBlue"
                size="sm"
                shape="rounded"
                icon={copied ? 'check' : 'copy'}
                onClick={() => void copy(link.url)}
              >
                {copied ? 'Copied' : 'Copy link'}
              </Button>
              <Button
                variant="ghost"
                color="neutral"
                size="sm"
                shape="rounded"
                onClick={() => {
                  setLink(null);
                  setLabel('');
                  setCopied(false);
                }}
              >
                Make another
              </Button>
            </div>
          </div>
        ) : (
          <form className={formCls} onSubmit={handleCreate}>
            <label className="field">
              <span className="field-label">Campaign label (optional)</span>
              <input
                type="text"
                value={label}
                maxLength={LABEL_MAX}
                disabled={creating}
                placeholder="Where are you sharing? e.g. Class KakaoTalk, Discord"
                onChange={(e) => setLabel(e.target.value.slice(0, LABEL_MAX))}
              />
            </label>
            {host && (
              <span className="host">
                <Icon icon="globe" />
                <span>{host}</span>
              </span>
            )}
            {error && (
              <div className={errorCls} role="alert">
                {error}
              </div>
            )}
            <Button
              type="submit"
              variant="solid"
              color="logoBlue"
              shape="rounded"
              stretch
              loading={creating}
              disabled={creating}
              icon="link"
            >
              {creating ? 'Creating...' : 'Create & Copy Link'}
            </Button>
          </form>
        )}
        <button
          type="button"
          className={statsLinkCls}
          onClick={() => {
            onHide();
            navigate('/settings');
          }}
        >
          See visitors, signups & KP for all your links →
        </button>
      </div>
    </Modal>
  );
}

const bodyCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  font-family: var(--tw-font-ui);
  .lead {
    margin: 0;
    font-size: 1.4rem;
    line-height: 1.5;
    color: #334155;
  }
`;

const formCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .field-label {
    font-size: 1.25rem;
    font-weight: 700;
    color: #334155;
  }
  input {
    min-height: 4rem;
    padding: 0 1rem;
    border-radius: 10px;
    border: 1px solid #cbd5e1;
    font-size: 1.4rem;
    font-family: inherit;
    color: #0f172a;
    &:focus {
      outline: none;
      border-color: #418ceb;
      box-shadow: 0 0 0 3px rgba(65, 140, 235, 0.18);
    }
  }
  .host {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 1.25rem;
    color: #475569;
    word-break: break-all;
  }
`;

const resultCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 1rem 1.1rem;
  border-radius: 10px;
  border: 1px solid #bbf7d0;
  background: #f0fdf4;
  .result-title {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 1.35rem;
    font-weight: 700;
    color: #166534;
  }
  .result-url {
    font-size: 1.3rem;
    color: #0f172a;
    word-break: break-all;
    user-select: all;
  }
  .result-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
`;

const offerCls = css`
  background: #ffffff;
`;

const errorCls = css`
  padding: 0.7rem 0.9rem;
  border-radius: 8px;
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #991b1b;
  font-size: 1.3rem;
`;

const statsLinkCls = css`
  align-self: flex-start;
  padding: 0;
  border: none;
  background: none;
  color: #2563eb;
  font-size: 1.3rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  &:hover {
    text-decoration: underline;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
    border-radius: 4px;
  }
`;
