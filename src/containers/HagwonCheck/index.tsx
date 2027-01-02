import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext } from '~/contexts';
import { branchName, freeDay } from '~/containers/ParentDashboard/hagwonCopy';
import { detectSavedParentLang, saveParentLang } from '~/containers/ParentDashboard/parentLang';

// /hagwon-check#token=... : the button in a branch's check email. The branch's
// own waiting students, yes or no, and nothing else; no sign-in
// (twinkle-api controllers/user/services/branchCheckLink.ts). Opening it changes
// nothing: only a button does.

interface Student {
  userId: number;
  username: string;
  name: string | null;
  birthYear: number | null;
  freeUntil: number | null;
  parentAsked?: boolean;
}
interface List {
  branch: { branchKey: string; name: string };
  students: Student[];
}
// /hagwon-check#sample (and /hagwon-ask#sample): made-up names and buttons that
// reach nobody, so Mikey can see what staff and parents see (2027-01-02).
export const isSample = () => window.location.hash === '#sample';
const SAMPLE: List = {
  branch: { branchKey: 'sample', name: 'Sample' },
  students: [
    { userId: 1, username: 'sunny_reader', name: '김하늘', birthYear: 2016, freeUntil: Math.floor(Date.now() / 1000) + 5 * 86_400, parentAsked: true },
    { userId: 2, username: 'robot_maker', name: '이도윤', birthYear: 2015, freeUntil: Math.floor(Date.now() / 1000) + 8 * 86_400 },
    { userId: 3, username: 'bluewhale7', name: null, birthYear: null, freeUntil: null }
  ]
};
export function SampleNote({ lang }: { lang: 'ko' | 'en' }) {
  return (
    <p role="note" style={{ maxWidth: 540, margin: '0 auto 12px', fontSize: 14 }}>
      {lang === 'ko' ? '예시 화면입니다. 이름은 지어낸 것이고, 버튼을 눌러도 아무에게도 전달되지 않습니다.' : 'This is a sample. The names are made up, and the buttons reach no one.'}
    </p>
  );
}
const FULL_PAGE = '/management/hagwon-students';
const SEEN_AFTER = 3000;

