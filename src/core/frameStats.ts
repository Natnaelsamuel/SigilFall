export function frameStats(times: readonly number[]) {
  if (!times.length) return { fps: 0, p95: 0, worst: 0, hitches: 0 };
  const sorted = times.slice().sort((a, b) => a - b);
  return {
    fps: 1000 * times.length / times.reduce((total, ms) => total + ms, 0),
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
    worst: sorted[sorted.length - 1],
    hitches: times.filter(ms => ms > 33.4).length,
  };
}
