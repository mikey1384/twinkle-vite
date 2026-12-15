import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import { useAppContext } from '~/contexts';
import Icon from '~/components/Icon';
import {
  manageBuildSecrets,
  type SecretChange,
  type SavedKey,
  type SecretSettings,
  type Service
} from '~/helpers/buildSecrets';
import { scanBuildSecret } from '~/helpers/buildSecretScan';
import { anchorClass, sheetClass } from './appSecretsStyles';
import { BUILD_WORKSPACE_COMPACT_MEDIA_QUERY } from './constants';

const serviceNames = {
  deepseek: 'DeepSeek',
  openai: 'OpenAI',
  openweather: 'OpenWeather'
};

function useSheetPosition() {
  const dialog = useRef<HTMLDialogElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = dialog.current!;
    const area = anchor.current!;
    const viewport = window.visualViewport;
    function align() {
      const compact = window.matchMedia(
        BUILD_WORKSPACE_COMPACT_MEDIA_QUERY
      ).matches;
      const rect = area.getBoundingClientRect();
      const left = compact ? viewport?.offsetLeft || 0 : rect.left;
      const top = compact ? viewport?.offsetTop || 0 : rect.top;
      const width = compact ? viewport?.width || innerWidth : rect.width;
      const height = compact ? viewport?.height || innerHeight : rect.height;
      Object.assign(node.style, {
        left: left + 'px',
        top: top + 'px',
        width: width + 'px',
        height: height + 'px'
      });
    }
    const observer = new ResizeObserver(align);
    observer.observe(area);
    align();
    node.showModal();
    window.addEventListener('resize', align);
    viewport?.addEventListener('resize', align);
    viewport?.addEventListener('scroll', align);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', align);
      viewport?.removeEventListener('resize', align);
      viewport?.removeEventListener('scroll', align);
      node.close();
    };
  }, []);
  return { dialog, anchor };
}

