import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import { QRCodeSVG } from 'qrcode.react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import { mobileMaxWidth } from '~/constants/css';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import {
  MY_CLASSES_PATH,
  type Classroom
} from '~/containers/Classrooms/shared';

type Mode = 'one' | 'choose';
interface List {
  classes: Classroom[];
  classNameSuggestions: string[];
  seatCap: number;
  codeDays: number;
}

export default function TeacherClassCard() {
  const userId = useKeyContext((v) => v.myState.userId);
  const canMakeClasses = useKeyContext((v) => v.myState.canMakeClasses);
  const [mode, setMode] = useState<Mode | null>(null);
  if (!canMakeClasses) return null;
  return (
    <section className={card}>
      <div>
        <h2>Bring students to Twinkle</h2>
        <p>Students scan a QR code or type a short code. No email needed.</p>
        <div className={actions}>
          <Button
            color="logoBlue"
            uppercase={false}
            aria-haspopup="dialog"
            onClick={() => setMode('choose')}
          >
            <Icon icon="qrcode" />
            Show QR code
          </Button>
          <Link to={MY_CLASSES_PATH}>My classes</Link>
        </div>
      </div>
      <ClassIllustration />
      <div style={{ gridColumn: '1 / -1' }}>
        Only one student needs help?{' '}
        <button type="button" onClick={() => setMode('one')}>
          Help one student →
        </button>
      </div>
      {mode &&
        createPortal(
          <ClassDialog
            key={userId}
            mode={mode}
            onClose={() => setMode(null)}
          />,
          document.body
        )}
    </section>
  );
}

