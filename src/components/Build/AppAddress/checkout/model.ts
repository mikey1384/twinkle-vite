import type { AddressText } from '../text';
import { STATE_OPTIONAL, isKnownCountry } from './countries';

// The app-address flow's data shapes and plain helpers (shared by the
// checkout screens, the address menu and the parent's page).

// Other sites' yearly (renewal) prices for this ending, checked by hand
// (Mikey 11-29); the server hides a row older than 30 days.
export interface PriceComparisonView {
  tld: string;
  checkedAt: number; // epoch seconds
  // only sites priced above ours, highest first (11-30)
  sites: Array<{ name: string; renewalCents: number; url: string }>;
  // the names the honest claim may use, and the saving vs the priciest one
  cheaperThan?: string[];
  savingsPercentMax?: number;
}

export interface DomainIdeaView {
  domain: string;
  priceCents: number;
  breakdown: { registryCents: number; cardFeeCents: number; twinkleCents: number };
  approxKrw: number | null;
  best?: boolean;
  comparison?: PriceComparisonView | null;
  // our yearly price is below every site in the comparison
  cheaperThanAll?: boolean;
  // which registrar will register it: 'porkbun' prices follow the 11-29 policy
  pricingBasis?: 'porkbun' | 'namecom';
}

// The "cheaper every year" claim is shown only when it is true for this
// exact domain: registered through Porkbun and below every compared site.
export function cheaperClaim(idea: Pick<DomainIdeaView, 'pricingBasis' | 'cheaperThanAll' | 'comparison'>) {
  return idea.pricingBasis === 'porkbun' && Boolean(idea.cheaperThanAll) && (idea.comparison?.sites.length || 0) >= 3;
}

