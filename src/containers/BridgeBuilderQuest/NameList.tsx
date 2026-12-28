import React from 'react';
import UsernameText from '~/components/Texts/UsernameText';

// "Ana, Ben, Cho": each name opens its own profile card. A person with no
// member id yet (a friend known only by a game name) stays plain.
export default function NameList({
  people
}: {
  people: { userId: number; name: string }[];
}) {
  return (
    <>
      {people.map(({ userId, name }, index) => (
        <React.Fragment key={`${userId}-${name}`}>
          {index > 0 && ', '}
          {userId > 0 ? (
            <UsernameText plain user={{ id: userId, username: name }} />
          ) : (
            name
          )}
        </React.Fragment>
      ))}
    </>
  );
}
