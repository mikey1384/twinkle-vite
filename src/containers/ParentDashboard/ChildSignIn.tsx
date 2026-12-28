import React from 'react';
import type { ParentLang } from './copy';

const WORDS = {
  ko: {
    title: '자녀는 지금 바로 이용할 수 있습니다',
    learnerTitle: '자녀는 지금 바로 로그인할 수 있습니다',
    body: '지금 보시는 화면은 학부모 전용입니다. 트윈클닷컴은 자녀 계정으로 로그인해서 이용합니다. 자녀의 기기에서는 www.twin-kle.com을 열어 주세요.',
    username: '아이디',
    button: '이 기기에서 자녀로 로그인하기',
    note: '학부모 계정에서는 로그아웃됩니다.'
  },
  en: {
    title: 'Your child can use Twinkle right now',
    learnerTitle: 'Your child can log in right now',
    body: 'This page is only for parents. Twinkle is used with your child’s account. On your child’s device, open www.twin-kle.com.',
    username: 'Username',
    button: 'Log in as my child on this device',
    note: 'You’ll be logged out of your parent account.'
  }
} satisfies Record<ParentLang, object>;

// Until a connected child's account is used for the first time. Parents took
// their own page for the website and thought it was locked (2026-12-28).
export default function ChildSignIn({
  lang,
  username,
  learner,
  onLogIn
}: {
  lang: ParentLang;
  username: string;
  // a teen before the card check: only the learning pages
  learner?: boolean;
  // not given where there is no parent account to log out of
  onLogIn?: (username: string) => void;
}) {
  const text = WORDS[lang];
  return (
    <div className="pd-child-signin">
      <b>{learner ? text.learnerTitle : text.title}</b>
      <p>{text.body}</p>
      <p className="pd-child-signin-name">
        {text.username}: <b>{username}</b>
      </p>
      {onLogIn ? (
        <>
          <button type="button" className="pd-btn pd-btn-blue" onClick={() => onLogIn(username)}>
            {text.button}
          </button>
          <p className="pd-card-note">{text.note}</p>
        </>
      ) : null}
    </div>
  );
}
