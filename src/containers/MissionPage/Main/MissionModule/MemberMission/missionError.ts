// The server answers with a sentence for members or with a code for us, like
// "mission_hidden". Only the sentence is ever shown.
export function missionError(error: any, fallback: string): string {
  if (error?.isTransportError) return fallback;
  const message = String(error?.message || '');
  if (message === 'mission_hidden') return 'This mission is closed right now.';
  return !message || /^[a-z0-9]+(_[a-z0-9]+)*$/i.test(message) ? fallback : message;
}
