// What one viewer was served about other people (their friend button state,
// emails shown only to members) must not outlive that viewer's session: on a
// shared classroom computer the next account would see it. Drops it from every
// stored profile, and the Users page list (it reloads for whoever is signed in).
export function withoutViewerData(state: any, keepUserId?: number) {
  const userObj: Record<string, any> = {};
  for (const [id, user] of Object.entries(state.userObj || {})) {
    if (!user || typeof user !== 'object') {
      userObj[id] = user;
      continue;
    }
    // what the last viewer knew about them: gone from the next viewer's own
    // entry too. A hover card asks again without profileAppearanceLoadedAt.
    const {
      knownAs: _knownAs,
      identityMarks: _identityMarks,
      canOpenFriendshipCard: _canOpenFriendshipCard,
      profileAppearanceLoadedAt: _profileAppearanceLoadedAt,
      ...known
    } = user as Record<string, any>;
    if (Number(id) === keepUserId) {
      userObj[id] = { ...known, loaded: false };
      continue;
    }
    const {
      friendStatus: _friendStatus,
      email: _email,
      verifiedEmail: _verifiedEmail,
      // members only: a visitor's answers never carry it
      realName: _realName,
      limitedAccountKind: _limitedAccountKind,
      lockedFeatures: _lockedFeatures,
      lockedChapters: _lockedChapters,
      nextMission: _nextMission,
      ownerChatPathId: _ownerChatPathId,
      aiCardsOpen: _aiCardsOpen,
      ...rest
    } = known;
    // reloaded for the next viewer (a profile page refetches only when not loaded)
    userObj[id] = { ...rest, loaded: false };
  }
  return {
    userObj,
    profiles: [],
    profilesLoaded: false,
    searchedProfiles: [],
    searchedProfilesFor: ''
  };
}