function ClassDialog({ mode, onClose }: { mode: Mode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [room, setRoom] = useState<Classroom | null>(null);
  const [error, setError] = useState('');
  const loadClassroom = useAppContext((v) => v.requestHelpers.loadClassroom);
  const record = useAppContext((v) => v.requestHelpers.recordClassroomEvent);
  const id = room?.id;
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    if (!id) return;
    let stopped = false;
    let timer = 0;
    void record({ kind: 'code_shown', detail: 'screen', classroomId: id });
    schedule();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
    function schedule() {
      timer = window.setTimeout(async () => {
        if (!document.hidden) {
          try {
            const data = await loadClassroom(id!);
            if (!stopped) {
              setRoom(data.classroom);
              setError('');
            }
          } catch {
            if (!stopped)
              setError('Could not refresh the class. Trying again…');
          }
        }
        if (!stopped) schedule();
      }, 10000);
    }
    // Request helpers are recreated by the app provider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const code = room?.code;
  const qr = code?.qrUrl || code?.url;
  const projecting = !!room;
  return (
    <dialog
      ref={ref}
      className={dialogClass}
      aria-label={mode === 'one' ? 'Help one student' : 'Class sign-up'}
      onCancel={onClose}
    >
      <div className={header}>
        <strong>Class sign-up</strong>
        <Button
          color="logoBlue"
          variant="soft"
          uppercase={false}
          onClick={onClose}
        >
          Close
        </Button>
      </div>
      {mode === 'one' ? (
        <>
          <h2>Help one student</h2>
          <p>
            Have the student open <b>Sign up → Ask my teacher</b>, find their
            teacher and send a request.
          </p>
          <p>
            In <b>My classes</b>, check the request privately. Choose an open
            class to give a student you recognize a pass for one account.
          </p>
          <Link to={MY_CLASSES_PATH} onClick={onClose}>
            Review requests in My classes →
          </Link>
        </>
      ) : !projecting ? (
        <ChooseClass onOpen={setRoom} />
      ) : error ? (
        <p role="alert">{error}</p>
      ) : qr && code?.state === 'live' ? (
        <div className={projector}>
          <QRCodeSVG
            data-projector="true"
            value={qr}
            size={440}
            marginSize={4}
            title="Scan to join"
          />
          <div>
            <h2>Scan to join</h2>
            <p>
              Or go to <b>www.twin-kle.com</b>
              <br />
              Sign up → I have a class code
            </p>
            <strong>{code?.shortCode}</strong>
            <p role="status">{room?.members + ' joined'}</p>
          </div>
        </div>
      ) : (
        <p role="status">
          {code?.state === 'full'
            ? 'This class code is full.'
            : 'This code is no longer available.'}{' '}
          Close the projector and check My classes.
        </p>
      )}
    </dialog>
  );
}

function ChooseClass({ onOpen }: { onOpen: (room: Classroom) => void }) {
  const load = useAppContext((v) => v.requestHelpers.loadMyClassrooms);
  const create = useAppContext((v) => v.requestHelpers.createClassroom);
  const [list, setList] = useState<List | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const creating = useRef(false);
  useEffect(() => {
    let stopped = false;
    load(undefined, 'teacher_home')
      .then((data: List) => {
        if (!stopped) setList(data);
      })
      .catch(() => {
        if (!stopped)
          setError('Could not load your classes. Please try again.');
      });
    return () => {
      stopped = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const live = list?.classes.filter((c) => c.code.state === 'live') || [];
  return (
    <>
      {!list && !error && <p>Loading your classes…</p>}
      {list && (
        <>
          {live.length > 0 && (
            <>
              <h2>Choose a class to show its code</h2>
              <div className={actions}>
                {live.map((c) => (
                  <Button
                    key={c.id}
                    uppercase={false}
                    color="logoBlue"
                    onClick={() => onOpen(c)}
                    disabled={busy}
                  >
                    {c.className}
                  </Button>
                ))}
              </div>
            </>
          )}
          {list.classes.length > live.length && (
            <p>
              Manage old codes in <Link to={MY_CLASSES_PATH}>My classes</Link>.
            </p>
          )}
          <h2>Make a new class</h2>
          <p>
            One code works for {list.seatCap} students for {list.codeDays} days.
          </p>
          <form className={actions} onSubmit={handleCreate}>
            <input
              required
              aria-label="Class name"
              placeholder="Class name"
              value={name}
              list="teacher-class-names"
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              disabled={busy}
            />
            <datalist id="teacher-class-names">
              {list.classNameSuggestions.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <Button
              type="submit"
              color="logoBlue"
              uppercase={false}
              loading={busy}
              disabled={!name.trim() || busy}
            >
              Make class &amp; show QR
            </Button>
          </form>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || creating.current) return;
    creating.current = true;
    setBusy(true);
    setError('');
    try {
      const { classroom } = await create(name.trim());
      onOpen(classroom);
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'Could not make the class. Check My classes before trying again.'
        )
      );
    } finally {
      creating.current = false;
      setBusy(false);
    }
  }
}
function ClassIllustration() {
  return (
    <svg aria-hidden="true" viewBox="0 0 132 110">
      <rect x="8" y="8" width="116" height="66" rx="8" fill="#2f6f4e" />
      <rect x="44" y="18" width="44" height="44" rx="4" fill="#fff" />
      <path
        d="M50 24h10v10H50zM72 24h10v10H72zM50 46h10v10H50zM66 40h6v6h-6zM74 48h8v8h-8z"
        fill="#1f2d3d"
      />
      <circle cx="30" cy="96" r="9" fill="#ffc9a8" />
      <circle cx="66" cy="94" r="9" fill="#f2d0a6" />
      <circle cx="102" cy="96" r="9" fill="#c99a7a" />
      <path
        d="M18 110a12 12 0 0 1 24 0M54 110a12 12 0 0 1 24 0M90 110a12 12 0 0 1 24 0"
        fill="#3f8be8"
      />
    </svg>
  );
}

const card = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 12rem;
  align-items: center;
  gap: 1.4rem;
  padding: 2rem;
  border: 2px solid #c5ddff;
  border-radius: 1.4rem;
  background: #f6faff;
  font-size: 1.4rem;
  color: #48617c;
  h2 {
    font-size: 2rem;
    margin: 0 0 0.4rem;
    color: #1f2d3d;
  }
  p {
    font-size: 1.5rem;
    line-height: 1.5;
    margin: 0;
  }
  a,
  > div:last-of-type > button {
    color: #266ec7;
    font-weight: 700;
    cursor: pointer;
  }
  > div:last-of-type > button {
    background: none;
    border: 0;
    padding: 0;
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
    padding: 1.6rem;
    > svg {
      display: none;
    }
  }
`;
const actions = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.2rem;
  margin-top: 1.4rem;
  input {
    min-width: 0;
    flex: 1 1 18rem;
    border: 1px solid #bccddd;
    border-radius: 0.8rem;
    padding: 1rem;
    font-size: 1.6rem;
  }
`;
const dialogClass = css`
  position: fixed;
  inset: 0;
  margin: auto;
  border: 0;
  border-radius: 1.6rem;
  background: white;
  padding: clamp(1.6rem, 4vw, 4rem);
  color: #1f2d3d;
  width: min(94vw, 70rem);
  max-width: 94vw;
  max-height: 94dvh;
  font-size: 1.7rem;
  line-height: 1.5;
  &::backdrop {
    background: #eef4f9;
  }
  &:has(svg[data-projector]) {
    width: min(94vw, 110rem);
  }
  h2 {
    font-size: 2.2rem;
    margin: 1.8rem 0 0.6rem;
  }
  p {
    margin: 1rem 0;
  }
  a {
    color: #266ec7;
    font-weight: bold;
  }
`;
const header = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  color: #48617c;
`;
const projector = css`
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  font-size: clamp(1.8rem, 2.3vw, 3rem);
  text-align: center;
  > svg {
    width: 100%;
    height: auto;
    max-height: 68dvh;
  }
  h2 {
    font-size: clamp(2.4rem, 3.6vw, 4.6rem);
  }
  strong {
    font-size: clamp(3rem, 5vw, 6rem);
    color: #18569f;
    white-space: nowrap;
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
    > svg {
      max-height: 42dvh;
    }
  }
`;
