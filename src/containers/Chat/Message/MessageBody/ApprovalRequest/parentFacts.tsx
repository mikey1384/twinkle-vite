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
      text: parent.joinedAt
        ? new Date(parent.joinedAt * 1000).toLocaleDateString('en-US', {
            dateStyle: 'long'
          })
        : 'Unknown'
    },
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
