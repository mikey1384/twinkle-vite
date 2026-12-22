import { Color } from '~/constants/css';

// Shared emerald accent tokens for Player Chat headers and sidebar rows
// (distinct from Lumine Studio's indigo #4f46e5).
export const PLAYER_CHAT_TOKENS = {
  accent: Color.emerald(),
  rowTint: 'rgba(236, 253, 245, 0.6)',
  rowHoverTint: 'rgba(209, 250, 229, 0.72)',
  rowSelectedTint: '#d1fae5',
  thumbBorder: Color.emerald(0.28),
  pillBg: '#ecfdf5',
  pillBorder: '#a7f3d0',
  pillText: '#047857'
} as const;
