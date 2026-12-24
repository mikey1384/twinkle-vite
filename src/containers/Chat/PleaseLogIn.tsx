import React from 'react';
import { useLocation } from 'react-router-dom';
import LoggedOutPrompt from '~/components/LoggedOutPrompt';
import PromoWelcome from '~/containers/App/WelcomeTour/PromoWelcome';
import MonsterSprite from '~/components/WordMonster/MonsterSprite';
import { VOCAB_CHAT_TYPE } from '~/constants/defaultValues';
import { Color } from '~/constants/css';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { SITE_NAME } from '~/constants/siteBrand';

export default function PleaseLogIn() {
  const { pathname } = useLocation();
  const twinRole = useRoleColor('logoTwin', {
    fallback: 'logoBlue'
  });
  const kleRole = useRoleColor('logoKle', {
    fallback: 'logoGreen'
  });
  const twinColor = twinRole.getColor() || Color.logoBlue();
  const kleColor = kleRole.getColor() || Color.logoGreen();

  if (pathname === `/chat/${VOCAB_CHAT_TYPE}`) {
    return (
      <PromoWelcome
        topic="word-battle"
        line="Every English word hides a monster. Pick a guide, make a free account, and we’ll wake your first one together."
        scene="/magazine-assets/1/articles/word-battle-hero.webp"
        star={<MonsterSprite word="mallow" level={4} label="Mallow, a word monster" />}
        badge={<MonsterSprite word="mallow" level={4} label="Mallow, a word monster" />}
        title="Every word is a monster"
        body="Type an English word, wake its monster and beat it by knowing what the word means. Make a free account to play."
      />
    );
  }

  return (
    <LoggedOutPrompt
      title={`${SITE_NAME} Chat`}
      body={
        <>
          Chat one-on-one or in groups, share files and videos, join calls, and
          keep conversations organized with topics. Talk with{' '}
          <span style={{ color: twinColor, fontWeight: 'bold' }}>Twin</span>
          <span style={{ color: kleColor, fontWeight: 'bold' }}>kle</span>{' '}
          students, teachers, <strong>Zero</strong>, and <strong>Ciel</strong>,
          then collect words and AI Cards or play chess, omok, and Wordle.
        </>
      }
    />
  );
}
