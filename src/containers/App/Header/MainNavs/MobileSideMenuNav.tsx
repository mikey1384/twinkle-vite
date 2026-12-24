import React from 'react';
import TabIcon from './TabIcon';
import { Color, desktopMinWidth, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';

export default function MobileSideMenuNav({
  alert,
  onClick
}: {
  alert: boolean;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`mobile ${css`
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
        touch-action: manipulation;
        .chat {
          color: ${Color.lightGray()};
        }
        nav {
          text-decoration: none;
          font-weight: bold;
          color: ${Color.lightGray()};
          align-items: center;
          line-height: 1;
        }
        > nav.active {
          color: ${Color.darkGray()}!important;
          > svg {
            color: ${Color.darkGray()}!important;
          }
        }
        @media (min-width: ${desktopMinWidth}) {
          &:hover {
            > nav {
              > svg {
                color: ${Color.darkGray()};
              }
              color: ${Color.darkGray()};
            }
          }
        }
        @media (max-width: ${mobileMaxWidth}) {
          /* fixed anchor at the left end of the bottom bar (never scrolls) */
          width: auto;
          flex-shrink: 0;
          justify-content: center;
          font-size: 3rem;
          nav {
            .nav-label {
              display: none;
            }
          }
          > nav.active {
            > svg {
              color: ${Color.darkGray()};
            }
          }
        }
      `}`}
    >
      <nav
        style={{
          display: 'flex',
          alignItems: 'center'
        }}
      >
        <TabIcon icon="bars" dot={!!alert} />
      </nav>
    </div>
  );
}
