import React, { useState } from 'react';
import FilterBar from '~/components/FilterBar';
import XPRankings from './XPRankings';
import League from './League';
import WordBattleRankings from '~/components/WordBattleRankings';
import { useChatContext } from '~/contexts';

export default function BottomMenu({
  rank,
  allRanks,
  twinkleXP,
  userId
}: {
  rank: number | null;
  allRanks: any[];
  twinkleXP: number;
  userId: number;
}) {
  const currentMonth = useChatContext((v) => v.state.currentMonth);
  const currentYear = useChatContext((v) => v.state.currentYear);
  const [selected, setSelected] = useState('league');
  return (
    <div style={{ height: '50%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <FilterBar
        style={{ fontSize: '1.5rem', height: '4rem', marginBottom: 0 }}
      >
        <nav
          onClick={() => setSelected('league')}
          className={selected === 'league' ? 'active' : ''}
        >
          {currentYear} League
        </nav>
        <nav
          onClick={() => setSelected('xp')}
          className={selected === 'xp' ? 'active' : ''}
        >
          XP
        </nav>
        <nav
          onClick={() => setSelected('battles')}
          className={selected === 'battles' ? 'active' : ''}
        >
          Battles
        </nav>
      </FilterBar>
      <div
        style={{
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
          height: 'calc(100% - 4rem)'
        }}
      >
        {selected === 'battles' ? (
          <WordBattleRankings style={{ padding: '1rem' }} />
        ) : selected === 'xp' ? (
          <XPRankings
            userId={userId}
            rank={rank}
            twinkleXP={twinkleXP}
            allRanks={allRanks}
          />
        ) : (
          <League currentMonth={currentMonth} currentYear={currentYear} />
        )}
      </div>
    </div>
  );
}
