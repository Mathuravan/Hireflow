/**
 * Reads TRUST_PROXY_HOPS: how many reverse proxies sit in front of the API.
 * Returns 0 when unset (feature off, the safe default), a whole number 1 to 10 when valid, or null when the value is invalid.
 * Setting this wrongly lets clients spoof their IP address, so it is OFF unless you set it deliberately.
 */
export function parseTrustProxyHops(value: string | undefined): number | null {
  if (value === undefined || value.trim() === '') return 0;
  const n = Number(value.trim());
  return Number.isInteger(n) && n >= 0 && n <= 10 ? n : null;
}
