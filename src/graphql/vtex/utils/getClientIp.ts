import { isIP } from "net";

// Medido em storeframework.vtex.app (24 amostras): 4 proxies depois do IP do cliente.
// O preview do starter (sfj-*.preview.vtex.app) tem 3. Medir de novo em outro domínio antes de usar.
export const TRUSTED_PROXY_HOPS = 4;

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
