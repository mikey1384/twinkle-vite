export function formatCoins(value: number | string | null | undefined): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value ?? '');
  return Math.round(num).toLocaleString('en-US');
}

export function formatCompactCoins(value: number): string {
  const v = Math.round(Number(value) || 0);
  if (v >= 1_000_000) {
    const m = v / 1_000_000;
    return `${m >= 10 ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  if (v >= 10_000) {
    const k = v / 1000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return formatCoins(v);
}
