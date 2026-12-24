import React, { useState } from 'react';
import { useAppContext } from '~/contexts';
import type { MadeChild, ParentLink } from './AddChild';
import type { ParentCopy } from './copy';

const thisYear = new Date().getFullYear();
const years = Array.from({ length: 19 }, (_, i) => thisYear - i);
const months = Array.from({ length: 12 }, (_, i) => i + 1);

// A parent makes their child's account. The parent stays signed in as
// themselves; making it is also their approval of a child under 14.
export default function MakeChild({
  t,
  onCancel,
  onMade
}: {
  t: ParentCopy;
  onCancel: () => void;
  onMade: (child: MadeChild, links: ParentLink[]) => void;
}) {
  const createChildAccount = useAppContext(
    (v) => v.requestHelpers.createChildAccount
  );
  const [firstname, setFirstname] = useState('');
  const [username, setUsername] = useState('');
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready =
    firstname.trim() &&
    username.trim() &&
    year &&
    month &&
    password.trim().length >= 5 &&
    consent;

  return (
    <form className="pd-make" onSubmit={submit}>
      <div className="pd-make-head">
        <h3>{t.makeTitle}</h3>
        <p>{t.makeLead}</p>
      </div>
      <div className="pd-make-field">
        <label className="pd-field-label" htmlFor="pd-make-name">
          {t.makeName}
        </label>
        <input
          id="pd-make-name"
          autoFocus
          className="pd-signin-input"
          value={firstname}
          maxLength={40}
          autoComplete="off"
          onChange={(e) => change(setFirstname, e.target.value)}
        />
      </div>
      <div className="pd-make-field" role="group" aria-label={t.makeBorn}>
        <span className="pd-field-label">{t.makeBorn}</span>
        <div className="pd-code-row">
          <select
            className="pd-signin-input"
            aria-label={t.makeYear}
            value={year}
            onChange={(e) => change(setYear, e.target.value)}
          >
            <option value="">{t.makeYear}</option>
            {years.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
          <select
            className="pd-signin-input"
            aria-label={t.makeMonth}
            value={month}
            onChange={(e) => change(setMonth, e.target.value)}
          >
            <option value="">{t.makeMonth}</option>
            {months.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="pd-make-field">
        <label className="pd-field-label" htmlFor="pd-make-username">
          {t.makeUsername}
        </label>
        <input
          id="pd-make-username"
          className="pd-signin-input"
          value={username}
          maxLength={19}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby="pd-make-username-hint"
          onChange={(e) => change(setUsername, e.target.value)}
        />
        <p id="pd-make-username-hint" className="pd-card-note">
          {t.makeUsernameHint}
        </p>
      </div>
      <div className="pd-make-field">
        <label className="pd-field-label" htmlFor="pd-make-password">
          {t.makePassword}
        </label>
        {/* shown as typed: the parent has to pass it on */}
        <input
          id="pd-make-password"
          className="pd-signin-input"
          value={password}
          maxLength={200}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => change(setPassword, e.target.value)}
        />
      </div>
      <div className="pd-make-consent">
        <label>
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              setError('');
            }}
          />
          <span>{t.makeConsent}</span>
        </label>
        <p className="pd-card-note">
          {t.makeCollect}{' '}
          <a href="/privacy" target="_blank" rel="noreferrer">
            {t.makePrivacy}
          </a>
        </p>
      </div>
      {error ? (
        <p className="pd-status-err" role="alert">
          {error}
        </p>
      ) : null}
      <div className="pd-make-actions">
        <button
          type="submit"
          className="pd-btn pd-btn-blue"
          disabled={busy || !ready}
        >
          {busy ? t.makeBusy : t.makeSubmit}
        </button>
        <button
          type="button"
          className="pd-btn pd-btn-soft"
          disabled={busy}
          onClick={onCancel}
        >
          {t.makeCancel}
        </button>
      </div>
    </form>
  );

  function change(set: (value: string) => void, value: string) {
    set(value);
    setError('');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    setError('');
    const name = username.trim();
    let links: ParentLink[];
    try {
      ({ links } = await createChildAccount({
        username: name,
        firstname: firstname.trim(),
        password,
        birthYear: Number(year),
        birthMonth: Number(month),
        consent
      }));
    } catch (err: any) {
      setError(t.makeErrors[err?.code] || t.makeFailed);
      setBusy(false);
      return;
    }
    onMade({ username: name, password }, links);
  }
}
