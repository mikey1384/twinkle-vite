import React, { useEffect, useRef, useState } from 'react';
import { Horizon, icons } from './art';
import {
  audiences,
  chosen,
  consentChange,
  covers,
  layouts,
  themes,
  titles,
  toggle,
  type HighlightsApi,
  type Item,
  type Preferences,
  type Projection,
  type ResponseData,
  type Section,
  type Studio,
  type Visibility
} from './model';

const marks = {
  builds: icons.blocks,
  mastery: icons.trophy,
  posts: icons.palette,
  comments: icons['messages-square']
};
function Tile({ item }: { item: Item }) {
  const key = String(item.id);
  const tone =
    item.section === 'builds'
      ? ['blue', 'purple', 'green', 'gold'][Number(item.id) % 4]
      : key === 'grammar'
        ? 'green'
        : key === 'words' || key === 'cards'
          ? 'purple'
          : key === 'math' || key === 'xp'
            ? 'blue'
            : 'gold';
  const art: Record<string, React.ReactNode> = {
    grammar: icons['book-open-check'],
    math: icons.calculator,
    words: icons.languages,
    cards: icons.layers,
    kp: icons.star,
    xp: icons.zap
  };
  return (
    <span className="tile" data-tone={tone}>
      {item.section === 'builds' ? icons.blocks : art[key] || icons.trophy}
    </span>
  );
}
// The app's own picture, or its icon when there isn't one to show.
function AppArt({ item, className }: { item: Item; className: string }) {
  const [failedUrl, setFailedUrl] = useState('');
  if (!item.thumbnailUrl || item.thumbnailUrl === failedUrl) return null;
  return (
    <img
      className={className}
      src={item.thumbnailUrl}
      alt=""
      onError={() => setFailedUrl(item.thumbnailUrl || '')}
    />
  );
}
function shortDate(date?: string) {
  if (!date) return '';
  const day = new Date(date + 'T00:00:00Z');
  if (Number.isNaN(day.getTime())) return '';
  return day.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
    ...(day.getUTCFullYear() === new Date().getUTCFullYear()
      ? {}
      : { year: 'numeric' })
  });
}
const textLink = (item: Item) =>
  (item.section === 'posts' ? '/subjects/' : '/comments/') + item.id;
