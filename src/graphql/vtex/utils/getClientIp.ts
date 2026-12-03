import { isIP } from "net";

// Medido no preview (sfj-47b66e9--newstore.preview.vtex.app): 3 proxies depois do IP do cliente.
// Medir de novo em produção antes de publicar: a cadeia pode ser diferente.
export const TRUSTED_PROXY_HOPS = 3;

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
