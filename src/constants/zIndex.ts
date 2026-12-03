// Canonical z-index layer hierarchy for twinkle-vite.
// Keep every overlay in its proper band so modals, popovers, immersive games,
// assistant windows, and toasts never invert or overflow 32-bit signed int
// (2_147_483_647).

export const Z_INDEX = {
  // Site chrome & navigation
  header: 99_999,
  mobileNav: 100_000,
  mobileNavOverlay: 100_001,
  mobileMenu: 999_999,

  // Full-screen immersive activities (Arena, Grammarbles rounds/Quest):
  // strictly ABOVE site header/nav/MobileMenu, strictly BELOW the modal stack
  // so local and global modals always open over them without portal hacks.
  fullscreenActivity: 2_000_000,
  fullscreenActivityNested: 2_001_000,

  // Canonical LIFO modal stack (normal tier)
  modalBase: 10_000_000,
  modalStep: 100,
  modalMax: 99_999_900,

  // Floating popovers, dropdowns, tooltips, and autocomplete menus (#outer-layer)
  // that may open from inside a normal modal.
  popover: 100_000_000,
  popoverElevated: 100_000_001,
  dropdown: 100_000_010,

  // Global floating notifications, assistant dock, and above-assistant modals
  socialChallengeBar: 2_147_482_000,
  assistantDock: 2_147_482_999,
  toast: 2_147_483_000,
  aboveAssistantModalBase: 2_147_483_000,
  aboveAssistantModalStep: 1,
  aboveAssistantModalMax: 2_147_483_600,
  spotlightBackdrop: 2_147_483_000,
  spotlightRing: 2_147_483_001,
  spotlightBanner: 2_147_483_002,
  assistantDockCompactActive: 2_147_483_003,

  // Fatal chunk-load recovery screen (32-bit signed int max)
  fatalRecoveryOverlay: 2_147_483_647
} as const;
