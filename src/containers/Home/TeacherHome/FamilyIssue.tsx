import React, { useRef, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import { useKeyContext } from '~/contexts';
import Button from '~/components/Button';
import Textarea from '~/components/Texts/Textarea';
import { quietLinkClass } from '~/containers/Classrooms/shared';
import TeacherCard, { actions } from './TeacherCard';

const familyPath = '/magazine/1?lang=ko';
const parentLink = 'https://www.twin-kle.com' + familyPath;
const greeting =
  '안녕하세요! 아이와 함께 보실 수 있는 트윈클 월드 1호 한국어 가족판을 보내드려요. 4쪽에 소개된 게임을 함께 해 보고, 아이가 어떤 부분을 바꿔 보고 싶은지 물어보세요. 😊';

// Retain edits across in-app navigation only. The note stays in this tab.
const drafts = new Map<number, string>();
export default function FamilyIssue() {
  const userId = useKeyContext((v) => v.myState.userId);
  return userId ? <FamilyIssueCard key={userId} userId={userId} /> : null;
}
function FamilyIssueCard({ userId }: { userId: number }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(
    () => drafts.get(userId) ?? greeting + '\n' + parentLink
  );
  const [status, setStatus] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const preview = (
    <a
      className={quietLinkClass}
      href={familyPath}
      target="_blank"
      rel="noopener noreferrer"
    >
      Preview issue 1 · 한국어 가족판 ↗
    </a>
  );
  return (
    <>
      <TeacherCard
        title="Twinkle World for parents"
        description="Share a game families can try together. The Korean message is ready to paste into your usual parent chat."
        artwork={
          <a href={familyPath} target="_blank" rel="noopener noreferrer">
            <img
              alt="Preview Twinkle World, Korean family edition"
              src="/magazine-assets/1/ko/01-640.webp"
            />
          </a>
        }
      >
        <Button
          color="logoBlue"
          aria-haspopup="dialog"
          icon="copy"
          onClick={() => {
            setStatus('');
            setOpen(true);
          }}
        >
          Get parent message
        </Button>
        {preview}
      </TeacherCard>
      {open && (
        <Modal
          isOpen
          modalKey="TeacherFamilyIssue"
          size="md"
          title="Share with parents"
          onClose={() => setOpen(false)}
        >
          <div className={message}>
            <div className={actions}>
              {preview}
              <a
                className={quietLinkClass}
                href="/magazine/1"
                target="_blank"
                rel="noopener noreferrer"
              >
                English edition ↗
              </a>
            </div>
            <label htmlFor="parent-note">Message for parents</label>
            <Textarea
              innerRef={field}
              id="parent-note"
              lang="ko"
              value={note}
              minRows={6}
              onChange={(e) => {
                drafts.set(userId, e.target.value);
                setNote(e.target.value);
                setStatus('');
              }}
            />
            <p>Edit the message here. You choose where to send it.</p>
            <div className={actions}>
              <Button color="logoBlue" disabled={!note.trim()} onClick={copy}>
                {note.includes(parentLink)
                  ? 'Copy message & link'
                  : 'Copy message'}
              </Button>
            </div>
            <div role="status">{status}</div>
          </div>
        </Modal>
      )}
    </>
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(note);
      if (field.current?.value === note)
        setStatus('Copied. Paste it into your parent chat when ready.');
    } catch {
      field.current?.focus();
      field.current?.select();
      setStatus('Message selected. Use Copy on your device.');
    }
  }
}

const message = css`
  padding: 1.6rem;
  display: grid;
  gap: 1.1rem;
  font-size: 1.5rem;
  color: #273953;
  label {
    font-weight: 750;
  }
  p {
    font-size: 1.4rem;
    margin: 0;
  }
  [role='status'] {
    color: #197255;
    font-weight: 700;
  }
`;
