import React from 'react';
import { css, cx } from '@emotion/css';
import MonsterSprite from '~/components/WordMonster/MonsterSprite';
import type { NameSealState } from './types';

// The monster a username draws, the same one its card is painted from.
const NAME_MONSTER_LEVEL = 5;

// The Name Seal on the Forge Bench: the member's name, and the beaten monster
// that stands for each letter.
export default function NameSealPanel({ seal }: { seal: NameSealState }) {
  const spelled = seal.letters.length - seal.missing.length;
  return (
    <div className={panelCls}>
      <div className="ns-card">
        <MonsterSprite
          word={seal.username.toLowerCase()}
          level={NAME_MONSTER_LEVEL}
          scale={2}
          label={`${seal.username}’s monster`}
        />
        <strong>{seal.username}</strong>
      </div>
      <div className="ns-spell">
        <div className="ns-head">
          <span>Spell your name</span>
          <span>
            {spelled} of {seal.letters.length}
          </span>
        </div>
        <p>
          {seal.made
            ? 'This name already has its card. If you change your username, the new one can have its own.'
            : `Each letter needs a level ${seal.minLevel}+ Word Battle monster you’ve beaten whose word starts with it. Numbers are free.`}
        </p>
        <ul aria-label="Your letters">
          {seal.letters.map(({ letter, word, wordLevel }, index) => (
            <li key={index} className={cx(!word && 'missing')}>
              <b>{letter ? letter.toUpperCase() : 'Any'}</b>
              {word ? (
                <MonsterSprite word={word} level={wordLevel || 1} scale={1} still />
              ) : (
                <span className="ns-empty" aria-hidden>
                  ?
                </span>
              )}
              <span className="ns-word">{word || 'not yet'}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const panelCls = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  .ns-card {
    align-self: center;
    width: 172px;
    max-width: 100%;
    padding: 10px 10px 12px;
    border-radius: 12px;
    background: #111318;
    color: #fff;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    strong {
      font-size: 16px;
      line-height: 1.25;
      max-width: 100%;
      overflow-wrap: anywhere;
      text-align: center;
    }
  }
  .ns-head {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
  }
  p {
    margin: 4px 0 10px;
    font-size: 13px;
    line-height: 1.45;
    color: #475569;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
    gap: 8px;
  }
  li {
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 6px 4px 8px;
    border: 1px solid #bfdbfe;
    border-radius: 10px;
    background: #eff6ff;
    color: #0f172a;
    b {
      font-size: 17px;
      line-height: 1.2;
    }
    &.missing {
      border: 1px dashed #cbd5e1;
      background: #fff;
      color: #64748b;
    }
  }
  .ns-empty {
    height: 64px;
    display: grid;
    place-items: center;
    font-size: 24px;
  }
  .ns-word {
    max-width: 100%;
    font-size: 12px;
    line-height: 1.3;
    text-align: center;
    overflow-wrap: anywhere;
  }
`;
