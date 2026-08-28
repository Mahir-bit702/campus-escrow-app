import { COIN_DECIMALS } from './constants';

export function toSmallestUnit(displayAmount: string): bigint {
  const [whole, frac = ''] = displayAmount.trim().split('.');
  const paddedFrac = (frac + '0'.repeat(COIN_DECIMALS)).slice(0, COIN_DECIMALS);
  return BigInt(whole || '0') * 10n ** BigInt(COIN_DECIMALS) + BigInt(paddedFrac || '0');
}

export function formatAmount(smallestUnit: bigint | number | string): string {
  const value = BigInt(smallestUnit);
  const base = 10n ** BigInt(COIN_DECIMALS);
  const whole = value / base;
  const frac = (value % base).toString().padStart(COIN_DECIMALS, '0').slice(0, 2);
  return `${whole}.${frac}`;
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/** Returns a compact "2d 4h left" / "expired" style string. */
export function formatCountdown(deadlineMs: bigint | number, nowMs: number): string {
  const remaining = Number(deadlineMs) - nowMs;
  if (remaining <= 0) return 'expired';

  const minutes = Math.floor(remaining / 60_000);
  const days = Math.floor(minutes / (60 * 24));
  const hours = Math.floor((minutes % (60 * 24)) / 60);
  const mins = minutes % 60;

  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(mins, 0)}m left`;
}

/** 0 -> 1 fraction of the escrow's lifetime that has elapsed, for the lock bar. */
export function elapsedFraction(createdAtMs: number, deadlineMs: number, nowMs: number): number {
  if (deadlineMs <= createdAtMs) return 1;
  return Math.min(1, Math.max(0, (nowMs - createdAtMs) / (deadlineMs - createdAtMs)));
}
