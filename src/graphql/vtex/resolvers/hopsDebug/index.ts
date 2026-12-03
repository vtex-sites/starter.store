// TEMPORARIO: resolver de teste para medir TRUSTED_PROXY_HOPS. Remover antes de publicar.
//
// Lê os headers de proxy da requisição, calcula o IP do cliente com getClientIp
// e envia os headers ao hops-collector (tools/hops-collector) via ngrok.
// Nunca envie Cookie, Authorization ou outros headers de sessão: só a lista abaixo.
import {
  getClientIp,
  getClientIpByHops,
  parseForwardedFor,
  TRUSTED_PROXY_HOPS,
} from "../../utils/getClientIp";

// URL do túnel ngrok do hops-collector. Muda a cada reinício do ngrok.
// O token vem de process.env.HOPS_COLLECTOR_TOKEN e nunca vai para o git.
const HOPS_COLLECTOR_URL = "https://2cdd-177-34-110-158.ngrok-free.app/collect";

const PROXY_HEADERS = [
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-port",
  "x-real-ip",
  "forwarded",
  "via",
  "cf-connecting-ip",
  "true-client-ip",
] as const;

type Ctx = { headers?: Record<string, string | string[] | undefined> };
type Args = { note?: string | null; trustedProxyHops?: number | null };

const debugForwardedHeaders = async (_root: unknown, args: Args, ctx: Ctx) => {
  const headers = ctx.headers ?? {};

  const captured: Record<string, string> = {};
  for (const name of PROXY_HEADERS) {
    const value = headers[name];
    if (value != null) captured[name] = String(value);
  }

  const xForwardedFor = captured["x-forwarded-for"] ?? null;
  const hops = parseForwardedFor(xForwardedFor);
  const trustedProxyHops =
    Number.isInteger(args.trustedProxyHops) &&
    Number(args.trustedProxyHops) >= 0
      ? Number(args.trustedProxyHops)
      : TRUSTED_PROXY_HOPS;
  const clientIp = getClientIpByHops(xForwardedFor, trustedProxyHops) ?? null;
  const clientIpByRange = getClientIp(xForwardedFor) ?? null;

  let forwarded = false;

  try {
    const response = await fetch(HOPS_COLLECTOR_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-collector-token": process.env.HOPS_COLLECTOR_TOKEN ?? "",
        "ngrok-skip-browser-warning": "1",
      },
      body: JSON.stringify({
        receivedAt: new Date().toISOString(),
        note: args.note ?? null,
        headers: captured,
        hops,
        trustedProxyHops,
        clientIp,
        clientIpByRange,
      }),
      signal: AbortSignal.timeout(3000),
    });
    forwarded = response.ok;
  } catch {
    forwarded = false;
  }

  return {
    xForwardedFor,
    hops,
    trustedProxyHops,
    clientIp,
    clientIpByRange,
    forwarded,
  };
};

export default { Mutation: { debugForwardedHeaders } };
