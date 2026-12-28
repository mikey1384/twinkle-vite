import React, { useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import type {
  ShownAppItem,
  ShownAppList,
  ShownAppPerson
} from '~/containers/Build/PreviewPanel/helpers/shownAppItems';
import { REPORT_WORDS, type ReportLang } from './reportWords';
import { safetyTextClass } from './styles';

const PAGE = 30;

// "What do you want to report?" in a running app: Twinkle's own list of what the
// player was shown, and the whole app. Picking one opens ReportMessageModal.
export default function AppReportPicker({
  appTitle,
  shown,
  lang = 'en',
  onPickItem,
  onPickPerson,
  onPickApp,
  onSignIn,
  onHide
}: {
  appTitle: string;
  // null when signed out: only a whole app can be reported then
  shown: ShownAppList | null;
  lang?: ReportLang;
  onPickItem: (item: ShownAppItem) => void;
  onPickPerson: (person: ShownAppPerson) => void;
  // left out in the player's own app
  onPickApp?: () => void;
  onSignIn: () => void;
  onHide: () => void;
}) {
  const t = REPORT_WORDS[lang];
  const [tab, setTab] = useState<'posts' | 'people'>('posts');
  const [limit, setLimit] = useState(PAGE);
  const items = shown?.items || [];
  const people = shown?.people || [];
  const total = tab === 'posts' ? items.length : people.length;
  return (
    <Modal
      modalKey="AppReportPicker"
      isOpen
      onClose={onHide}
      hasHeader
      title={t.pickTitle}
      size="sm"
      footer={
        onPickApp ? (
          <Button variant="outline" color="neutral" icon="flag" stretch onClick={onPickApp}>
            {t.wholeApp}
          </Button>
        ) : undefined
      }
    >
      <div className={`${safetyTextClass} ${pickerClass}`}>
        {!shown ? (
          <>
            <p>{t.signInFirst}</p>
            <Button color="blue" onClick={onSignIn}>
              {t.signIn}
            </Button>
          </>
        ) : people.length + items.length === 0 ? (
          <p>{t.empty(Boolean(onPickApp))}</p>
        ) : (
          <>
            <p>{t.pickNote(appTitle || t.thisApp)}</p>
            <div className="tabs">
              {(['posts', 'people'] as const).map((name) => (
                <Button
                  key={name}
                  variant={tab === name ? 'soft' : 'outline'}
                  color={tab === name ? 'blue' : 'neutral'}
                  aria-pressed={tab === name}
                  stretch
                  onClick={() => {
                    setTab(name);
                    setLimit(PAGE);
                  }}
                >
                  {t[name]}
                </Button>
              ))}
            </div>
            {tab === 'posts' && !items.length && <p>{t.noPosts}</p>}
            {tab === 'people' && !people.length && <p>{t.noPeople}</p>}
            <ul>
              {tab === 'posts'
                ? items.slice(0, limit).map((item) => (
                    <li key={item.key}>
                      <button type="button" onClick={() => onPickItem(item)}>
                        {item.image && <Picture src={item.image} />}
                        <span className="words">
                          <b>{item.username || t.someone}</b>
                          <span className="text">{item.text}</span>
                        </span>
                        <span className="when">{timeAgo(item.at, lang)}</span>
                      </button>
                    </li>
                  ))
                : people.slice(0, limit).map((person) => (
                    <li key={person.userId}>
                      <button type="button" onClick={() => onPickPerson(person)}>
                        <span className="words">
                          <b>{person.username}</b>
                          <span className="text">
                            {person.counts.map(([noun, n]) => t.count(noun, n)).join(', ') || t.inThisApp}
                          </span>
                        </span>
                        <Icon icon="chevron-right" />
                      </button>
                    </li>
                  ))}
            </ul>
            {total > limit && (
              <Button variant="ghost" stretch onClick={() => setLimit(limit + PAGE)}>
                {t.showMore}
              </Button>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function Picture({ src }: { src: string }) {
  const [broken, setBroken] = useState(false);
  return broken ? null : <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} />;
}

function timeAgo(at: number, lang: ReportLang) {
  if (!at) return '';
  const minutes = Math.max(0, Math.floor((Date.now() / 1000 - at) / 60));
  if (!minutes) return lang === 'ko' ? '방금' : 'just now';
  const [value, unit] =
    minutes < 60
      ? [minutes, 'minute' as const]
      : minutes < 1440
        ? [Math.floor(minutes / 60), 'hour' as const]
        : [Math.floor(minutes / 1440), 'day' as const];
  return new Intl.RelativeTimeFormat(lang, { style: 'short' }).format(-value, unit);
}

const pickerClass = css`
  p {
    margin: 0 0 1.2rem;
  }
  .tabs {
    display: flex;
    gap: 0.8rem;
    margin-bottom: 1.2rem;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li button {
    display: flex;
    align-items: center;
    gap: 1.2rem;
    width: 100%;
    min-height: 5.6rem;
    padding: 1rem 0.4rem;
    border: 0;
    border-bottom: 1px solid var(--ui-border, #cbd5e1);
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
    touch-action: manipulation;
    &:hover {
      background: #f5f7fa;
    }
    &:focus-visible {
      outline: 2px solid #334155;
      outline-offset: -2px;
    }
  }
  img {
    flex: none;
    width: 6.4rem;
    height: 4.8rem;
    border-radius: 6px;
    object-fit: cover;
  }
  .words {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    b {
      display: block;
    }
  }
  .text {
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
    white-space: pre-line;
  }
  .when {
    flex: none;
    font-size: 1.3rem;
    color: #475569;
  }
`;
