// Build Studio shows a project's team chat (its Main room) outside the Chat
// page. Each panel on screen is kept here so a Lumine reply the owner watched finish
// there counts as seen instead of lighting an unread dot.
const panelsByChannelId = new Map<number, Set<HTMLElement>>();

export function trackTeamChatPanel(channelId: number, panel: HTMLElement) {
  const panels = panelsByChannelId.get(channelId) || new Set<HTMLElement>();
  panels.add(panel);
  panelsByChannelId.set(channelId, panels);
  return () => {
    panels.delete(panel);
    if (panels.size === 0) panelsByChannelId.delete(channelId);
  };
}

// A panel that was just folded away (a closed phone drawer) isn't being watched.
export function teamChatPanelIsShown(channelId: number) {
  return [...(panelsByChannelId.get(Number(channelId)) || [])].some(
    (panel) => panel.getClientRects().length > 0
  );
}
