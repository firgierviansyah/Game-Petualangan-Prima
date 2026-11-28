export const isPrime = (n: number): boolean => {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
  return true;
};

export const factorize = (n: number): number[] => {
  const r: number[] = [];
  let m = n;
  for (let p = 2; p * p <= m; p++) while (m % p === 0) { r.push(p); m = m / p; }
  if (m > 1) r.push(m);
  return r;
};

export const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
export function pick<T>(a: T[]): T { return a[Math.floor(Math.random() * a.length)]; }
export function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
