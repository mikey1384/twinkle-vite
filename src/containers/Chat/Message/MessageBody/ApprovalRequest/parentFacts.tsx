import React from 'react';
import type { LabeledFact } from '~/components/LabeledFacts';
import UsernameText from '~/components/Texts/UsernameText';

// a parent account asking to be connected to the child whose card this is
// (twinkle-api controllers/user/services/parentLinkReviews.ts); the child gets
// only the parent's names
export interface ParentLinkRequest {
  parent: {
    username: string;
    realName: string;
    userId?: number;
    joinedAt?: number | null;
    email?: string;
  };
  childAge?: number | null;
  childAgeApproved?: boolean;
  named?: string;
  namedThisChild?: boolean;
  // null: could not tell
  sharedDevice?: boolean | null;
  stoppedByChild?: boolean;
  // the parent typed the child's username, and the child hasn't been asked
  byName?: boolean;
  childSaidNoBefore?: boolean;
  // null: could not tell
  parentAccounts?: OtherAccounts | null;
  childAccounts?: OtherAccounts | null;
  cardCheck?: { passedAt: number | null; asked: boolean };
}

export interface OtherAccounts {
  accounts: (NamedMember & {
    joinedAt: number | null;
    sameDevice: boolean;
    sameEmail: boolean;
  })[];
  more: number;
  partial: boolean;
}

export interface NamedMember {
  userId: number;
  username: string;
}

export function parentLinkFacts(link: ParentLinkRequest | null): LabeledFact[] {
  if (!link) return [];
  const { parent } = link;
  if (!parent.userId) {
    return [{ name: 'Parent', text: parent.realName || parent.username }];
  }
  return [
    {
      name: 'Parent',
      text: (
        <>
          {parent.realName ? `${parent.realName} · ` : ''}
          <Member userId={parent.userId} username={parent.username} />
        </>
      )
    },
    ...(parent.email ? [{ name: 'Email', text: parent.email }] : []),
    {
      name: 'Joined',
      text: parent.joinedAt ? dayOf(parent.joinedAt) : 'Unknown'
    },
    ...(link.byName
      ? [
          {
            name: 'How',
            text: `The parent typed this username. The child hasn’t been asked${link.childSaidNoBefore ? ', and ended this connection once before' : ''}.`
          }
        ]
      : []),
    {
      name: 'Child’s age',
      text:
        link.childAge == null
          ? 'Not known'
          : `${link.childAge}${link.childAgeApproved ? '' : ' (not checked)'}`
    },
    {
      name: 'When joining',
      text: !link.named
        ? 'The parent didn’t name a child'
        : link.namedThisChild
          ? 'The parent named this child'
          : `The parent named “${link.named}”, not this child`
    },
    {
      name: 'Device',
      text:
        link.sharedDevice == null
          ? 'Couldn’t compare'
          : link.sharedDevice
            ? 'Both used the same device'
            : 'No device in common'
    },
    ...otherAccountFacts(link.parentAccounts, 'Parent’s other accounts'),
    ...otherAccountFacts(link.childAccounts, 'Child’s other accounts'),
    ...(link.cardCheck
      ? [
          {
            name: 'Card check',
            text: link.cardCheck.passedAt
              ? `The parent passed one on ${dayOf(link.cardCheck.passedAt)}`
              : link.cardCheck.asked
                ? 'You asked for one. This card comes back when the parent has done it.'
                : 'Not done'
          }
        ]
      : [])
  ];
}

const dayOf = (at: number) =>
  new Date(at * 1000).toLocaleDateString('en-US', { dateStyle: 'long' });

// Who else uses their device or email. Undefined: a server without this yet.
export function otherAccountFacts(
  others: OtherAccounts | null | undefined,
  name = 'Other accounts'
): LabeledFact[] {
  if (others === undefined) return [];
  if (!others) return [{ name, text: 'Couldn’t look' }];
  const { accounts, more, partial } = others;
  if (!accounts.length) {
    return [{ name, text: partial ? 'None found, but we couldn’t check everything' : 'None on their devices or email' }];
  }
  return [
    {
      name,
      text: (
        <>
          {accounts.map(({ userId, username, joinedAt, sameDevice, sameEmail }) => (
            <div key={userId}>
              <Member userId={userId} username={username} />
              <span style={{ fontWeight: 400 }}>
                {joinedAt ? ` · made ${dayOf(joinedAt)}` : ''}
                {sameEmail ? (sameDevice ? ' · same device and email' : ' · same email') : ' · same device'}
              </span>
            </div>
          ))}
          {more || partial ? (
            <div style={{ fontWeight: 400 }}>
              {[more && `and ${more} more`, partial && 'There may be more we couldn’t check'].filter(Boolean).join('. ')}
            </div>
          ) : null}
        </>
      )
    }
  ];
}

// The username someone typed as their child's, or as their own old one.
export function namedMemberFacts(members?: NamedMember[]): LabeledFact[] {
  if (!members) return [];
  return [
    {
      name: 'On Twinkle',
      text: members.length
        ? members.map((member, index) => (
            <React.Fragment key={member.userId}>
              {index ? ', ' : ''}
              <Member {...member} />
            </React.Fragment>
          ))
        : 'No member by that name'
    }
  ];
}

function Member({ userId, username }: NamedMember) {
  return <UsernameText user={{ id: userId, username }} />;
}
