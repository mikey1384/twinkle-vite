import { getAge } from '~/helpers';
import { findSignupReason, type SignupReason } from '~/helpers/signupReason';

export function birthdateFact(date: string) {
  const born = new Date(`${date}T00:00:00Z`);
  const shown = Number.isNaN(born.getTime())
    ? date
    : born.toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' });
  return { name: 'Birthday', text: `${shown} (${getAge(date)} years old)` };
}

// The member's own answer to "What brings you to Twinkle?". Nobody checked it,
// so it is worded as what they say.
export function signupReasonFacts(reason?: SignupReason | null) {
  const option = findSignupReason(reason?.choice);
  if (!reason || !option) return [];
  const facts = [{ name: 'They say', text: `“${option.title}”` }];
  if (!option.parts) {
    return reason.detail
      ? [...facts, { name: option.detailName || 'Details', text: reason.detail }]
      : facts;
  }
  // a former student's answers come as one line (reasonFromParts)
  for (const answer of (reason.detail || '').split(' · ').filter(Boolean)) {
    const name = option.parts.find((part) =>
      answer.startsWith(`${part.name}: `)
    )?.name;
    facts.push({
      name: name || 'Details',
      text: name ? answer.slice(name.length + 2) : answer
    });
  }
  return facts;
}