function Entry({ item }: { item: Item }) {
  if (item.section === 'builds')
    return (
      <a
        className="app"
        href={'/app/' + item.id}
        target="_blank"
        rel="noopener noreferrer"
      >
        <span className="art" aria-hidden="true">
          <Tile item={item} />
          <AppArt item={item} className="shot" />
        </span>
        <div className="flex">
          <div>
            <b>{item.title}</b>
            <span className="meta">
              {icons.users}
              {item.detail}
            </span>
          </div>
        </div>
        <span className="action">{icons['arrow-up-right']}Open</span>
      </a>
    );
  if (item.section === 'mastery')
    return (
      <div className="stat">
        <Tile item={item} />
        <div>
          <div className="metric-title">
            <b>{item.title}</b>
            {item.badge && <span className="percentile">{item.badge}</span>}
          </div>
          {item.detail && <small>{item.detail}</small>}
        </div>
        <strong>
          {item.value}
          {item.unit && <small>{item.unit}</small>}
        </strong>
      </div>
    );
  return (
    <a
      className="story"
      href={textLink(item)}
      target="_blank"
      rel="noopener noreferrer"
    >
      <b>
        {item.title}
        {icons['arrow-up-right']}
      </b>
      {item.excerpt && <p>{item.excerpt}</p>}
      <span className="meta">
        {icons['thumbs-up']}
        {[item.detail, shortDate(item.date)].filter(Boolean).join(' · ')}
      </span>
    </a>
  );
}
interface Editing {
  studio: Studio;
  p: Preferences;
  update: (changes: Partial<Preferences>) => void;
}
function Tools({
  section: k,
  editing,
  shown,
  open,
  setOpen
}: {
  section: Section;
  editing: Editing;
  shown: Section[];
  open: boolean;
  setOpen: (section?: Section) => void;
}) {
  const { p, update, studio } = editing;
  const index = shown.indexOf(k);
  const off = p.hiddenSections.includes(k);
  const candidates = studio.candidates.filter((i) => i.section === k);
  const full = candidates.filter((i) => chosen(p, i)).length >= 30;
  function move(delta: number) {
    // Move past the next section on screen, not past empty ones.
    const order = p.sectionOrder.filter((x) => x !== k);
    const next = order.indexOf(shown[index + delta]);
    order.splice(delta < 0 ? next : next + 1, 0, k);
    update({ sectionOrder: order });
  }
  return (
    <>
      <div className="tools flex">
        <button
          aria-expanded={open}
          onClick={() => setOpen(open ? undefined : k)}
        >
          {icons['pen-line']}
          {open ? 'Done' : 'Customize'}
        </button>
        <button
          disabled={!index}
          aria-label={'Move ' + titles[k] + ' up'}
          onClick={() => move(-1)}
        >
          ↑
        </button>
        <button
          disabled={index === shown.length - 1}
          aria-label={'Move ' + titles[k] + ' down'}
          onClick={() => move(1)}
        >
          ↓
        </button>
        <button
          className="switch"
          role="switch"
          aria-label={'Show ' + titles[k]}
          aria-checked={!off}
          onClick={() =>
            update({
              hiddenSections: off
                ? p.hiddenSections.filter((x) => x !== k)
                : [...p.hiddenSections, k]
            })
          }
        >
          {off ? 'Hidden' : 'Shown'}
          <i />
        </button>
      </div>
      {open && (
        <div className="tray">
          <strong>Choose your highlights</strong>
          <small>
            {!candidates.length
              ? 'Nothing to pick yet.'
              : full
                ? 'Remove a pick to add another.'
                : k === 'builds'
                  ? 'Choose a hero for your banner and spotlight.'
                  : 'Check the items you want to show.'}
          </small>
          {candidates.map((i) => (
            <div className="pick flex" key={i.id}>
              <label className="flex">
                <input
                  type="checkbox"
                  disabled={full && !chosen(p, i)}
                  checked={chosen(p, i)}
                  onChange={() => update(toggle(p, i))}
                />
                <span>
                  {i.title} ·{' '}
                  {[i.value, i.unit, i.badge, i.detail]
                    .filter(Boolean)
                    .join(' ')}
                  {i.suggested ? (
                    <em> Suggested</em>
                  ) : (
                    i.reason && <small>{i.reason}</small>
                  )}
                  {i.excerpt && <small>{i.excerpt}</small>}
                </span>
              </label>
              {k === 'builds' && (
                <button
                  disabled={full && !chosen(p, i)}
                  aria-pressed={p.heroBuildId === i.id}
                  onClick={() => update(toggle(p, i, true))}
                >
                  {p.heroBuildId === i.id ? '★ Hero' : 'Set hero'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function Edition({
  view,
  editing,
  back,
  notice
}: {
  view: Projection;
  editing?: Editing;
  back?: () => void;
  notice?: string;
}) {
  const [opened, setOpen] = useState<Section>();
  const open = editing && opened;
  const added = useRef<Section | undefined>(undefined);
  const order = editing?.p.sectionOrder || view.groups.map((g) => g.section);
  // A plain color cover shows the member's own words instead of nothing.
  const texts = view.groups.flatMap((g) => g.items).filter((i) => i.excerpt);
  const quote =
    view.coverStyle === 'gradient' &&
    !view.groups.some((g) => g.section === 'builds')
      ? texts.find((i) => i.section === 'comments') || texts[0]
      : undefined;
  // The server's preview lags behind an edit and leaves hidden sections out.
  // Until it has a section, show the member's picks.
  const itemsOf = (k: Section) => {
    const group = view.groups.find((g) => g.section === k);
    if (editing && (!group || editing.p.hiddenSections.includes(k)))
      return editing.studio.candidates.filter(
        (i) => i.section === k && chosen(editing.p, i)
      );
    return (group?.items || []).filter((i) => editing || i !== quote);
  };
  const shown = order.filter((k) => itemsOf(k).length || open === k);
  const empty = editing ? order.filter((k) => !shown.includes(k)) : [];
  return (
    <>
      {back && (
        <div className="return toolbar flex">
          <button onClick={back}>← Back to editing</button>
          <small>{notice}</small>
        </div>
      )}
      <div className="hero">
        {quote ? (
          <a
            className="gradient quote"
            href={textLink(quote)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <q>{quote.excerpt}</q>
            <small>
              {[quote.title, shortDate(quote.date)].filter(Boolean).join(' · ')}
            </small>
          </a>
        ) : (
          <div className={view.coverStyle + ' flex'}>
            {view.banner && (
              <>
                <Tile item={view.banner} />
                <span>{view.banner.title}</span>
                <AppArt item={view.banner} className="cover-art" />
              </>
            )}
            {view.coverStyle === 'horizon' && <Horizon />}
          </div>
        )}
        <div className="identity">
          <div>
            <div className="tag">{icons.star} Member highlights</div>
            <h1>{view.username}</h1>
            {!!view.notes.length && (
              <div className="intro">
                <p>{view.notes.join(' ')}</p>
                <small className="flex">
                  {icons['pen-line']}Picked by the Twinkle Editors
                </small>
              </div>
            )}
            {editing ? (
              <textarea
                aria-label="Tagline"
                placeholder="Add a tagline"
                rows={2}
                maxLength={180}
                value={editing.p.customTagline ?? view.tagline}
                onChange={(e) =>
                  editing.update({ customTagline: e.target.value })
                }
              />
            ) : (
              view.tagline && <div className="bio">{view.tagline}</div>
            )}
          </div>
        </div>
      </div>
      {view.spotlight && (
        <div className="spot">
          <div className="tag">{icons.star}Spotlight</div>
          <Entry item={view.spotlight} />
        </div>
      )}
      <div className={'columns ' + view.layoutMode}>
        {shown.map((k) => {
          const off = editing?.p.hiddenSections.includes(k);
          const entries = itemsOf(k);
          return (
            <section
              key={k}
              className={off ? 'off' : ''}
              ref={(el) => {
                if (!el || added.current !== k) return;
                added.current = undefined;
                el.scrollIntoView({ block: 'center' });
                el.querySelector('button')?.focus({ preventScroll: true });
              }}
            >
              <h2>
                {marks[k]}
                {titles[k]}
              </h2>
              {editing && (
                <Tools
                  section={k}
                  editing={editing}
                  shown={shown}
                  open={open === k}
                  setOpen={setOpen}
                />
              )}
              <div className={'body ' + (k === 'builds' ? 'apps' : k)}>
                {entries.map((i) => (
                  <Entry key={i.id} item={i} />
                ))}
              </div>
            </section>
          );
        })}
        {!order.length && <p>No highlights to show.</p>}
      </div>
      {!!empty.length && (
        <div className="add flex">
          <strong>Add a section</strong>
          {empty.map((k) => (
            <button
              key={k}
              onClick={() => {
                added.current = k;
                setOpen(k);
                if (editing?.p.hiddenSections.includes(k))
                  editing.update({
                    hiddenSections: editing.p.hiddenSections.filter(
                      (x) => x !== k
                    )
                  });
              }}
            >
              {marks[k]}
              {titles[k]}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
function Field<T extends string>({
  name,
  choices,
  value,
  change,
  empty = false
}: {
  name: string;
  choices: Record<T, string>;
  value: T;
  change: (v: T) => void;
  empty?: boolean;
}) {
  return (
    <label>
      {name}
      <select value={value} onChange={(e) => change(e.target.value as T)}>
        {(Object.keys(choices) as T[]).map((k) => (
          <option key={k} value={k} disabled={empty && k !== 'private'}>
            {choices[k]}
          </option>
        ))}
      </select>
    </label>
  );
}
type Action = 'save' | 'reset' | 'mint' | 'revoke';
export default function StudioPage({
  initial,
  api
}: {
  initial: ResponseData;
  api: HighlightsApi;
}) {
  const [studio, setStudio] = useState(initial.studio);
  const [p, setP] = useState(studio?.memberCustomizationJson);
  const [preview, setPreview] = useState(initial);
  const [verified, setVerified] = useState(p);
  const [mode, setMode] = useState<'edit' | 'outside' | 'save' | 'mint'>(
    'edit'
  );
  const [busy, setBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [link, setLink] = useState('');
  const pending = p !== verified;
  useEffect(() => {
    if (busy || !pending || !studio || !p) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const data = await api.previewHighlights(studio.id, p);
        if (current) {
          setPreview(data);
          setVerified(p);
        }
      } catch {
        if (current)
          setStatus(
            'Couldn’t preview your changes. Check your picks and tagline or reload.'
          );
      }
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [api, busy, p, pending, studio]);
  const view =
    mode === 'outside' && preview.visitorProjection
      ? preview.visitorProjection
      : preview.projection;
  const editing =
    studio && p && initial.canEdit !== false ? { studio, p, update } : undefined;
  const adminPreviewLabel =
    initial.visibility === 'friends'
      ? 'Friends only · Admin preview'
      : initial.visibility === 'link'
        ? 'Share link · Admin preview'
        : initial.visibility === 'public'
          ? 'Public · Admin preview'
          : 'Private · Admin preview';
  function update(changes: Partial<Preferences>) {
    if (!p || busy) return;
    setP({ ...p, ...changes });
    setStatus('');
  }
  const empty = !view.groups.length;
  const saved = studio?.memberCustomizationJson.visibility;
  const active =
    saved === 'link' && Number(studio?.linkExpiresAt) * 1000 > Date.now();
  const dirty = studio?.memberCustomizationJson !== p;
  function review(action: 'save' | 'mint') {
    if (!p || pending) return;
    if (p.visibility === 'private') void submit('save');
    else if (!empty) setMode(action);
  }
  async function submit(action: Action) {
    if (!studio || !p || busy) return;
    const { id, revision } = studio;
    setBusy(true);
    setStatus('Saving…');
    try {
      const change =
        action === 'reset'
          ? { revision, resetToSuggested: true }
          : action === 'revoke'
            ? { revision }
            : consentChange(revision, p, preview, mode === action);
      if (!change) throw new Error();
      const data =
        action === 'mint' || action === 'revoke'
          ? await api.manageHighlightsLink(id, change, action === 'revoke')
          : await api.saveHighlights(id, change);
      if (!data.studio) throw new Error();
      setStudio(data.studio);
      setPreview({
        projection: data.projection,
        visitorProjection: data.visitorProjection,
        previewHash: data.previewHash
      });
      setP(data.studio.memberCustomizationJson);
      setVerified(data.studio.memberCustomizationJson);
      if (data.token)
        setLink(
          window.location.origin +
            '/users/' +
            encodeURIComponent(data.projection.username) +
            '/highlights#token=' +
            data.token
        );
      else if (data.studio.memberCustomizationJson.visibility !== 'link')
        setLink('');
      setStatus('Saved');
    } catch (error) {
      const conflict =
        (error as { response?: { status?: number } }).response?.status === 409;
      setStatus(
        conflict
          ? 'Your highlights changed. Reload to review them.'
          : 'Couldn’t save. Please try again.'
      );
    } finally {
      setMode('edit');
      setBusy(false);
    }
  }
  const pins = view.groups
    .filter((g) => g.section === 'mastery' || g.section === 'builds')
    .flatMap((g) => g.items);
  const sharing = mode === 'save' || mode === 'mint';
  const audience =
    p?.visibility === 'public'
      ? 'everyone on Twinkle'
      : p?.visibility === 'friends'
        ? 'your Twinkle friends'
        : 'signed-in members with the link';
  function privacy(visibility: Visibility) {
    update({ visibility });
  }
  return (
    <div className={'member-studio ' + view.theme}>
      <fieldset className="edition" disabled={busy}>
        {!editing && initial.isAdminPreview && (
          <div className="admin-preview-bar">
            <span className="admin-preview-badge">
              {icons.eye}
              {adminPreviewLabel}
            </span>
          </div>
        )}
        {editing && mode === 'edit' && p && studio && (
          <div className={'controls ' + (settingsOpen ? '' : 'folded')}>
            <div className="toolbar flex">
              <strong>Page settings</strong>
              <button
                className="fold"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen(!settingsOpen)}
              >
                {icons['pen-line']}
                {settingsOpen ? 'Close settings' : 'Page settings'}
              </button>
              <button
                className="extra"
                onClick={() => {
                  if (
                    window.confirm(
                      'Reset to Twinkle’s picks and make your page private?'
                    )
                  )
                    void submit('reset');
                }}
              >
                Reset to Twinkle’s Picks
              </button>
              <button
                className="peek"
                disabled={pending}
                onClick={() => setMode('outside')}
              >
                {icons.eye}Outsider View
              </button>
            </div>
            <div className="fields">
              <Field
                name="Theme"
                choices={themes}
                value={p.theme}
                change={(theme) => {
                  // Lead with an app's picture, or with their words.
                  const work =
                    p.selectedBuildIds.length &&
                    !p.hiddenSections.includes('builds')
                      ? 'banner'
                      : 'gradient';
                  update({
                    theme,
                    coverStyle: (
                      {
                        clean: work,
                        midnight: work,
                        ink: 'bar',
                        pixel: 'horizon'
                      } as const
                    )[theme]
                  });
                }}
              />
              <Field
                name="Cover style"
                choices={covers}
                value={p.coverStyle}
                change={(coverStyle) => update({ coverStyle })}
              />
              <Field
                name="Layout"
                choices={layouts}
                value={p.layoutMode}
                change={(layoutMode) => update({ layoutMode })}
              />
              <Field
                name="Who can see this?"
                choices={audiences}
                value={p.visibility}
                change={privacy}
                empty={empty}
              />
            </div>
            <div className="toolbar flex">
              <label className="toggle flex extra">
                <input
                  type="checkbox"
                  checked={p.showEditorNote}
                  onChange={(e) => update({ showEditorNote: e.target.checked })}
                />
                Twinkle Editor’s Note
              </label>
              <span className="hint">
                Now visible to{' '}
                {saved === 'public'
                  ? 'everyone on Twinkle'
                  : saved === 'friends'
                    ? 'Twinkle friends'
                    : active
                      ? 'members with the link'
                      : 'only you'}
                .
              </span>
              <button
                className="save"
                disabled={pending || (empty && p.visibility !== 'private')}
                onClick={() =>
                  review(p.visibility === 'link' && !active ? 'mint' : 'save')
                }
              >
                {p.visibility === 'private'
                  ? saved === 'private'
                    ? 'Save changes'
                    : 'Make private'
                  : p.visibility === 'link' && !active
                    ? 'Create link'
                    : p.visibility === saved
                      ? 'Review & save'
                      : 'Review & share'}
              </button>
            </div>
            {p.layoutMode === 'spotlight' && (
              <div className="pin extra">
                {pins.length ? (
                  <Field
                    name="Spotlight"
                    value={String(view.spotlight?.id)}
                    choices={Object.fromEntries(
                      pins.map((i) => [
                        String(i.id),
                        i.title + ' · ' + (i.value || i.detail)
                      ])
                    )}
                    change={(key) =>
                      update({
                        spotlight: Number(key)
                          ? { type: 'build', id: Number(key) }
                          : { type: 'metric', key }
                      })
                    }
                  />
                ) : (
                  'Show a build or achievement to pin it here.'
                )}
              </div>
            )}
            {active && (
              <div className="toolbar flex links">
                <small>
                  Expires{' '}
                  {new Date(
                    Number(studio.linkExpiresAt) * 1000
                  ).toLocaleDateString()}
                  . {!link && 'Rotate to get a new copy.'}
                </small>
                <button
                  disabled={!link}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      setStatus('Link copied');
                    } catch {
                      setStatus('Allow clipboard access to copy the link.');
                    }
                  }}
                >
                  Copy link
                </button>
                <button
                  disabled={pending || empty || p.visibility !== 'link'}
                  onClick={() => review('mint')}
                >
                  Rotate link
                </button>
                <button onClick={() => void submit('revoke')}>
                  Revoke link
                </button>
              </div>
            )}
            {empty && (
              <small>Show at least one highlight to share your page.</small>
            )}
            {studio.needsReview && (
              <small>
                Some picks changed or became unavailable. Check Customize for
                current choices.
              </small>
            )}
            <small role="status">
              {status ||
                (pending
                  ? 'Updating preview…'
                  : dirty
                    ? 'Changes aren’t saved yet.'
                    : '')}
            </small>
          </div>
        )}
        {sharing && (
          <div className="controls toolbar flex confirm">
            <strong>Share everything below with {audience}?</strong>
            {mode === 'mint' && (
              <small>
                The link lasts 30 days.{' '}
                {active && 'The old link will stop working.'}
              </small>
            )}
            <button onClick={() => setMode('edit')}>Cancel</button>
            <button className="save" onClick={() => void submit(mode)}>
              {busy ? 'Saving…' : 'Confirm sharing'}
            </button>
          </div>
        )}
        <Edition
          view={view}
          editing={mode === 'edit' ? editing : undefined}
          notice={
            dirty
              ? 'Previewing unsaved changes'
              : saved === 'private' || (saved === 'link' && !active)
                ? 'Private preview — only you can see this until you share'
                : 'Outsider View — exactly what visitors see'
          }
          back={mode === 'outside' ? () => setMode('edit') : undefined}
        />
      </fieldset>
    </div>
  );
}
