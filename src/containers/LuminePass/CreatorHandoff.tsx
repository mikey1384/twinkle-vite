import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import { trackEvent } from '~/helpers/analytics';
import AppCover from '~/containers/ParentDashboard/AppCover';
import type { PortfolioApp } from '~/containers/ParentDashboard/types';
import { PASS_COPY, type PassLang, type PassTierKey } from './copy';

interface Snapshot {
  portfolio: PortfolioApp[];
  milestones: { puzzleSolves: number; wordWins: number; grammarClears: number };
}

export default function CreatorHandoff({
  enrolled,
  branchWaiting,
  returning,
  audience,
  lang,
  priceTier
}: {
  enrolled: boolean;
  branchWaiting: boolean;
  returning: boolean;
  audience: 'public' | 'beta';
  lang: PassLang;
  priceTier: PassTierKey;
}) {
  const loadSnapshot = useAppContext((v) => v.requestHelpers.loadParentCreatorSnapshot);
  const sendLink = useAppContext((v) => v.requestHelpers.requestLuminePassParentApproval);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [retry, setRetry] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setLoadError(false);
    loadSnapshot()
      .then((data: Snapshot) => { if (current) setSnapshot(data); })
      .catch(() => { if (current) setLoadError(true); });
    return () => { current = false; };
  }, [retry]);

  return (
    <section className="lp-shell lp-creator" id="start-trial" lang="en">
      <div className="lp-card lp-creator-grid">
        <div>
          <span className="lp-eyebrow">Builder &amp; Growth Snapshot</span>
          <h1 className="lp-h2">Share your portfolio with a parent</h1>
          {loadError ? (
            <button className="lp-btn-secondary" onClick={() => setRetry(retry + 1)}>
              Reload preview
            </button>
          ) : !snapshot ? <p role="status">Loading your work…</p> : (
            <>
              {snapshot.portfolio.slice(0, 3).map((app, index) => (
                <a key={app.buildId} className="lp-live-app" href={app.playUrl} target="_blank" rel="noopener noreferrer">
                  <span><AppCover title={app.title} thumbnailUrl={app.thumbnailUrl} index={index} /></span>
                  <span>
                    <strong>{app.title}</strong>
                    <span>{app.uniquePlayers} {app.uniquePlayers === 1 ? 'player' : 'players'} · v{app.versionCount}</span>
                  </span>
                  Play
                </a>
              ))}
              {!snapshot.portfolio.length ? <p>Only published apps appear here.</p> : null}
              <dl>
                <div><dt>Puzzles solved</dt><dd>{snapshot.milestones.puzzleSolves}</dd></div>
                <div><dt>Word Battle wins</dt><dd>{snapshot.milestones.wordWins}</dd></div>
                <div><dt>Grammar quests</dt><dd>{snapshot.milestones.grammarClears}</dd></div>
              </dl>
            </>
          )}
          <p>Parent Home shows your published apps, activity and progress. Your Zero and Ciel chats, DMs, diaries and drafts stay private.</p>
        </div>
        {branchWaiting && !returning ? (
          <div className="lp-banner" role="status">
            <strong>{PASS_COPY.en.branchWaitingTitle}</strong>
            <div>{PASS_COPY.en.branchWaitingBody}</div>
          </div>
        ) : <form className="lp-form-grid" onSubmit={handleSubmit}>
          <strong>
            {enrolled ? 'Free with Twinkle Academy' : returning ? 'Send a membership link' : 'Ask a parent to join the Twinkle Family Membership'}
          </strong>
          <p>
            {enrolled
              ? 'Your parent can verify their email and open Parent Home. No trial or payment.'
              : returning
                ? 'Your parent can sign in with their verified billing email and manage your plan.'
                : 'Your parent can start a 14-day trial without a card. A paid plan is optional.'}
          </p>
          <div className="lp-field">
            <label htmlFor="lp-parent-email">Parent email</label>
            <input className="lp-input" id="lp-parent-email" type="email" required disabled={busy}
              value={email} placeholder="parent@example.com"
              onChange={(e) => { setEmail(e.target.value); setMessage(''); setError(''); }} />
          </div>
          <div className="lp-field">
            <label htmlFor="lp-parent-name">Parent name (optional)</label>
            <input className="lp-input" id="lp-parent-name" disabled={busy}
              value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <button className="lp-btn-primary" type="submit" disabled={!snapshot || busy || !email.trim()}>
            {busy ? 'Sending…' : error ? 'Try again' : message ? 'Resend parent link' : 'Send parent link'}
          </button>
          <p>Email language · {lang === 'ko' ? 'Korean' : 'English'}</p>
          {message ? <div className="lp-banner" role="status">{message}</div> : null}
          {error ? <div className="lp-banner lp-banner-error" role="alert">{error}</div> : null}
        </form>}
      </div>
    </section>
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!snapshot || busy || !email.trim()) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await sendLink({
        payerEmail: email.trim(),
        payerName: name.trim(),
        lang,
        priceTier
      });
      if (result?.status === 'awaiting_admin') {
        setMessage('This address needs review. No email has been sent yet.');
      } else if (result?.approvalEmailSent || result?.billingLinkSent) {
        if (!enrolled) trackEvent('pass_parent_request', { tier: priceTier, audience });
        setMessage(result.billingLinkSent ? 'Billing sign-in link sent.' : 'Parent link sent. Ask them to check their inbox.');
      } else if (result?.alreadyActive) {
        setMessage('Your plan is active. Your parent can sign in to Parent Home with their verified email.');
      } else {
        setError('Couldn’t confirm delivery. Check the address and try again.');
      }
    } catch (err: any) {
      setError(err?.message || 'Couldn’t send your link. Please try again.');
    } finally {
      setBusy(false);
    }
  }
}
