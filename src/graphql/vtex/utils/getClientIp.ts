import { isIP } from "net";

// Confirmar o valor com a VTEX antes de publicar. Use o hops-collector para medir.
export const TRUSTED_PROXY_HOPS = 1;

export const parseForwardedFor = (forwardedFor?: string | null) =>
  (forwardedFor ?? "")
    .split(",")
    .map((hop) => hop.trim())
    .filter(Boolean);

export const getClientIp = (
  forwardedFor?: string | null,
  trustedProxyHops = TRUSTED_PROXY_HOPS
) => {
  if (!forwardedFor) return undefined;

  const hops = parseForwardedFor(forwardedFor);
  const candidate = hops[hops.length - 1 - trustedProxyHops];

  return candidate && isIP(candidate) ? candidate : undefined;
};
