import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { CELEBRATION_MS } from './karmaUpgradeCelebration';

// The transient "✨ Upgraded to Level X!" badge (Wave 2, 12-09). It sits in
// the card's status-pill slot (ItemPanel header or MaxLevelItemInfo).
export const celebrationBadgeClass = css`
  position: relative;
  z-index: 3;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  padding: 0.45rem 1.15rem;
  border-radius: 9999px;
  border: 1px solid #fcd34d;
  background: linear-gradient(180deg, #fffbeb, #fef3c7);
  color: #92400e;
  font-size: 1.3rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  white-space: nowrap;
  box-shadow:
    0 6px 18px rgba(245, 158, 11, 0.28),
    0 1px 2px rgba(15, 23, 42, 0.08);
  pointer-events: none;
  animation: karmaPill ${CELEBRATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1) both;
  @keyframes karmaPill {
    0% {
      opacity: 0;
      transform: translateY(6px) scale(0.85);
    }
    14% {
      opacity: 1;
      transform: translateY(0) scale(1.06);
    }
    24% {
      transform: scale(1);
    }
    82% {
      opacity: 1;
      transform: translateY(0);
    }
    100% {
      opacity: 0;
      transform: translateY(-4px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.2rem;
  }
`;