export default function AppSecretsSheet({
  buildId,
  onClose,
  onUseAI
}: {
  buildId: number;
  onClose: () => void;
  onUseAI: () => void;
}) {
  const { dialog, anchor } = useSheetPosition();
  const scroll = useRef<HTMLDivElement>(null);
  const {
    settings,
    editor,
    setEditor,
    deleting,
    setDeleting,
    busy,
    note,
    error,
    emailVersion,
    eligibility,
    canUse,
    providers,
    clear,
    change,
    testKey
  } = useAppSecrets(buildId);

  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [editor, deleting, busy, error]);

  return (
    <>
      <div ref={anchor} className={anchorClass} aria-hidden="true" />
      <dialog
        ref={dialog}
        aria-label="App Secrets"
        aria-modal="true"
        className={sheetClass}
        data-agent-off-limits="appSecrets"
        onCancel={(event) => {
          event.preventDefault();
          back();
        }}
      >
        <div className="toolbar row spread">
          <button className="subtle" type="button" onClick={back}>
            <Icon icon="arrow-left" /> Back
          </button>
          <strong>
            <Icon icon="lock" />{' '}
            {editor || deleting ? 'App Secrets' : 'Settings'}
          </strong>
        </div>
        <div ref={scroll} className="scroll">
          <div className="body stack">
            {busy && (
              <div className="notice" role="status">
                {busy}
              </div>
            )}
            {!busy && note && (
              <div className="notice" role="status">
                {note}
              </div>
            )}
            {error && <div role="alert">{error}</div>}
            {!settings && !busy && (
              <button onClick={() => change()}>Try again</button>
            )}
            {settings && eligibility && (
              <fieldset disabled={!!busy} className="stack">
                {editor && canUse ? (
                  <KeyEditor
                    providers={providers}
                    existing={editor === 'add' ? undefined : editor}
                    onCancel={back}
                    onSubmit={change}
                  />
                ) : deleting ? (
                  <>
                    <h2>Delete {deleting.name}?</h2>
                    <p>
                      This immediately stops calls using this key, including in
                      your published app. You’ll need the original key to
                      reconnect. This doesn’t cancel the key with your provider.
                    </p>
                    <div className="row">
                      <button onClick={back}>Cancel</button>
                      <button
                        className="primary danger"
                        onClick={() =>
                          change({
                            method: 'DELETE',
                            id: deleting.id,
                            body: { revision: deleting.revision }
                          })
                        }
                      >
                        Delete key
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <div className="row spread">
                        <h2>App Secrets</h2>
                        {canUse && (
                          <button
                            className="primary"
                            onClick={() => {
                              clear();
                              setEditor('add');
                            }}
                          >
                            <Icon icon="plus" /> Add secret
                          </button>
                        )}
                      </div>
                      <p>
                        Connect your app to services that need a private key.
                      </p>
                    </div>
                    <div className="trust">
                      <strong>
                        <Icon icon="lock" /> Hidden from code, visitors &amp;
                        remixes
                      </strong>
                      <p>
                        Twinkle keeps each key on its server and sends it only
                        to the service you choose.
                      </p>
                    </div>
                    {!eligibility.isAdult &&
                      (canUse ? (
                        <p className="state">
                          <Icon icon="check" /> Parent approved for all your
                          apps
                        </p>
                      ) : (
                        <ParentApproval
                          key={emailVersion}
                          eligibility={eligibility}
                          send={change}
                        />
                      ))}
                    {settings.secrets.length ? (
                      <>
                        <h3>Saved keys</h3>
                        {settings.secrets.map((key) => (
                          <article className="stack" key={key.id}>
                            <div>
                              <div className="row spread">
                                <code>{key.name}</code>
                                <span
                                  className={
                                    key.paused || !canUse
                                      ? 'state paused'
                                      : 'state'
                                  }
                                >
                                  {key.paused || !canUse ? 'Paused' : 'Saved'}
                                </span>
                              </div>
                              <p>
                                <Icon icon="globe" /> {key.allowedHost}
                              </p>
                            </div>
                            <div className="row spread">
                              <span className="mask" aria-label="Hidden key">
                                ••••••••
                              </span>
                              <div className="row">
                                {canUse && (
                                  <button
                                    onClick={() => {
                                      clear();
                                      setEditor(key);
                                    }}
                                  >
                                    Replace
                                  </button>
                                )}
                                {(canUse || !key.paused) && (
                                  <button
                                    onClick={() =>
                                      change({
                                        method: 'PATCH',
                                        id: key.id,
                                        body: {
                                          paused: !key.paused,
                                          revision: key.revision
                                        }
                                      })
                                    }
                                  >
                                    {key.paused ? 'Resume' : 'Pause'}
                                  </button>
                                )}
                                <button
                                  className="danger"
                                  onClick={() => {
                                    clear();
                                    setDeleting(key);
                                  }}
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                            {canUse && !key.paused && (
                              <div className="row">
                                <button
                                  className="subtle"
                                  onClick={() => testKey(key)}
                                >
                                  Test with my key
                                </button>
                                <span className="hint">
                                  Sends one real request. Charges may apply.
                                </span>
                              </div>
                            )}
                          </article>
                        ))}
                      </>
                    ) : (
                      <div className="empty">
                        <Icon icon="key" />
                        <h3>No keys yet</h3>
                        <p>
                          Add a key when your app needs one, or use Twinkle’s
                          built-in AI without a key.
                        </p>
                        <button className="subtle" onClick={onUseAI}>
                          Use built-in AI
                        </button>
                      </div>
                    )}
                    <p className="hint">
                      Your code can be remixed, but your keys stay with your
                      app. Signed-in visitors to a published app can use your
                      provider’s quota and may cause charges. Pause stops new
                      calls immediately.
                    </p>
                  </>
                )}
              </fieldset>
            )}
          </div>
        </div>
      </dialog>
    </>
  );

  function back() {
    if ((!editor && !deleting) || busy) return onClose();
    setEditor(null);
    setDeleting(null);
    clear();
  }
}

