// A denied destination is still the requested URL. Never hydrate a different
// conversation beneath that URL, or retain a cached thread across revocation.
export function unavailableChat(channelId: number, pathId: number | string) {
  return {
    channelId,
    newState: { pathId: Number(pathId), channelUnavailable: true, loaded: false }
  };
}

export function isChatUnavailable(error: unknown) {
  return (error as { code?: string } | null)?.code === 'chat_channel_unavailable';
}