export default function HagwonCheck() {
  const loadHagwonCheck = useAppContext((v) => v.requestHelpers.loadHagwonCheck);
  const answerHagwonCheck = useAppContext((v) => v.requestHelpers.answerHagwonCheck);
  const keepHagwonCheckStep = useAppContext((v) => v.requestHelpers.keepHagwonCheckStep);
  const [sample] = useState(isSample);
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') || '');
  const [visit] = useState(makeVisit);
  const [lang, setLang] = useState(detectSavedParentLang);
  const [list, setList] = useState<List | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'ended' | 'failed'>('loading');
  const [tries, setTries] = useState(0);
  const [ids, setIds] = useState<number[]>([]);
  const [confirmNo, setConfirmNo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [answered, setAnswered] = useState(0);
  const kept = useRef(new Set<string>());
  const headingRef = useRef<HTMLHeadingElement>(null);
  const t = (ko: string, en: string) => (lang === 'ko' ? ko : en);

  useEffect(() => {
    let active = true;
    (sample ? Promise.resolve(SAMPLE) : loadHagwonCheck(token))
      .then((data: List) => {
        if (!active) return;
        setList(data);
        setState('ready');
      })
      .catch((error: any) => {
        if (active) setState(error?.response?.status === 410 ? 'ended' : 'failed');
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tries]);

  useEffect(() => {
    if (state !== 'ready') return;
    let timer = 0;
    const look = () => {
      window.clearTimeout(timer);
      if (document.visibilityState === 'visible') timer = window.setTimeout(() => keep('opened'), SEEN_AFTER);
    };
    const touched = () => keep('opened');
    look();
    document.addEventListener('visibilitychange', look);
    window.addEventListener('pointerdown', touched, { once: true });
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('pointerdown', touched);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const students = list?.students || [];
  const branch = list ? t(branchName(list.branch.name, 'ko'), list.branch.name) : '';
  const fullPage = (
    <a href={FULL_PAGE} onClick={() => keep('sign_in')}>
      {t('로그인해서 확인하기', 'Sign in to check')}
    </a>
  );

  return (
    <ErrorBoundary componentPath="HagwonCheck">
      <main className={pageClass} lang={lang}>
        <header>
          <b>트윈클닷컴</b>
          <div>
            {(['ko', 'en'] as const).map((l) => (
              <Button
                key={l}
                shape="pill"
                aria-pressed={lang === l}
                variant={lang === l ? 'solid' : 'outline'}
                style={{ minHeight: 44 }}
                onClick={() => {
                  saveParentLang(l);
                  setLang(l);
                }}
              >
                {l === 'ko' ? '한국어' : 'English'}
              </Button>
            ))}
          </div>
        </header>
        {sample ? <SampleNote lang={lang} /> : null}
        <section>{renderContent()}</section>
      </main>
    </ErrorBoundary>
  );

  function renderContent() {
    if (state === 'loading') return <p role="status">{t('불러오는 중입니다.', 'Loading…')}</p>;
    if (state === 'ended')
      return (
        <>
          <h1>{t('이 링크는 더 이상 열리지 않습니다', 'This link no longer works')}</h1>
          <p>
            {t(
              '링크는 7일 동안만 열립니다. 아직 확인할 학생이 있으면 새 이메일을 보내 드리고, 지금 로그인해서 확인하실 수도 있습니다.',
              'Links work for seven days. If students are still waiting we’ll email you a new one, or you can sign in now.'
            )}
          </p>
          <p>{fullPage}</p>
        </>
      );
    if (state === 'failed')
      return (
        <>
          <h1>{t('불러오지 못했습니다', 'We couldn’t load the list')}</h1>
          <Button
            variant="solid"
            color="logoBlue"
            stretch
            style={{ minHeight: 52 }}
            onClick={() => {
              setState('loading');
              setTries(tries + 1);
            }}
          >
            {t('다시 시도', 'Try again')}
          </Button>
        </>
      );
    if (!students.length)
      return (
        <>
          <div className="check" aria-hidden>
            ✓
          </div>
          <h1 ref={headingRef} tabIndex={-1}>
            {answered ? t('감사합니다. 모두 확인되었습니다', 'Thank you. That’s everyone') : t('지금 확인할 학생이 없습니다', 'No one to check right now')}
          </h1>
          <p>{t('이 창은 닫으셔도 됩니다.', 'You can close this page.')}</p>
        </>
      );
    const all = ids.length === students.length;
    const until = Math.min(...students.map((s) => s.freeUntil || Infinity));
    return (
      <>
        <strong>{branch}</strong>
        <h1 ref={headingRef} tabIndex={-1}>
          {t('이 학생들이 다니고 있습니까?', 'Do these students attend?')}
        </h1>
        <p>
          {t('아시는 학생을 고르고 아래 버튼을 눌러 주십시오.', 'Pick the students you know, then press a button below.')}
          {Number.isFinite(until)
            ? ' ' +
              t(
                `확인해 주시지 않으면 ${freeDay(until, 'ko')}부터 무료 이용이 종료됩니다.`,
                `Without an answer, their free access starts ending on ${freeDay(until, 'en')}.`
              )
            : ''}
        </p>
        <fieldset disabled={busy}>
          {students.length > 1 ? (
            <label className="all">
              <input type="checkbox" checked={all} onChange={() => pick(all ? [] : students.map((s) => s.userId))} />
              {t(`전체 선택 (${students.length}명)`, `Select all ${students.length}`)}
            </label>
          ) : null}
          {students.map((s) => (
            <label key={s.userId}>
              <input
                type="checkbox"
                checked={ids.includes(s.userId)}
                onChange={() => pick(ids.includes(s.userId) ? ids.filter((id) => id !== s.userId) : [...ids, s.userId])}
              />
              <span>
                <b>{s.name || s.username}</b>
                <small>{[s.name ? s.username : '', s.birthYear ? t(`${s.birthYear}년생`, `born ${s.birthYear}`) : ''].filter(Boolean).join(' · ')}</small>
                {s.parentAsked ? <small className="asked">{t('보호자님이 확인을 요청하셨습니다', 'Their parent asked you to confirm')}</small> : null}
              </span>
            </label>
          ))}
          <div className="answers">
            <Button variant="solid" color="logoBlue" stretch loading={busy && !confirmNo} disabled={!ids.length} style={{ minHeight: 52 }} onClick={() => answer(true)}>
              {ids.length ? t(`${ids.length}명, 저희 학생입니다`, `Yes, ${ids.length === 1 ? 'this is our student' : `these ${ids.length} are ours`}`) : t('저희 학생입니다', 'Our student')}
            </Button>
            <Button
              variant="soft"
              color={confirmNo ? 'rose' : 'darkerGray'}
              stretch
              loading={busy && confirmNo}
              disabled={!ids.length}
              style={{ minHeight: 52 }}
              onClick={() => (confirmNo ? answer(false) : setConfirmNo(true))}
            >
              {confirmNo
                ? t(`네, ${ids.length}명은 저희 학생이 아닙니다`, `Yes, ${ids.length} not ours`)
                : t('저희 학생이 아닙니다', 'Not our student')}
            </Button>
          </div>
        </fieldset>
        <p role="status" className="notice">
          {notice}
        </p>
        <footer>
          <a href={`${FULL_PAGE}?notme=${encodeURIComponent(list?.branch.branchKey || '')}`} onClick={() => keep('not_me')}>
            {t('제 담당이 아닙니다 (로그인 필요)', 'I don’t do this (sign-in needed)')}
          </a>
          <small>
            {t(
              '이 페이지를 연 시간과 답변은 운영자가 볼 수 있습니다.',
              'The Twinkle owner can see when this page was opened and your answers.'
            )}
          </small>
        </footer>
      </>
    );
  }

  function pick(next: number[]) {
    keep('picked');
    setConfirmNo(false);
    setNotice('');
    setIds(next);
  }

  function keep(step: string) {
    if (sample || kept.current.has(step)) return;
    kept.current.add(step);
    // never in the way of their answer
    keepHagwonCheckStep({ token, step, visit, phone: window.matchMedia('(pointer: coarse)').matches }).catch(() => {});
  }

  async function answer(yes: boolean) {
    setBusy(true);
    setNotice('');
    try {
      const result = sample
        ? { branch: SAMPLE.branch, students: students.filter((s) => !ids.includes(s.userId)), answered: ids, changed: [], failed: [], branchOnly: [] }
        : await answerHagwonCheck({ token, userIds: ids, yes });
      setList({ branch: result.branch, students: result.students });
      setAnswered(answered + result.answered.length);
      const missed = result.changed.length + result.failed.length + result.branchOnly.length;
      setNotice(
        [
          result.answered.length ? t(`${result.answered.length}명 저장되었습니다.`, `${result.answered.length} saved.`) : '',
          missed ? t(`${missed}명은 그사이 바뀌었거나 저장되지 않았습니다. 목록을 다시 확인해 주십시오.`, `${missed} changed meanwhile or didn’t save. Please check the list again.`) : ''
        ]
          .filter(Boolean)
          .join(' ')
      );
      setIds([]);
      setConfirmNo(false);
      requestAnimationFrame(() => headingRef.current?.focus());
    } catch (error: any) {
      if (error?.response?.status === 410) setState('ended');
      else setNotice(t('저장하지 못했습니다. 다시 눌러 주십시오.', 'That didn’t save. Please press it again.'));
    } finally {
      setBusy(false);
    }
  }
}

function makeVisit() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export const pageClass = css`
  width: 100%;
  min-height: 100vh;
  box-sizing: border-box;
  padding: 16px 16px 120px;
  background: var(--tw-well);
  color: var(--tw-ink);
  font-size: 17px;
  line-height: 1.55;
  word-break: keep-all;
  overflow-wrap: anywhere;
  header,
  section {
    max-width: 540px;
    margin: 0 auto;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16px;
    div {
      display: flex;
      gap: 6px;
    }
  }
  section {
    background: var(--tw-surface);
    border: 1px solid var(--tw-line);
    border-radius: 22px;
    padding: clamp(18px, 5vw, 28px);
  }
  h1 {
    font-size: clamp(22px, 5.6vw, 28px);
    line-height: 1.3;
    margin: 4px 0 12px;
    outline: none;
  }
  p {
    margin: 0 0 16px;
  }
  strong,
  small {
    font-size: 14px;
    color: var(--tw-muted);
  }
  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-inline-size: 0;
  }
  label {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 56px;
    padding: 8px 0;
    border-bottom: 1px solid var(--tw-line);
    cursor: pointer;
    small {
      display: block;
    }
  }
  small.asked {
    color: #b45309;
    font-weight: 600;
  }
  label.all {
    min-height: 48px;
    color: var(--tw-muted);
  }
  input[type='checkbox'] {
    flex: none;
    width: 22px;
    height: 22px;
  }
  .answers {
    display: grid;
    gap: 10px;
    margin-top: 20px;
  }
  .notice {
    min-height: 1.55em;
    margin: 12px 0 0;
  }
  .check {
    width: 62px;
    height: 62px;
    margin-bottom: 14px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: #dcfce7;
    color: #15803d;
    font-size: 32px;
    font-weight: bold;
  }
  footer {
    display: grid;
    gap: 8px;
    border-top: 1px solid var(--tw-line);
    margin-top: 12px;
    padding-top: 12px;
    a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      font-size: 15px;
    }
  }
`;
