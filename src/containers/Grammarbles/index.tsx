import React from 'react';
import { useNavigate } from 'react-router-dom';
import LoggedOutPrompt from '~/components/LoggedOutPrompt';
import { useKeyContext } from '~/contexts';
import GlassMarble from '~/containers/Home/GrammarGameModal/Marble/GlassMarble';
import Grammarbles from '~/containers/Home/GrammarGameModal';

// /grammarbles: Grammarbles' own page (Mikey 10-07: it was a modal, and the
// games need the room). Leaving goes back to Home.
export default function GrammarblesPage() {
  const userId = useKeyContext((v) => v.myState.userId);
  const navigate = useNavigate();
  if (!userId) {
    return (
      <LoggedOutPrompt
        badge={<GlassMarble letter="S" size={72} />}
        title="Grammar, but with bosses"
        body="Get English sentences right to roll your marble through ten worlds. A boss is waiting in every fort and castle. Make a free account to play."
        buttonLabel="Sign up or log in"
      />
    );
  }
  return <Grammarbles onHide={() => navigate('/')} />;
}
