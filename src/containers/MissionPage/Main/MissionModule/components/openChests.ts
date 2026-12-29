// Chests being opened right now. The mission pages ask before they refresh a
// mission's status, so coming back from another tab can't close one early.
const open = new Set<number>();
export const chestIsOpen = (missionId: number) => open.has(Number(missionId));
export const markChest = (missionId: number, isOpen: boolean) => {
  if (isOpen) open.add(Number(missionId));
  else open.delete(Number(missionId));
};
