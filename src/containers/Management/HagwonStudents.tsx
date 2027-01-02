import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext, useKeyContext } from '~/contexts';
import { ADMIN_USER_ID } from '~/constants/defaultValues';
import { branchName, freeDay } from '../ParentDashboard/hagwonCopy';
import { detectSavedParentLang, saveParentLang } from '../ParentDashboard/parentLang';
import StaffActivity from './StaffActivity';
import BranchSheet, { explain, type Translate } from './BranchSheet';
import type { Config } from './branchPicker';
interface Student {
  userId: number;
  username: string;
  claimedAt: number;
  // in already, on Mikey's word; the branch can still say no
  enrolledAt?: number | null;
  // that ends then unless the branch says yes
  freeUntil?: number | null;
  // Mikey's own page: his yes isn't enough for them
  branchOnly?: boolean;
  // the name on the hagwon's own list; null until the family gives it
  studentName: string | null;
  firstName: string | null;
  birthYear: number | null;
  parents: string[];
  movingFrom: string | null;
  sameAs: { username: string; by: 'device' | 'email' }[];
}
interface Branch {
  sheet?: Sheet;
  branchKey: string;
  name: string;
  students: Student[];
  checkers?: { userId: number; username: string }[];
}
type Place = Pick<Branch, 'branchKey' | 'name'>;
interface Page {
  google?: Config;
  canMessage?: boolean;
  branches: Branch[];
  undoable: Place[];
}
interface Question {
  userId: number;
  username: string;
  studentName?: string;
  kind: 'missing' | 'match' | 'waiting';
  reason?: string;
  hint?: { firstName?: string | null; birthYear?: number | null };
}
interface Sheet {
  connected: boolean;
  problem?: string;
  detailKind?: string;
  questions: Question[];
  lastReadAt?: number;
  recent?: { id: number; userId: number; username: string }[];
}
const problem = (s?: Sheet) => (s?.problem && !['unavailable', 'unverified'].includes(s.problem) ? s.problem : '');
const calm = (b: Branch) =>
  b.sheet ? b.sheet.connected && !problem(b.sheet) && !b.sheet.questions?.length : !b.students.length;