function useAppSecrets(buildId: number) {
  const auth = useAppContext((v) => v.requestHelpers.auth);
  const authRef = useRef(auth);
  authRef.current = auth;
  const getToken = useAppContext((v) => v.requestHelpers.getBuildApiToken);
  const fetchSecret = useAppContext((v) => v.requestHelpers.fetchBuildSecret);
  const [settings, setSettings] = useState<SecretSettings | null>(null);
  const [editor, setEditor] = useState<SavedKey | 'add' | null>(null);
  const [deleting, setDeleting] = useState<SavedKey | null>(null);
  const [busy, setBusy] = useState('Loading keys…');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const locked = useRef(false);
  const generation = useRef(0);
  const [emailVersion, setEmailVersion] = useState(0);
  const eligibility = settings?.eligibility;
  const pending = eligibility?.parentApprovalStatus === 'pending';
  const canUse = eligibility?.canManageSecrets;
  const providers = eligibility?.supportedProviders || [];

  useLayoutEffect(
    () => () => {
      generation.current++;
    },
    []
  );

  useEffect(() => {
    let active = true;
    async function refresh() {
      if (locked.current) return;
      const id = ++generation.current;
      try {
        const result = await manageBuildSecrets(
          authRef.current().headers,
          buildId
        );
        if (active && id === generation.current) {
          setSettings(result);
          if (pending && result.eligibility.canManageSecrets) {
            setNote('Parent approved.');
          }
        }
      } catch {
        if (active && id === generation.current && !pending)
          setError('Couldn’t load App Secrets. Please try again.');
      } finally {
        if (active && id === generation.current) setBusy('');
      }
    }
    if (!settings) void refresh();
    const timer = pending
      ? window.setInterval(() => {
          if (document.visibilityState === 'visible') void refresh();
        }, 12000)
      : undefined;
    if (pending) window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [buildId, pending, settings]);

  return {
    settings,
    editor,
    setEditor,
    deleting,
    setDeleting,
    busy,
    note,
    error,
    emailVersion,
    eligibility,
    canUse,
    providers,
    clear,
    change,
    testKey
  };

  function clear() {
    setError('');
    setNote('');
  }

  async function change(update?: SecretChange) {
    if (locked.current) return;
    locked.current = true;
    const id = ++generation.current;
    clear();
    setBusy(
      update?.method === 'request'
        ? 'Sending email…'
        : update
          ? 'Saving changes…'
          : 'Loading keys…'
    );
    try {
      const result = await manageBuildSecrets(auth().headers, buildId, update);
      if (generation.current !== id) return;
      setSettings(result);
      setEditor(null);
      setDeleting(null);
      switch (update?.method) {
        case 'request':
          setEmailVersion((v) => v + 1);
          setNote('Approval email sent.');
          break;
        case 'POST':
        case 'PUT':
          setNote('Saved safely on Twinkle’s server.');
          return result.secrets.find((key) =>
            update.method === 'POST'
              ? key.name === update.body.name &&
                key.provider === update.body.provider
              : key.id === update.id
          );
        case 'DELETE':
          setNote('Key deleted.');
          break;
        case 'PATCH':
          setNote(
            result.secrets.find((key) => key.id === update.id)?.paused
              ? 'Key paused.'
              : 'Key resumed.'
          );
          break;
      }
    } catch (cause: any) {
      if (generation.current !== id) return;
      const code = cause?.code;
      setError(changeError(code, cause?.status));
      if (![400, 429].includes(cause?.status) && code !== 'duplicate_name') {
        setEditor(null);
        setDeleting(null);
        const latest = await manageBuildSecrets(auth().headers, buildId).catch(
          () => null
        );
        if (latest && generation.current === id) setSettings(latest);
      }
    } finally {
      if (generation.current === id) {
        locked.current = false;
        setBusy('');
      }
    }
  }

  async function testKey(key: SavedKey) {
    const service = providers.find((item) => item.provider === key.provider);
    if (!service || locked.current) return;
    locked.current = true;
    const id = ++generation.current;
    clear();
    setBusy('Testing with ' + serviceNames[key.provider] + '…');
    try {
      const { token } = await getToken({ buildId, scopes: ['secrets:fetch'] });
      if (generation.current !== id) return;
      await fetchSecret({
        buildId,
        token,
        name: key.name,
        operation: service.operation,
        input:
          key.provider === 'openweather'
            ? { city: 'Seoul' }
            : { message: 'Reply with OK.' }
      });
      if (generation.current !== id) return;
      setNote(serviceNames[key.provider] + ' connected successfully.');
    } catch (cause: any) {
      if (generation.current !== id) return;
      setError(
        cause?.code === 'rate_limited'
          ? 'Please wait a little before testing again.'
          : 'The test failed. Check your key and provider account.'
      );
    } finally {
      if (generation.current === id) {
        locked.current = false;
        setBusy('');
      }
    }
  }
}

const inlineClass = css`
  && {
    position: static;
    width: 100%;
    border: 1px solid #dce2ec;
    border-radius: 14px;
    box-shadow: none;
    overflow: visible;
  }
  summary {
    cursor: pointer;
    color: #235bdd;
  }
  .body {
    padding: 14px;
  }
  .stack {
    gap: 12px;
  }
  h2 {
    font-size: 1.8rem;
  }
  .toolbar {
    border-radius: 14px 14px 0 0;
    padding: 6px 10px 6px 14px;
  }
`;

interface InlineAppSecretsProps {
  buildId: number;
  provider?: string;
  onDismiss: () => void;
  onSaved: (name: string) => void;
}

export function InlineAppSecrets(props: InlineAppSecretsProps) {
  return (
    <InlineSecretForm
      key={props.buildId + ':' + (props.provider || '')}
      {...props}
    />
  );
}

function InlineSecretForm({
  buildId,
  provider,
  onDismiss,
  onSaved
}: InlineAppSecretsProps) {
  const {
    settings,
    editor,
    setEditor,
    busy,
    note,
    error,
    emailVersion,
    eligibility,
    canUse,
    providers,
    clear,
    change,
    testKey
  } = useAppSecrets(buildId);
  const [savedId, setSavedId] = useState<SavedKey['id'] | null>(null);
  const preferred = providers.find(
    (item) => item.provider === provider
  )?.provider;
  const saved =
    settings?.secrets.filter((key) =>
      savedId !== null
        ? key.id === savedId
        : !preferred || key.provider === preferred
    ) || [];

  return (
    <section
      className={cx(sheetClass, inlineClass)}
      aria-label="App Secrets"
      data-agent-off-limits="appSecrets"
      onPaste={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      onSubmit={(event) => event.stopPropagation()}
    >
      <div className="toolbar row spread">
        <strong>
          <Icon icon="lock" /> App Secrets
        </strong>
        <button type="button" className="subtle" onClick={onDismiss}>
          Dismiss
        </button>
      </div>
      <div className="body stack">
        {(busy || note) && (
          <div className="notice" role="status">
            {busy || note}
          </div>
        )}
        {error && <div role="alert">{error}</div>}
        {!settings && !busy && (
          <button type="button" onClick={() => change()}>
            Try again
          </button>
        )}
        {eligibility && (
          <fieldset className="stack" disabled={!!busy}>
            {!canUse ? (
              <ParentApproval
                key={emailVersion}
                eligibility={eligibility}
                send={change}
              />
            ) : !providers.length ? (
              <p>No services are available right now.</p>
            ) : editor || !saved.length ? (
              <>
                <p className="state">
                  Your key stays out of chat and code. Twinkle sends it only to
                  the service you choose.
                </p>
                <KeyEditor
                  providers={providers}
                  inline
                  savedKeys={settings?.secrets}
                  saveError={error}
                  preferredProvider={preferred}
                  existing={editor && editor !== 'add' ? editor : undefined}
                  onCancel={() => {
                    if (!saved.length) return onDismiss();
                    clear();
                    setEditor(null);
                  }}
                  onSubmit={save}
                />
              </>
            ) : (
              <>
                {saved.map((key) => (
                  <div key={key.id} className="stack">
                    <div className="row spread">
                      <code>{key.name}</code>
                      <span className={key.paused ? 'state paused' : 'state'}>
                        {key.paused ? 'Paused' : 'Saved'}
                      </span>
                    </div>
                    <p>{key.allowedHost}</p>
                    <div className="row">
                      <button
                        type="button"
                        onClick={() => {
                          clear();
                          setEditor(key);
                        }}
                      >
                        Replace
                      </button>
                      {key.paused ? (
                        <button
                          type="button"
                          onClick={() =>
                            change({
                              method: 'PATCH',
                              id: key.id,
                              body: { paused: false, revision: key.revision }
                            })
                          }
                        >
                          Resume
                        </button>
                      ) : (
                        <button type="button" onClick={() => testKey(key)}>
                          Test with my key
                        </button>
                      )}
                    </div>
                    {!key.paused && (
                      <>
                        <p className="hint">
                          Testing sends one real request. Charges may apply.
                        </p>
                        <button
                          type="button"
                          className="primary"
                          onClick={() => onSaved(key.name)}
                        >
                          Continue with Lumine
                        </button>
                        <p className="hint">
                          This sends Lumine the key’s name and uses AI Energy.
                          The key stays private.
                        </p>
                      </>
                    )}
                  </div>
                ))}
                {savedId === null && (
                  <button
                    type="button"
                    className="subtle"
                    onClick={() => {
                      clear();
                      setEditor('add');
                    }}
                  >
                    Add another key
                  </button>
                )}
              </>
            )}
          </fieldset>
        )}
      </div>
    </section>
  );

  async function save(update: SecretChange) {
    const key = await change(update);
    if (key) setSavedId(key.id);
  }
}

function changeError(code: string, status: number) {
  switch (code) {
    case 'duplicate_name':
      return 'That name is already in use. Pick a different name.';
    case 'stale_revision':
      return 'This key changed in another window. Check the latest version before trying again.';
    case 'email_unavailable':
      return 'We couldn’t send the email. Check the address and try again.';
    case 'invalid_parent_email':
      return 'Enter your parent’s email. If a parent approved your Twinkle account, use that address.';
    case 'secret_unavailable':
      return 'App Secrets is unavailable right now. Please try again later.';
  }
  if (status === 429) return 'Please wait a little before trying again.';
  if (status === 403) return 'Check your access and parent approval.';
  if (status === 400) return 'Check the name and key and try again.';
  return 'Couldn’t confirm the change. Check your saved keys before trying again.';
}

function ParentApproval({
  eligibility,
  send
}: {
  eligibility: SecretSettings['eligibility'];
  send: (change: SecretChange) => void;
}) {
  const { parentApprovalStatus: status, parentEmailMasked: email } =
    eligibility;
  const [editing, setEditing] = useState(!email || status !== 'pending');
  const address = useRef<HTMLInputElement>(null);
  return (
    <article className="stack">
      <h3>Parent Approval</h3>
      {status === 'pending' && <strong>Waiting for parent approval</strong>}
      {status === 'expired' && (
        <p>The last link expired. Ask your parent again when you’re ready.</p>
      )}
      {status === 'declined' && (
        <p>
          Your parent declined the request. You can still use Twinkle’s built-in
          AI without a key.
        </p>
      )}
      {status === 'revoked' && (
        <p>Your parent withdrew approval. Your keys can’t be used.</p>
      )}
      <p>
        We’ll ask a parent before you save a key. Approval covers all your apps.
        Visitors can use your key’s quota and the service may charge you.
      </p>
      {editing ? (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            const value = address.current!.value.trim();
            if (!value || scanBuildSecret(value)) {
              address.current!.value = '';
              address.current!.focus();
              return;
            }
            address.current!.value = '';
            send({ method: 'request', body: { email: value } });
          }}
        >
          <label>
            Parent’s email
            <input
              type="email"
              required
              autoComplete="off"
              ref={address}
              maxLength={254}
            />
          </label>
          <div className="row">
            <button className="primary">Send approval email</button>
            {status === 'pending' && (
              <button type="button" onClick={() => setEditing(false)}>
                Cancel
              </button>
            )}
          </div>
        </form>
      ) : (
        <div className="row">
          <span>{email}</span>
          <button onClick={() => send({ method: 'request', body: {} })}>
            Resend
          </button>
          <button className="subtle" onClick={() => setEditing(true)}>
            Change email
          </button>
        </div>
      )}
    </article>
  );
}

