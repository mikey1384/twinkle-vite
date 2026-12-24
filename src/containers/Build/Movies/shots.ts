// Battery in words a member knows: "½ Battery", "2 Batteries".
export function batteries(units: number, perDay?: number) {
  if (!perDay || perDay <= 0) return units.toLocaleString() + ' Energy';
  const n = Math.round((units / perDay) * 100) / 100;
  const whole = Math.floor(n);
  const part = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[
    Math.round((n - whole) * 100) / 100
  ];
  const text = part ? (whole || '') + part : String(n);
  return text + (n > 1 ? ' Batteries' : ' Battery');
}
export const shotsIn = (units: number, shotUnits: number) =>
  Math.floor(units / shotUnits);
export const shotCount = (n: number) => n + (n === 1 ? ' shot' : ' shots');

// These answers mean nothing was filmed, whatever their status.
const DEFINITE = [
  'movie_take_failed',
  'movie_review_unavailable',
  'movie_film_paused'
];
// The server may have acted: repeat the same request instead of a new one.
export function unconfirmed(err: any) {
  const status = err?.response?.status;
  return (
    !status ||
    status === 408 ||
    (status >= 500 && !DEFINITE.includes(err.response.data?.code))
  );
}
// "Too many presses" says nothing about an earlier press whose answer was
// lost, so it keeps that request. Other refusals, such as not enough Battery,
// share its status and do end it.
export const settles = (err: any) =>
  !unconfirmed(err) &&
  err.response.status !== 425 &&
  err.response.data?.code !== 'rate_limited';
