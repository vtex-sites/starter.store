import { BlockList, isIP } from "net";
import { CLOUDFRONT_RANGES_V4, CLOUDFRONT_RANGES_V6 } from "./cloudfrontRanges";

export const parseForwardedFor = (forwardedFor?: string | null) =>
  (forwardedFor ?? "")
    .split(",")
    .map((hop) => hop.trim())
    .filter(Boolean);

// Proxies em que confiamos: rede interna e CloudFront. Não contamos posições:
// o número de proxies muda por ambiente (preview 3, storeframework 4, prod 5).
const trustedProxies = new BlockList();

const addSubnets = (cidrs: string[], family: "ipv4" | "ipv6") => {
  for (const cidr of cidrs) {
    const [network, prefix] = cidr.split("/");
    trustedProxies.addSubnet(network, Number(prefix), family);
  }
};

addSubnets(
  [
    "10.0.0.0/8",
    "172.16.0.0/12",
    "192.168.0.0/16",
    "127.0.0.0/8",
    "169.254.0.0/16",
    "100.64.0.0/10",
  ],
  "ipv4",
);
addSubnets(["::1/128", "fc00::/7", "fe80::/10"], "ipv6");
addSubnets(CLOUDFRONT_RANGES_V4, "ipv4");
addSubnets(CLOUDFRONT_RANGES_V6, "ipv6");

const isTrustedProxy = (ip: string) =>
  trustedProxies.check(ip, isIP(ip) === 6 ? "ipv6" : "ipv4");

/**
 * IP do cliente a partir do X-Forwarded-For.
 *
 * Lê da direita para a esquerda e pula os proxies confiáveis. O primeiro IP que
 * sobra é o cliente. O que está à esquerda dele pode ter sido forjado e nunca é lido.
 *
 * Devolve undefined quando não há IP de cliente válido: header vazio, só proxies,
 * ou uma entrada que não é IP (aí nada à esquerda é confiável). O chamador deve
 * então NÃO enviar X-Forwarded-For.
 *
 * Limite: um cliente com IP privado ou do CloudFront seria pulado como se fosse
 * proxy. A Internet pública não entrega esses IPs ao CloudFront, então não deve ocorrer.
 */
export const getClientIp = (forwardedFor?: string | null) => {
  const hops = parseForwardedFor(forwardedFor);

  for (let i = hops.length - 1; i >= 0; i--) {
    const hop = hops[i];

    if (!isIP(hop)) return undefined;
    if (isTrustedProxy(hop)) continue;

    return hop;
  }

  return undefined;
};

// Só para a mutation de teste comparar com o método antigo. Não usar em código novo.
export const TRUSTED_PROXY_HOPS = 4;

export const getClientIpByHops = (
  forwardedFor?: string | null,
  trustedProxyHops = TRUSTED_PROXY_HOPS,
) => {
  if (!forwardedFor) return undefined;

  const hops = parseForwardedFor(forwardedFor);
  const candidate = hops[hops.length - 1 - trustedProxyHops];

  return candidate && isIP(candidate) ? candidate : undefined;
};