function KeyEditor({
  providers,
  preferredProvider,
  inline = false,
  savedKeys,
  saveError,
  existing,
  onCancel,
  onSubmit
}: {
  providers: Service[];
  preferredProvider?: Service['provider'];
  inline?: boolean;
  savedKeys?: SavedKey[];
  saveError?: string;
  existing?: SavedKey;
  onCancel: () => void;
  onSubmit: (change: SecretChange) => void;
}) {
  const [provider, setProvider] = useState(
    existing?.provider || preferredProvider || providers[0]?.provider
  );
  const [name, setName] = useState(
    existing?.name || provider?.toUpperCase() + '_API_KEY'
  );
  const [error, setError] = useState('');
  const valueInput = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const input = valueInput.current;
    return () => {
      if (input) input.value = '';
    };
  }, []);
  const nameDetails = useRef<HTMLDetailsElement>(null);
  const duplicate = !existing && savedKeys?.some((key) => key.name === name);
  useLayoutEffect(() => {
    if (nameDetails.current && (duplicate || saveError || error)) {
      nameDetails.current.open = true;
    }
  }, [duplicate, saveError, error]);

  const nameField = (
    <label>
      Name
      <input
        aria-label="Name"
        autoComplete="off"
        spellCheck={false}
        value={name}
        readOnly={!!existing}
        maxLength={64}
        onChange={(event) => {
          if (scanBuildSecret(event.target.value)) {
            setError(
              'Use the password field for your key. Name is visible in code.'
            );
            setName('');
            return;
          }
          setName(event.target.value.toUpperCase());
        }}
        required={!inline}
      />
      <span className="hint">Lumine uses this name in your code.</span>
    </label>
  );
  const host =
    existing?.allowedHost ||
    providers.find((item) => item.provider === provider)?.allowedHost;
  return (
    <form className="stack" onSubmit={submit} autoComplete="off">
      {!inline && <h2>{existing ? 'Replace secret' : 'Add secret'}</h2>}
      {inline && existing && <strong>Replace {existing.name}</strong>}
      {!existing && (
        <label>
          Service
          <select
            value={provider}
            onChange={(event) => {
              const choice = event.target.value as Service['provider'];
              setProvider(choice);
              setName(choice.toUpperCase() + '_API_KEY');
              valueInput.current!.value = '';
              setError('');
            }}
          >
            {providers.map((service) => (
              <option key={service.provider} value={service.provider}>
                {serviceNames[service.provider]}
              </option>
            ))}
          </select>
        </label>
      )}
      {!inline && nameField}
      {inline ? (
        <p className="hint">Only sent to {host}</p>
      ) : (
        <label>
          Only send to this website
          <input readOnly value={host || ''} />
        </label>
      )}
      <label>
        {inline
          ? existing
            ? 'New API key'
            : 'API key'
          : existing
            ? 'New value'
            : 'Value'}
        <input
          ref={valueInput}
          type="password"
          required
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          disabled={!host}
          onPaste={(event) => {
            if (/[\r\n]/.test(event.clipboardData.getData('text/plain'))) {
              event.preventDefault();
              valueInput.current!.value = '';
              setError('Paste a single key without line breaks.');
            }
          }}
        />
      </label>
      {inline && !existing && (
        <details ref={nameDetails}>
          <summary>Customize the key name</summary>
          {nameField}
          {duplicate && (
            <p role="alert">
              That name is already in use. Pick a different name.
            </p>
          )}
        </details>
      )}
      <p>
        {existing && !existing.paused
          ? 'Your app will use the new key right away. '
          : ''}
        You can replace a saved key, but you can’t see it again. Signed-in
        visitors to your published app may use your quota or cause charges from{' '}
        {serviceNames[provider]}.
      </p>
      {error && <div role="alert">{error}</div>}
      <div className="row">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className="primary" type="submit" disabled={!host}>
          <Icon icon="lock" /> {existing ? 'Replace key' : 'Save secret'}
        </button>
      </div>
    </form>
  );

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!host || !valueInput.current) return;
    if (duplicate) {
      if (nameDetails.current) nameDetails.current.open = true;
      return;
    }
    if (
      !/^[A-Z][A-Z0-9_]{0,63}$/.test(name) ||
      /^(TWINKLE|LUMINE)_/.test(name) ||
      scanBuildSecret(name)
    ) {
      if (nameDetails.current) nameDetails.current.open = true;
      setError(
        'Start with a letter and use only letters, numbers and underscores. TWINKLE_ and LUMINE_ are reserved.'
      );
      return;
    }
    const value = valueInput.current.value;
    valueInput.current.value = '';
    if (
      !value.trim() ||
      new TextEncoder().encode(value).length > 4096 ||
      /\p{Cc}/u.test(value)
    ) {
      setError('Enter a single API key without line breaks.');
      return;
    }
    setError('');
    onSubmit(
      existing
        ? {
            method: 'PUT',
            id: existing.id,
            body: { revision: existing.revision, value }
          }
        : { method: 'POST', body: { name, provider, value } }
    );
  }
}