export default function HagwonStudents() {
  const api = useAppContext((v) => v.requestHelpers);
  const userId = useKeyContext((v) => v.myState.userId);
  const [lang, setLang] = useState(detectSavedParentLang),
    [page, setPage] = useState<Page>(),
    [error, setError] = useState(false),
    [tries, retry] = useState(0);
  const t: Translate = (ko, en) => (lang === 'ko' ? ko : en);
  useEffect(() => {
    let active = true;
    api
      .loadHagwonStudents()
      .then((p: Page) => {
        if (active) setPage(p);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [tries]);
  return (
    <ErrorBoundary componentPath="Management/HagwonStudents">
      <div className={style} lang={lang}>
        <nav>
          {(['ko', 'en'] as const).map((l) => (
            <Button
              key={l}
              shape="pill"
              aria-pressed={lang === l}
              variant={lang === l ? 'solid' : 'outline'}
              onClick={() => {
                saveParentLang(l);
                setLang(l);
              }}
            >
              {l === 'ko' ? '한국어' : 'English'}
            </Button>
          ))}
        </nav>
        {error ? (
          <p role="alert">
            {t('불러올 수 없습니다.', 'We couldn’t load the list.')}{' '}
            <Button
              onClick={() => {
                setError(false);
                retry(tries + 1);
              }}
            >
              {t('다시 시도', 'Try again')}
            </Button>
          </p>
        ) : !page ? (
          <p role="status">{t('불러오는 중입니다.', 'Loading…')}</p>
        ) : (
          <>
            {!page.branches.length && !page.undoable.length && (
              <p>{t('학생 확인 담당자를 위한 페이지입니다.', 'This page is for branch checkers.')}</p>
            )}
            {[...page.branches]
              .sort((a, b) => Number(calm(a)) - Number(calm(b)) || a.name.localeCompare(b.name))
              .map((b) => (
                <Card key={b.branchKey} {...{ b, t, page, setPage }} />
              ))}
            {userId === ADMIN_USER_ID ? (
              <StaffActivity />
            ) : page.branches.length ? (
              <p className="small">
                {t('이 페이지를 연 시간과 답변은 운영자가 볼 수 있습니다.', 'The Twinkle owner can see when this page was opened and your answers.')}
              </p>
            ) : null}
            {page.undoable.map((b) => (
              <article key={b.branchKey}>
                {t(branchName(b.name, 'ko'), b.name)}{' '}
                <Button
                  onClick={async () => {
                    try {
                      setPage(await api.undoLeaveHagwonBranch(b.branchKey));
                    } catch {
                      setError(true);
                    }
                  }}
                >
                  {t('되돌리기', 'Undo')}
                </Button>
                {page.canMessage && <Message t={t} />}
              </article>
            ))}
          </>
        )}
      </div>
    </ErrorBoundary>
  );
}
function Card({ b, t, page, setPage }: { b: Branch; t: Translate; page: Page; setPage: (p: Page) => void }) {
  const api = useAppContext((v) => v.requestHelpers);
  const { branchKey, sheet: s, students, checkers } = b;
  const name = t(branchName(b.name, 'ko').replace(/점$/, ''), b.name);
  const notme = new URLSearchParams(location.search).get('notme') === branchKey;
  const [expanded, expand] = useState(notme),
    [manual, setManual] = useState(false),
    [manage, setManage] = useState(false);
  const [leaving, leave] = useState(notme && !!checkers),
    [who, setWho] = useState(''),
    [other, setOther] = useState('');
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [good, setGood] = useState(''),
    [confirm, setConfirm] = useState('');
  const [ids, select] = useState<number[]>([]),
    [lines, setLines] = useState<{ mark: string; label: string }[]>(),
    [mark, setMark] = useState('');
  const [undone, setUndo] = useState<number>(),
    root = useRef<HTMLElement>(null);
  const [position, setPosition] = useState(0);
  const q = s?.questions?.[position] || s?.questions?.[0],
    key = q?.kind + ':' + q?.userId;
  useEffect(() => {
    setLines(undefined);
    setMark('');
    setConfirm('');
  }, [key]);
  async function perform(work: () => Promise<any>, focus = true, op = '') {
    if (busy) return;
    setBusy(true);
    setNotice('');
    setGood('');
    try {
      const r = await work();
      if (r.branches) setPage(r);
      if (r.problem && !(op === 'read' && ['unavailable', 'unverified'].includes(r.problem))) setNotice(r.problem);
      else if (r.branchOnly?.length) setNotice('branchOnly');
      else if (r.failed?.length || r.changed?.length || r.skipped) setNotice('changed');
      else {
        setConfirm('');
        select([]);
        expand(true);
        if (focus) requestAnimationFrame(() => root.current?.querySelector('h2')?.focus());
      }
      return r;
    } catch {
      setNotice('failed');
    } finally {
      setBusy(false);
    }
  }
  async function run(op: string, extra = {}) {
    const r = await perform(() => api.manageHagwonSheet({ branchKey, op, ...extra }), !['people', 'preview'].includes(op), op);
    if (r && !r.problem) {
      if (op === 'unsure' && !checkers && s?.questions.length) setPosition((position + 1) % s.questions.length);
      else if (op !== 'people') setPosition(0);
      if (op === 'left') setUndo(q?.userId);
      if (op === 'undo') setUndo(undefined);
      if (op === 'disconnect' || op === 'connect') {
        setManage(false);
        setManual(false);
      }
      if (op === 'people') setLines(r.lines);
      if (op === 'unsure' && checkers) setGood(t('괜찮습니다. 마이키가 확인하겠습니다.', 'That’s fine. Mikey will look into it.'));
      if (op === 'connect')
        setGood(
          r.admitted
            ? t('연결되었습니다. 학생 ' + r.admitted + '명을 바로 확인했습니다.', 'Connected. ' + r.admitted + (r.admitted === 1 ? ' student is' : ' students are') + ' confirmed already.')
            : t('연결되었습니다. 이제 저희가 확인하겠습니다.', 'Connected. We’ll take it from here.')
        );
    }
    return r;
  }
  function answer(userIds: number[], yes: boolean) {
    const id = userIds.join(',');
    if (!yes && confirm !== id) {
      setConfirm(id);
      return;
    }
    void perform(() => api.answerHagwonStudents({ branchKey, userIds, yes }));
  }
  const undo = (a: { id: number; userId: number }) => (
    <Button className="quiet" variant="ghost" onClick={() => run('undo', { id: a.id, userId: a.userId })}>
      {t('되돌리기', 'Undo')}
    </Button>
  );
  const last = s?.recent?.find((a) => a.userId === undone);
  const disconnect = (
    <Button
      className="alt"
      variant="soft"
      stretch
      onClick={() => (confirm === 'disconnect' ? run('disconnect') : setConfirm('disconnect'))}
    >
      {confirm === 'disconnect' ? t('네, 연결을 해제합니다', 'Yes, disconnect') : t('연결 해제', 'Disconnect')}
    </Button>
  );
  function content() {
    if (leaving)
      return (
        <>
          <h2 tabIndex={-1}>{t('어느 분이 학생을 확인하십니까?', 'Who checks students here?')}</h2>
          {checkers?.map((c) => (
            <Button
              key={c.userId}
              stretch
              className="alt"
              variant="soft"
              aria-pressed={who === String(c.userId)}
              onClick={() => setWho(String(c.userId))}
            >
              {c.username}
            </Button>
          ))}
          <input
            aria-label={t('다른 담당자 이름', 'Another checker’s name')}
            placeholder={t('다른 담당자 이름', 'Another checker’s name')}
            maxLength={60}
            value={other}
            onChange={(e) => {
              setWho('other');
              setOther(e.target.value);
            }}
          />
          <Button className="alt" variant="soft" stretch aria-pressed={who === 'unknown'} onClick={() => setWho('unknown')}>
            {t('잘 모르겠습니다', 'I don’t know')}
          </Button>
          <p>
            {t(
              '이제 여쭙지 않겠습니다. 7일 안에는 되돌리실 수 있습니다.',
              'We won’t ask you anymore. You can undo this for seven days.'
            )}
          </p>
          <Button
            stretch
            disabled={!who || (who === 'other' && !other.trim())}
            onClick={() =>
              perform(() =>
                api.leaveHagwonBranch({
                  branchKey,
                  who: who === 'unknown' ? null : who === 'other' ? { name: other.trim() } : { userId: Number(who) }
                })
              )
            }
          >
            {t('완료', 'Done')}
          </Button>
          <Button className="quiet" variant="ghost" onClick={() => leave(false)}>
            {t('취소', 'Cancel')}
          </Button>
        </>
      );
    const code = problem(s);
    if (code)
      return (
        <>
          <h2 tabIndex={-1}>{explain(code, t, page.google?.address)}</h2>
          <p>{t('학생에게는 아무 변화가 없습니다.', 'Nothing changed for any student.')}</p>
          {['columns', 'notFound', 'convert'].includes(code) ? (
            <Button stretch onClick={() => run('disconnect')}>
              {t('명단 다시 고르기', 'Pick the list again')}
            </Button>
          ) : (
            <Button stretch onClick={() => run('read', { shorter: code === 'drop' })}>
              {code === 'drop' ? t('네, 이대로 확인합니다', 'Yes, use this list') : t('다시 읽기', 'Read again')}
            </Button>
          )}
        </>
      );
    if (q && s) {
      const { userId, username, studentName, hint, reason, kind } = q,
        n = studentName || username;
      const waiting = kind === 'waiting',
        match = kind === 'match';
      return (
        <>
          <p className="small">
            {s.questions.length > 1
              ? s.questions.indexOf(q) + 1 + ' / ' + s.questions.length
              : t('한 가지만 여쭙겠습니다', 'Just one question')}
          </p>
          <h2 tabIndex={-1}>
            {match
              ? t(n + ' 학생은 명단의 누구입니까?', 'Who is ' + n + ' on the list?')
              : waiting
                ? t(n + ' 학생, ' + name + '에 다니고 있습니까?', 'Does ' + n + ' attend ' + b.name + '?')
                : t(n + ' 학생, 아직 다니고 있습니까?', 'Is ' + n + ' still a student?')}
          </h2>
          <small>
            {studentName
              ? username
              : waiting && students.some((o) => o.userId === userId)
                ? describe(
                    students.find((o) => o.userId === userId)!,
                    t
                  )
                : parentHint(hint, t)}
          </small>
          {!match && (
            <p>
              {!waiting
                ? t('요즘 명단에 이름이 보이지 않아서 여쭙니다.', 'We haven’t seen this name on your list lately.')
                : reason === 'twins'
                  ? t('비슷해 보이는 학생이 있어서 여쭙니다.', 'Two students look alike, so we’re asking.')
                  : reason === 'different'
                    ? s.detailKind === 'phone'
                      ? t('이름은 있는데 전화번호가 달라서 여쭙니다.', 'The name is on your list, but the phone number is different.')
                      : t('이름은 있는데 출생연도가 달라서 여쭙니다.', 'The name is on your list, but the birth year is different.')
                    : t('명단에서 이름을 찾지 못해서 여쭙니다.', 'We couldn’t find this name on your list.')}
            </p>
          )}
          {match ? (
            lines ? (
              <>
                <select aria-label={username} value={mark} onChange={(e) => setMark(e.target.value)}>
                  <option value="">
                    {lines.length ? t('학생 선택', 'Choose a student') : t('선택할 학생이 없습니다', 'No lines available')}
                  </option>
                  {lines.map((l) => (
                    <option key={l.mark} value={l.mark}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <Button stretch disabled={!mark} onClick={() => run('link', { links: [{ userId, mark }] })}>
                  {t('네, 맞습니다', 'Yes, that’s it')}
                </Button>
              </>
            ) : (
              <Button stretch onClick={() => run('people')}>
                {t('명단에서 고르기', 'Choose from the list')}
              </Button>
            )
          ) : (
            <Button stretch onClick={() => (waiting ? answer([userId], true) : run('stay', { userId }))}>
              {t('네, 다니고 있습니다', 'Yes, still here')}
            </Button>
          )}
          <Button
            stretch
            className="alt"
            variant="soft"
            onClick={() => (waiting ? answer([userId], false) : run('left', { userId }))}
          >
            {waiting
              ? confirm === String(userId)
                ? t('네, 저희 학생이 아닙니다', 'Confirm not ours')
                : t('저희 학생이 아닙니다', 'Not ours')
              : t('이제 다니지 않습니다', 'Not anymore')}
          </Button>
          <Button stretch className="alt" variant="soft" onClick={() => run('unsure', { userId, kind })}>
            {t('잘 모르겠습니다', 'I’m not sure')}
          </Button>
          <p className="small">
            {waiting && students.find((o) => o.userId === userId)?.freeUntil
              ? t(
                  '확인해 주시지 않으면 ' + freeDay(students.find((o) => o.userId === userId)!.freeUntil!, 'ko') + '에 학생의 무료 이용이 종료됩니다.',
                  'The student’s free access ends ' + freeDay(students.find((o) => o.userId === userId)!.freeUntil!, 'en') + ' unless you confirm.'
                )
              : t(
                  '천천히 답하셔도 됩니다. 답하실 때까지 학생에게는 아무 변화가 없습니다.',
                  'Take your time. Nothing changes for the student until you answer.'
                )}
          </p>
        </>
      );
    }
    if (s && !s.connected && (!manual || !students.length))
      return <BranchSheet {...{ t, run }} google={page.google!} count={students.length} manual={() => setManual(true)} />;
    if (!s?.connected && students.length)
      return (
        <>
          <h2 tabIndex={-1}>{t('이 학생들을 아십니까?', 'Do you know these students?')}</h2>
          <p>{t('아시는 학생을 고르고 확인을 눌러 주십시오.', 'Pick the ones you know, then press Confirm.')}</p>
          <label>
            <input
              type="checkbox"
              checked={ids.length === students.length}
              onChange={(e) => {
                select(e.target.checked ? students.map((o) => o.userId) : []);
                setConfirm('');
              }}
            />
            {t('전체 선택', 'Select all')}
          </label>
          {students.map((o) => (
            <label key={o.userId}>
              <input
                type="checkbox"
                checked={ids.includes(o.userId)}
                onChange={(e) => {
                  setConfirm('');
                  select(e.target.checked ? [...ids, o.userId] : ids.filter((i) => i !== o.userId));
                }}
              />
              <span>
                {o.studentName || o.username}
                <small>{describe(o, t)}</small>
                {o.enrolledAt && (
                  <small>
                    {o.freeUntil
                      ? t(
                          '마이키가 우선 승인했습니다. 확인해 주시지 않으면 ' + freeDay(o.freeUntil, 'ko') + '에 무료 이용이 종료됩니다.',
                          'Mikey said yes for now. Free access ends ' + freeDay(o.freeUntil, 'en') + ' unless you confirm.'
                        )
                      : t('마이키가 우선 승인했습니다.', 'Mikey said yes for now')}
                  </small>
                )}
                {o.branchOnly && (
                  <small>{t('트윈클 질문의 정답 기록이 없어 지점 확인이 필요합니다.', 'No right answer to the Twinkle question on record, so only the branch can say yes.')}</small>
                )}
              </span>
            </label>
          ))}
          <Button stretch disabled={!ids.length || ids.length > 100} onClick={() => answer(ids, true)}>
            {ids.length
              ? t(ids.length + '명 확인', 'Confirm ' + ids.length + (ids.length === 1 ? ' student' : ' students'))
              : t('확인', 'Confirm')}
          </Button>
          <Button
            stretch
            className="alt"
            variant="soft"
            disabled={!ids.length || ids.length > 100}
            onClick={() => answer(ids, false)}
          >
            {confirm ? t('네, 저희 학생이 아닙니다', 'Confirm not ours') : t('저희 학생이 아닙니다', 'Not ours')}
          </Button>
          {ids.length > 100 && t('한 번에 100명까지 선택해 주십시오.', 'Select up to 100 at once.')}
          {s && (
            <Button className="quiet" variant="ghost" onClick={() => setManual(false)}>
              {t('돌아가기', 'Back')}
            </Button>
          )}
        </>
      );
    return (
      <>
        <div className="check">✓</div>
        <h2 tabIndex={-1}>{t('지금 하실 일이 없습니다', 'Nothing for you to do')}</h2>
        {s?.connected && (
          <>
            <p>
              {s.problem
                ? t('명단을 잠시 후 자동으로 다시 확인합니다.', 'We’ll try reading the list again shortly.')
                : readWhen(s.lastReadAt, t) +
                  t(' 새로 온 학생도 저희가 알아서 확인합니다.', ' New students are checked for you too.')}
            </p>
            <p className="small">
              {t('애매한 일이 생기면 그때만 여쭙겠습니다.', 'We’ll ask only if something is unclear.')}
            </p>
            <Button className="quiet" variant="ghost" aria-expanded={manage} onClick={() => setManage(!manage)}>
              {t('명단 관리', 'Manage the list')}
            </Button>
            {manage && (
              <>
                <Button stretch onClick={() => run('read')}>
                  {t('다시 읽기', 'Read again')}
                </Button>
                {disconnect}
              </>
            )}
          </>
        )}
      </>
    );
  }
  if (page.branches.length > 1 && calm(b) && !expanded)
    return (
      <Button className="quiet calm" variant="ghost" stretch onClick={() => expand(true)}>
        ✓ {name}
      </Button>
    );
  return (
    <article ref={root}>
      <strong>{name}</strong>
      {page.branches.length > 1 && calm(b) && (
        <Button className="quiet" variant="ghost" onClick={() => expand(false)}>
          {t('접기', 'Collapse')}
        </Button>
      )}
      <fieldset disabled={busy}>
        {content()}
        <div role="status">
          {busy
            ? t('확인 중입니다.', 'Checking…')
            : notice
              ? explain(notice, t, page.google?.address)
              : last ? (
                  <>
                    {last.username}: {t('다니지 않는 것으로 바꾸었습니다.', 'Marked as not a student.')} {undo(last)}
                  </>
                ) : (
                  good
                )}
        </div>
        {!!s?.recent?.length && (
          <details>
            <summary>{t('최근 답변', 'Recent answers')}</summary>
            {s.recent.map((a) => (
              <div key={a.id}>
                {a.username} {undo(a)}
              </div>
            ))}
          </details>
        )}
        <footer>
          {checkers && !leaving && (
            <Button className="quiet" variant="ghost" onClick={() => leave(true)}>
              {t('제 담당이 아닙니다', 'I don’t do this')}
            </Button>
          )}
          {page.canMessage && <Message t={t} />}
        </footer>
      </fieldset>
    </article>
  );
}
// the server reads every morning, and also when a list is connected or a family answers
function readWhen(at: number | undefined, t: Translate) {
  const day = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });
  const read = new Date((at || 0) * 1000);
  if (day(read) !== day(new Date()))
    return t(
      read.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }) + '에 명단을 확인했습니다.',
      'We last read your list on ' + read.toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }) + '.'
    );
  return Number(read.toLocaleString('en-GB', { hour: '2-digit', timeZone: 'Asia/Seoul' }).slice(0, 2)) < 12
    ? t('오늘 아침 명단을 확인했습니다.', 'We read your list this morning.')
    : t('오늘 명단을 확인했습니다.', 'We read your list today.');
}
function parentHint(h: Question['hint'], t: Translate) {
  return [
    h?.firstName && t('보호자 기재 이름 ' + h.firstName, 'parent wrote “' + h.firstName + '”'),
    h?.birthYear && t(h.birthYear + '년생', 'born ' + h.birthYear)
  ]
    .filter(Boolean)
    .join(' · ');
}
function describe(o: Student, t: Translate) {
  return [
    o.studentName && o.username,
    parentHint(o, t),
    o.parents.length
      ? t('보호자 ', 'parent ') + o.parents.join(', ')
      : t('연결된 보호자가 없습니다.', 'no parent connected'),
    ...o.sameAs.map((a) =>
      t(a.username + '님과 ' + (a.by === 'device' ? '같은 기기' : '같은 이메일'), 'same ' + a.by + ' as ' + a.username)
    ),
    o.movingFrom && t('현재 ' + o.movingFrom, 'now at ' + o.movingFrom),
    t('요청일 ', 'asked ') + new Date(o.claimedAt * 1000).toLocaleDateString(t('ko-KR', 'en-US'))
  ]
    .filter(Boolean)
    .join(' · ');
}
function Message({ t }: { t: Translate }) {
  const send = useAppContext((v) => v.requestHelpers.messageHagwonStaff);
  const [open, setOpen] = useState(false),
    [text, setText] = useState(''),
    [state, setState] = useState('');
  const label = t('마이키에게 메시지', 'Message Mikey');
  return (
    <>
      <Button className="quiet" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
        {label}
      </Button>
      {open && (
        <div className="message">
          <textarea
            aria-label={label}
            rows={3}
            placeholder={t('질문이나 불편한 점, 무엇이든 편하게 적어 주십시오.', 'A question, a problem, an idea: anything.')}
            maxLength={2000}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setState('');
            }}
            disabled={state === 'busy'}
          />
          <Button
            stretch
            disabled={!text.trim() || state === 'busy'}
            onClick={async () => {
              setState('busy');
              try {
                const r = await send(text);
                setState(r.email ? 'email' : 'sent');
                setText('');
              } catch {
                setState('error');
              }
            }}
          >
            {t('보내기', 'Send')}
          </Button>
          <span role="status">
            {state === 'error'
              ? t('전송하지 못했습니다. 다시 시도해 주십시오.', 'Couldn’t send. Please try again.')
              : state === 'email'
                ? t('보냈습니다. 이메일로 답변드립니다.', 'Sent. Mikey will reply by email.')
                : state === 'sent'
                  ? t('보냈습니다. 트윈클닷컴에서 답변드립니다.', 'Sent. Mikey will reply on Twinkle.')
                  : ''}
          </span>
        </div>
      )}
    </>
  );
}
const style = css`
  max-width: 54rem;
  margin: auto;
  padding: 12px;
  color: var(--tw-ink);
  font-size: 17px;
  line-height: 1.55;
  word-break: keep-all;
  overflow-wrap: anywhere;
  * {
    min-width: 0;
    box-sizing: border-box;
    word-break: keep-all;
  }
  nav,
  footer,
  .flow {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  footer {
    justify-content: space-between;
    border-top: 1px solid var(--tw-line);
    margin-top: 20px;
    padding-top: 10px;
  }
  article {
    background: var(--tw-surface);
    border: 1px solid var(--tw-line);
    padding: clamp(14px, 5vw, 24px);
    border-radius: 26px;
    margin: 16px 0;
  }
  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-inline-size: 0;
  }
  strong,
  small,
  .small {
    display: block;
    font-size: 14px;
    color: var(--tw-muted);
    margin: 6px 0 12px;
  }
  h2 {
    font-size: clamp(22px, 5vw, 28px);
    line-height: 1.3;
    font-weight: 700;
    margin: 8px 0 16px;
    color: inherit;
  }
  p {
    margin: 12px 0;
  }
  .flow {
    flex-wrap: nowrap;
    text-align: center;
    font-size: 14px;
    margin: 22px 0;
  }
  .flow span {
    flex: 1;
  }
  i {
    display: block;
    font-size: 28px;
    font-style: normal;
  }
  .check {
    width: 62px;
    height: 62px;
    margin: 18px 0 14px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: #dcfce7;
    color: #15803d;
    font-size: 32px;
    font-weight: bold;
  }
  .message {
    width: 100%;
  }
  && button,
  input,
  textarea,
  select,
  summary,
  label {
    min-height: 44px;
    max-width: 100%;
    white-space: normal;
    margin: 4px 0;
  }
  && button {
    height: auto;
    padding: 10px 12px;
    border-radius: 14px;
    line-height: 1.4;
  }
  && button.quiet,
  && nav button[aria-pressed='false'] {
    color: var(--tw-muted) !important;
    background: transparent !important;
    &:hover, &:focus-visible { background: var(--tw-well) !important; text-decoration: underline; }
  }
  && button.quiet {
    padding: 6px 0;
    justify-content: flex-start;
    text-align: left;
    font-weight: 500;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  && button.calm {
    color: var(--tw-ink) !important;
    text-decoration: none;
    padding: 6px 14px;
  }
  && button:disabled {
    opacity: 0.45;
  }
  && button.alt[aria-pressed='true'] {
    outline: 2px solid #2563eb;
  }
  && button.alt {
    background: #eef4ff;
    color: #1d4ed8;
  }
  && button:not(.quiet):not(.alt):not([aria-pressed='false']) {
    background: #2563eb;
    color: white;
  }
  && button * {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  && button:not(nav button):not([aria-pressed]) {
    font-size: 15px;
  }
  && footer button {
    font-size: 14px !important;
    padding: 6px 0;
  }
  && footer .message button {
    padding: 10px 12px;
  }
  label {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  label.stack {
    display: block;
  }
  summary {
    cursor: pointer;
    padding: 10px 0;
  }
  input:not([type='checkbox']),
  textarea,
  select {
    width: 100%;
    color: inherit;
    background: var(--tw-well);
    border: 1px solid var(--tw-line);
    padding: 10px;
    border-radius: 10px;
    font: inherit;
  }
  input[type='checkbox'] {
    flex: none;
    width: 20px;
  }
  table {
    border-collapse: collapse;
    width: 100%;
    text-align: left;
  }
  td,
  th {
    border: 1px solid var(--tw-line);
    padding: 8px;
  }
  th {
    background: var(--tw-well);
  }
`;
