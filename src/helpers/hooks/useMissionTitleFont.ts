import { useEffect } from 'react';
import titleFont from '~/assets/missions/bangers.ttf';

export const missionTitleFamily = 'MissionTitle, Impact, sans-serif';

let asked = false;
export function useMissionTitleFont() {
  useEffect(() => {
    if (asked) return;
    asked = true;
    const face = new FontFace('MissionTitle', `url(${titleFont})`);
    document.fonts.add(face);
    void face.load().catch(() => undefined);
  }, []);
}
