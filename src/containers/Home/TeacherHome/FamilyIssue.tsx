import React, { useRef, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import { mobileMaxWidth } from '~/constants/css';

const familyPath = '/magazine/1?lang=ko';
const parentLink = 'https://www.twin-kle.com' + familyPath;
const greeting =
  '안녕하세요! 아이와 함께 보실 수 있는 트윈클 월드 1호 한국어 가족판을 보내드려요. 4쪽에 소개된 게임을 함께 해 보고, 아이가 어떤 부분을 바꿔 보고 싶은지 물어보세요. 😊';

export default function FamilyIssue() {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(greeting + '\n' + parentLink);
  const [status, setStatus] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const preview = (
    <a href={familyPath} target="_blank" rel="noopener noreferrer">
      Preview issue ↗
    </a>
  );
  return (
    <section className={card}>
      <a href={familyPath} target="_blank" rel="noopener noreferrer">
        <img
          alt="Preview Twinkle World, Korean family edition"
          src="/magazine-assets/1/ko/01-640.webp"
        />
      </a>
      <div>
        <h2>Twinkle World for parents</h2>
        <span>Issue 1 · 한국어 가족판</span>
        <p>
          Share a game families can try together. The Korean message is ready to
          paste into your usual parent chat.
        </p>
        <div className={actions}>
          <button
            onClick={() => {
              setStatus('');
              setOpen(true);
            }}
          >
            Get parent message
          </button>
          {preview}
        </div>
      </div>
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
              <a href="/magazine/1" target="_blank" rel="noopener noreferrer">
                English edition ↗
              </a>
            </div>
            <label htmlFor="parent-note">Message for parents</label>
            <textarea
              ref={field}
              id="parent-note"
              lang="ko"
              value={note}
              rows={6}
              onChange={(e) => {
                setNote(e.target.value);
                setStatus('');
              }}
            />
            <p>Edit the message here. You choose where to send it.</p>
            <div className={actions}>
              <button disabled={!note.trim()} onClick={copy}>
                {note.includes(parentLink)
                  ? 'Copy message & link'
                  : 'Copy message'}
              </button>
            </div>
            <div role="status">{status}</div>
          </div>
        </Modal>
      )}
    </section>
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

const card = css`
  display: flex;
  gap: 1.8rem;
  align-items: center;
  background: white;
  border: 1px solid #d7e3ef;
  border-radius: 1.4rem;
  padding: 1.8rem;
  img {
    display: block;
    width: 10.6rem;
    border-radius: 0.6rem;
    box-shadow: 0 2px 8px #14345924;
  }
  h2 {
    font-size: 2rem;
    letter-spacing: -0.035em;
    margin: 0 0 0.4rem;
  }
  span {
    font-size: 1.35rem;
    color: #556980;
  }
  p {
    font-size: 1.45rem;
    margin: 0.75rem 0 1.2rem;
    line-height: 1.45;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.25rem;
    gap: 1.1rem;
    align-items: flex-start;
    h2 {
      font-size: 1.7rem;
    }
    img {
      width: 7.4rem;
    }
  }
`;
const actions = css`
  display: flex;
  gap: 0.8rem;
  flex-wrap: wrap;
  align-items: center;
  button,
  a {
    font-weight: 750;
    border: 1px solid #c7d8ed;
    border-radius: 0.9rem;
    padding: 1rem 1.25rem;
    color: #1761ad;
    font-size: 1.4rem;
    cursor: pointer;
  }
  button {
    background: #2573ce;
    color: white;
    border-color: #2573ce;
  }
  button:disabled {
    opacity: 0.6;
  }
  button:hover,
  a:hover {
    filter: brightness(0.94);
  }
`;
const message = css`
  padding: 1.6rem;
  display: grid;
  gap: 1.1rem;
  font-size: 1.5rem;
  color: #273953;
  label {
    font-weight: 750;
  }
  textarea {
    display: block;
    resize: vertical;
    border: 1px solid #c5d6ea;
    background: white;
    color: #243651;
    border-radius: 1rem;
    padding: 1rem;
    width: 100%;
    font-size: 16px;
    line-height: 1.55;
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
