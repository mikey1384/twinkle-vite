import useClassVisibility from '~/containers/Classrooms/useClassVisibility';
import React, { useEffect, useState } from 'react';
import Modal from '~/components/Modal';
import CreateClassForm from '~/containers/Classrooms/CreateClassForm';
import TeacherCard, { actions } from './TeacherCard';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import { QRCodeSVG } from 'qrcode.react';
import Button from '~/components/Button';
import { useAppContext, useKeyContext } from '~/contexts';
import { mobileMaxWidth } from '~/constants/css';

import {
  MY_CLASSES_PATH,
  quietLinkClass,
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
  const offerRef = useClassVisibility<HTMLDivElement>(
    !!canMakeClasses,
    'teacher_home'
  );
  if (!canMakeClasses) return null;
  return (
    <>
      <div ref={offerRef}>
        <TeacherCard
          title="Bring students to Twinkle"
          description="Students scan a QR code or type a short code. No email needed."
          artwork={<ClassIllustration />}
          highlight
        >
          <Button
            color="logoBlue"
            icon="qrcode"
            aria-haspopup="dialog"
            onClick={() => setMode('choose')}
          >
            Show QR code
          </Button>
          <Link className={quietLinkClass} to={MY_CLASSES_PATH}>
            My classes
          </Link>
          <Button
            color="logoBlue"
            variant="ghost"
            size="sm"
            aria-haspopup="dialog"
            onClick={() => setMode('one')}
          >
            Help one student
          </Button>
        </TeacherCard>
      </div>
      {mode && (
        <ClassDialog key={userId} mode={mode} onClose={() => setMode(null)} />
      )}
    </>
  );
}

function ClassDialog({ mode, onClose }: { mode: Mode; onClose: () => void }) {
  const [room, setRoom] = useState<Classroom | null>(null);
  const [error, setError] = useState('');
  const loadClassroom = useAppContext((v) => v.requestHelpers.loadClassroom);
  const record = useAppContext((v) => v.requestHelpers.recordClassroomEvent);
  const id = room?.id;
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
  const qrRef = useClassVisibility<SVGSVGElement>(
    !!id && !error && code?.state === 'live' && !!code.qrUrl,
    'teacher_home',
    id
  );
  const projecting = !!room;
  return (
    <Modal
      isOpen
      modalKey="TeacherClassDialog"
      title={mode === 'one' ? 'Help one student' : 'Class sign-up'}
      onClose={onClose}
      size={projecting ? 'fullscreen' : 'md'}
      bodyClassName={dialogClass}
      closeOnBackdropClick={false}
    >
      {mode === 'one' ? (
        <>
          <p>
            Have the student open <b>Sign up → Ask my teacher</b>, find their
            teacher and send a request.
          </p>
          <p>
            In <b>My classes</b>, check the request privately. Choose an open
            class to give a student you recognize a pass for one account.
          </p>
          <Link
            className={quietLinkClass}
            to={MY_CLASSES_PATH}
            onClick={onClose}
          >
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
            ref={qrRef}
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
    </Modal>
  );
}

function ChooseClass({ onOpen }: { onOpen: (room: Classroom) => void }) {
  const load = useAppContext((v) => v.requestHelpers.loadMyClassrooms);
  const [list, setList] = useState<List | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
              Manage old codes in{' '}
              <Link className={quietLinkClass} to={MY_CLASSES_PATH}>
                My classes
              </Link>
              .
            </p>
          )}
          <h2>Make a new class</h2>
          <p>
            One code works for {list.seatCap} students for {list.codeDays} days.
          </p>
          <CreateClassForm
            suggestions={list.classNameSuggestions}
            onCreated={onOpen}
            onBusyChange={setBusy}
            label="Make class &amp; show QR"
          />
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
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

const dialogClass = css`
  padding: 1.6rem;
  font-size: 1.6rem;
  line-height: 1.5;
  h2 {
    font-size: 2.2rem;
    margin: 1.8rem 0 0.6rem;
  }
  p {
    margin: 1rem 0;
  }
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
