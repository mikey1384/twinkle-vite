import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';

// A flag on a mountain top: Font Awesome has no such icon, so this one is ours,
// drawn on its grid with its rounded corners. Used by name, like the others.
export const twMissionPeak = {
  prefix: 'fas',
  iconName: 'mission-peak',
  icon: [
    576,
    512,
    [],
    '',
    'M188 20C188 9 197 0 208 0c8.3 0 15.5 5 18.5 12.3c49.5-11 67.5-8 93.0 2c18.0 6 33.0 7 46.5 3.5c7.5-3 15.5 2.5 15.5 10.5V112c0 5-3 9.5-7.7 11.3c-30.0 8-52.5 6-78.0-2.3c-24.0-8-45.0-10-61.5-7.5V200H188zM235.4 191.6L322 312l39-55c7-10 18.5-16 31-16s24 6 31 16L567.6 429.5c5.5 8.9 8.4 19 8.4 29.4C576 488.3 552.3 512 522.9 512H53.1C23.7 512 0 488.3 0 458.9c0-10.4 2.9-20.5 8.4-29.4L180.6 191.6C186.5 182 196.8 176 208 176s21.5 6 27.4 15.6z'
  ]
} as unknown as IconDefinition;
