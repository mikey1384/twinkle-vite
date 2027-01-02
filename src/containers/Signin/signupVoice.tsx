import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState
} from 'react';
import type { ParentLang } from '~/containers/ParentDashboard/copy';
import { inLead, type GuestLead } from '~/ko/guestLang';

// Who the sign-up form is talking to (Mikey, 2026-12-24). Parents and office
// staff get formal Korean first, with English one tap away. Everyone else gets
// English: members and teachers write English here.
export type SignupAudience = 'player' | 'parent' | 'teacher' | 'staff';

interface SignupVoice {
  audience: SignupAudience;
  lang: ParentLang;
  both: boolean;
  say: (en: string, ko: string) => string;
}

const Voice = createContext<SignupVoice>({
  audience: 'player',
  lang: 'en',
  both: false,
  say: (en) => en
});

export function speaksKorean(audience: SignupAudience) {
  return audience === 'parent' || audience === 'staff';
}

export function SignupVoiceProvider({
  audience,
  lang,
  children
}: {
  audience: SignupAudience;
  // both: Korean with English after it, for the log-in page on a Korean device
  lang: GuestLead;
  children: React.ReactNode;
}) {
  const value = useMemo<SignupVoice>(() => {
    const spoken = speaksKorean(audience) ? lang : 'en';
    return {
      audience,
      lang: spoken === 'en' ? 'en' : 'ko',
      both: spoken === 'both',
      say: (en, ko) => inLead(spoken, en, ko)
    };
  }, [audience, lang]);
  return <Voice.Provider value={value}>{children}</Voice.Provider>;
}

export const useSignupVoice = () => useContext(Voice);

/** An error that follows the form when its language is switched. */
export function useSaidError() {
  const { say } = useContext(Voice);
  const [error, setError] = useState(['', '']);
  const setSaid = useCallback((en: string, ko = en) => setError([en, ko]), []);
  return [say(error[0], error[1]), setSaid] as const;
}

// Parents and staff give their whole name in one field, in any alphabet.
export function isFullName(name: string) {
  return /^\p{L}[\p{L}\p{M} .'-]{0,29}$/u.test(name.trim());
}

/** "Gildong" and "Hong", or 길동 and 홍, in the order their language writes them. */
export function joinName(given = '', family = '') {
  const parts = /[가-힣]/.test(given + family)
    ? [family, given]
    : [given, family];
  const space = /[가-힣]/.test(given + family) ? '' : ' ';
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(space)
    .slice(0, 30);
}