export function checkedDate(seconds: number, lang: 'ko' | 'en' = 'en') {
  const date = new Date(seconds * 1000);
  return lang === 'ko'
    ? `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export interface DnsRecordView {
  type: string;
  host: string;
  fullName: string;
  value: string;
  note: string | null;
}

export const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
export const krw = (won: number) => `₩${won.toLocaleString('en-US')}`;

export interface OwnerDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address1: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

export function emptyOwnerDetails(country = 'KR'): OwnerDetails {
  return { firstName: '', lastName: '', email: '', phone: '', address1: '', city: '', state: '', zip: '', country };
}

export function normalizeOwnerDetails(raw: unknown, fallbackCountry = 'KR'): OwnerDetails {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    firstName: String(source.firstName ?? ''),
    lastName: String(source.lastName ?? ''),
    email: String(source.email ?? ''),
    phone: String(source.phone ?? ''),
    address1: String(source.address1 ?? ''),
    city: String(source.city ?? ''),
    state: String(source.state ?? ''),
    zip: String(source.zip ?? ''),
    country: String(source.country || '').trim() || fallbackCountry
  };
}

const OWNER_TEXT_KEYS: Array<keyof OwnerDetails> = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'address1',
  'city',
  'state',
  'zip'
];

export function hasTypedOwnerDetails(details: OwnerDetails, phoneNational = '') {
  return (
    OWNER_TEXT_KEYS.some((key) => String(details[key] || '').trim().length > 0) ||
    String(phoneNational || '').trim().length > 0
  );
}

export function ownerDetailsProblem(t: AddressText, details: OwnerDetails) {
  const required: Array<keyof OwnerDetails> = ['firstName', 'lastName', 'email', 'phone', 'address1', 'city', 'state', 'zip', 'country'];
  const needed = STATE_OPTIONAL.has(details.country.toUpperCase()) ? required.filter((key) => key !== 'state') : required;
  if (needed.some((key) => !details[key].trim())) return t.fillAll;
  if (!/^\+[1-9][\d\s.\-()]{7,20}$/.test(details.phone.trim())) return t.phoneNeedsPlus;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())) return t.fillAll;
  if (!isKnownCountry(details.country)) return t.fillAll;
  return '';
}

// What a Family Membership's included address can be (the server decides).
export const isIncludedName = (domain: string) => /^[^.]+\.(app|com)$/i.test(domain);

export interface DomainOrderView {
  orderId?: number;
  domain: string;
  priceCents: number;
  // a Family Membership covers it: nothing was paid
  included?: boolean;
  status: string;
  // guardian_check / parent_emailed: a kid's request waiting on the parent
  // one_step_left / paused_verification: live/registered domain waiting on registrar email confirmation
  stage:
    | 'guardian_check'
    | 'parent_emailed'
    | 'paying'
    | 'setting_up'
    | 'one_step_left'
    | 'paused_verification'
    | 'support'
    | 'live'
    | 'refunding'
    | 'refunded'
    | 'stopped';
  failureReason: string | null;
  // an unpaid order the buyer can go back to paying (12-01: resume, never restart)
  resumable?: boolean;
  facts?: { daysLeft?: number; verifyParty?: 'parent' | 'self'; registrar?: string } | null;
  verification?: DomainProgressView['verification'];
  parentEmail?: string | null;
}

// The purchase progress tracker (GET /build/:id/domain-progress):
// Paid → Registered → Secure connection → Live → Email confirmed.
export type ProgressStepKey = 'paid' | 'registered' | 'secure' | 'live' | 'email';
export interface DomainProgressView {
  orderId: number;
  domain: string;
  // a Family Membership covers it: nothing was paid
  included?: boolean;
  // guardian_check: a kid's request waits for a check of the parent email
  // (nothing sent yet); parent_emailed: the parent was emailed, waiting for them
  // paused_verification: a Porkbun domain on hold because the owner email
  // confirmation from Porkbun wasn't clicked within 15 days
  stage: 'guardian_check' | 'parent_emailed' | 'setting_up' | 'one_step_left' | 'paused_verification' | 'done' | 'support' | 'refunding' | 'refunded';
  // Porkbun orders: who must click the confirmation email, and days left
  facts?: { daysLeft?: number; verifyParty?: 'parent' | 'self'; registrar?: string } | null;
  steps: Array<{ key: ProgressStepKey; state: 'done' | 'current' | 'todo' | 'problem' }>;
  parentEmail?: string | null;
  // epoch seconds
  parentEmailedAt?: number | null;
  resendAvailableAt?: number | null;
  verification:
    | { state: 'verified'; verifiedAt: number }
    | {
        state: 'pending';
        verifyBy: number;
        daysLeft: number;
        canResend: boolean;
        canRequestResend?: boolean;
        resendEligibleAt: number;
        verifyParty?: 'parent' | 'self';
        registrar?: string;
      }
    | {
        state: 'paused';
        verifyBy?: number;
        daysLeft?: number;
        canResend?: boolean;
        canRequestResend?: boolean;
        resendEligibleAt?: number;
        verifyParty?: 'parent' | 'self';
        registrar?: string;
      }
    | null;
}

// how far along (0..1) for the chip's bar: done steps, plus half the current
export function progressFraction(progress: DomainProgressView) {
  if (!progress.steps.length) return 0;
  const done = progress.steps.filter((step) => step.state === 'done').length;
  const current = progress.steps.some((step) => step.state === 'current') ? 0.5 : 0;
  return Math.min(1, (done + current) / progress.steps.length);
}

const PROGRESS_TRACKED_ORDER_STAGES = new Set<DomainOrderView['stage']>([
  'setting_up',
  'one_step_left',
  'paused_verification',
  'live',
  'support',
  'refunding'
]);

// Whether a loadDomainOrder response should trigger refreshDomainProgress:
// on the first response, refresh whenever the order is already past payment
// (so an initial concurrent domain-progress poll that raced ahead and cached
// null while still paying cannot strand the screen) or on a manual retry;
// on later polls, refresh whenever status or stage changes.
export function shouldRefreshOrderProgress({
  orderAttempt,
  lastStatus,
  lastStage,
  nextOrder
}: {
  orderAttempt: number;
  lastStatus: string;
  lastStage: string;
  nextOrder: Pick<DomainOrderView, 'status' | 'stage'>;
}): boolean {
  if (!lastStatus && !lastStage) {
    return orderAttempt > 0 || PROGRESS_TRACKED_ORDER_STAGES.has(nextOrder.stage);
  }
  return lastStatus !== nextOrder.status || lastStage !== nextOrder.stage;
}

// Auto-submit a 6-digit email confirmation code only when the user actually
// changed the code to a new 6-digit value that hasn't already been submitted.
export function shouldAutoVerifyCode(
  nextDigits: string,
  prevCode: string,
  lastSubmittedCode: string,
  verifying: boolean
) {
  return (
    !verifying &&
    nextDigits.length === 6 &&
    nextDigits !== prevCode &&
    nextDigits !== lastSubmittedCode
  );
}

export interface ScopedBuildData<T> {
  buildId: number;
  userId: number | null | undefined;
  data: T;
}

// Returns cached build-scoped data only when it belongs to the active build
// and account, so switching between cached builds never reads stale info on
// the first render.
export function readScopedBuildData<T>(
  scoped: ScopedBuildData<T> | null,
  buildId: number,
  userId: number | null | undefined
): T | null {
  if (!scoped || scoped.buildId !== buildId || scoped.userId !== userId) return null;
  return scoped.data;
}

// Masks an email address for display to a child ("parent@gmail.com" -> "p•••@gmail.com").
export function maskEmail(raw: string | null | undefined): string {
  const value = String(raw || '').trim();
  const at = value.indexOf('@');
  if (at <= 0) return '';
  const local = value.slice(0, at);
  const host = value.slice(at + 1);
  if (!host) return '';
  return `${local[0]}•••@${host}`;
}

// Generation & in-flight lock for the owner email verification code flow.
// Starting a new code send bumps the generation so any in-flight verify
// attempt is invalidated and cannot overwrite state or collapse the code box.
export function createEmailCodeGuard() {
  let gen = 0;
  let sendInFlightGen: number | null = null;
  let verifyInFlightGen: number | null = null;

  return {
    invalidate() {
      gen += 1;
      sendInFlightGen = null;
      verifyInFlightGen = null;
      return gen;
    },
    beginSend(): number | null {
      if (sendInFlightGen === gen) return null;
      gen += 1;
      sendInFlightGen = gen;
      verifyInFlightGen = null;
      return gen;
    },
    endSend(token: number) {
      if (sendInFlightGen === token) sendInFlightGen = null;
    },
    beginVerify(): number | null {
      if (sendInFlightGen === gen || verifyInFlightGen === gen) return null;
      verifyInFlightGen = gen;
      return gen;
    },
    endVerify(token: number) {
      if (verifyInFlightGen === token) verifyInFlightGen = null;
    },
    isCurrent(token: number) {
      return gen === token;
    }
  };
}

// Two-syllable Korean family names. Only a four-syllable name is read this
// way ("남궁민수" -> 남궁 + 민수); three syllables stay one + two, since
// "황보람" or "선우진" are as often 황 + 보람, 선 + 우진.
const KOREAN_COMPOUND_SURNAMES = new Set(['남궁', '황보', '제갈', '선우', '독고', '사공', '서문', '동방', '어금', '망절', '소봉', '장곡']);

// The member's profile real name as registrant first / last name: Hangul
// names put the family name first ("김민아" -> 김 + 민아, "김 민아" too);
// other names put it last ("Mikey Lee", "Mary Ann Smith" -> Mary Ann +
// Smith). One word is a first name. They can change either.
export function splitRealName(realName: string): { firstName: string; lastName: string } {
  const name = String(realName || '').trim().replace(/\s+/g, ' ');
  if (!name) return { firstName: '', lastName: '' };
  if (/^[\uAC00-\uD7A3 ]+$/.test(name)) {
    const parts = name.split(' ');
    if (parts.length > 1) return { lastName: parts[0], firstName: parts.slice(1).join(' ') };
    if (name.length < 2) return { firstName: name, lastName: '' };
    if (name.length === 4 && KOREAN_COMPOUND_SURNAMES.has(name.slice(0, 2))) {
      return { lastName: name.slice(0, 2), firstName: name.slice(2) };
    }
    return { lastName: name.slice(0, 1), firstName: name.slice(1) };
  }
  const parts = name.split(' ');
  if (parts.length === 1) return { firstName: name, lastName: '' };
  return { firstName: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] };
}

// "Namecheap, GoDaddy and Name.com" / "Namecheap, GoDaddy, Name.com": the
// sites the claim names, at most three, then how many more (11-30)
export function siteNames(names: string[], lang: 'ko' | 'en') {
  const head = names.slice(0, 3);
  const rest = names.length - head.length;
  if (lang === 'ko') return head.join(', ') + (rest > 0 ? ` 외 ${rest}곳` : '');
  if (rest > 0) return `${head.join(', ')} and ${rest} more`;
  return head.length > 1 ? `${head.slice(0, -1).join(', ')} and ${head[head.length - 1]}` : head.join('');
}
