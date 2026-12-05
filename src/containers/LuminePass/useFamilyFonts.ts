import { useEffect } from 'react';

// V6 Fusion body type for the Family Membership and Showcase pages. Ubuntu
// (the Twinkle wordmark) is already loaded globally by index.html.
const FAMILY_FONTS_ID = 'twinkle-family-fonts';
const FAMILY_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Noto+Sans+KR:wght@400;500;700;800&display=swap';

export function useFamilyFonts() {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (document.getElementById(FAMILY_FONTS_ID)) return;
    const link = document.createElement('link');
    link.id = FAMILY_FONTS_ID;
    link.rel = 'stylesheet';
    link.href = FAMILY_FONTS_HREF;
    document.head.appendChild(link);
  }, []);
}
