#!/usr/bin/env node
// TEMPORARIO: recebe os headers de proxy enviados pelo resolver `debugForwardedHeaders`
// e ajuda a calcular TRUSTED_PROXY_HOPS. Sem dependências. Guarda tudo em memória.
//
// Uso:
//   HOPS_COLLECTOR_TOKEN=segredo MY_IP=203.0.113.9 node tools/hops-collector/server.mjs
//   ngrok http 4010
//
// Variáveis:
//   PORT                   porta local (padrão 4010)
//   HOPS_COLLECTOR_TOKEN   token exigido no header x-collector-token (padrão: aleatório, impresso na subida)
//   MY_IP                  seu IP público. Com ele o coletor calcula TRUSTED_PROXY_HOPS.
//
// Endpoints (todos exigem o token):
//   POST /collect          o resolver envia o JSON aqui
//   GET  /entries?token=   lista as últimas 200 entradas

import { randomBytes } from "node:crypto";
import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 4010);
const TOKEN = process.env.HOPS_COLLECTOR_TOKEN || randomBytes(16).toString("hex");
const MY_IP = process.env.MY_IP?.trim() || null;
const MAX_BODY = 16 * 1024;
const MAX_ENTRIES = 200;

const entries = [];

// hops = [... valor do cliente, IP real do cliente, proxy 1, ..., proxy N]
// getClientIp lê hops[length - 1 - N], então N = length - 1 - índice do IP real.
const suggestTrustedProxyHops = (hops) => {
  if (!MY_IP) return null;
  const index = hops.lastIndexOf(MY_IP);
  return index === -1 ? null : hops.length - 1 - index;
};

const send = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body, null, 2));
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const token = req.headers["x-collector-token"] ?? url.searchParams.get("token");

  if (token !== TOKEN) return send(res, 401, { error: "unauthorized" });

  if (req.method === "POST" && url.pathname === "/collect") {
    try {
      const payload = JSON.parse(await readBody(req));
      const hops = Array.isArray(payload.hops) ? payload.hops.map(String) : [];
      const entry = {
        collectedAt: new Date().toISOString(),
        ...payload,
        hops,
        suggestedTrustedProxyHops: suggestTrustedProxyHops(hops),
      };

      entries.unshift(entry);
      entries.length = Math.min(entries.length, MAX_ENTRIES);

      console.log("\n--- nova entrada", entry.collectedAt, entry.note ? `(${entry.note})` : "");
      console.log("headers:", entry.headers);
      hops.forEach((hop, i) => console.log(`  hop[${i}] = ${hop}${hop === MY_IP ? "   <- seu IP" : ""}`));
      console.log(
        entry.suggestedTrustedProxyHops === null
          ? MY_IP
            ? `TRUSTED_PROXY_HOPS: ${MY_IP} não apareceu no X-Forwarded-For`
            : "TRUSTED_PROXY_HOPS: defina MY_IP para calcular"
          : `TRUSTED_PROXY_HOPS sugerido: ${entry.suggestedTrustedProxyHops}`
      );

      return send(res, 200, { ok: true });
    } catch (error) {
      return send(res, 400, { error: String(error?.message ?? error) });
    }
  }

  if (req.method === "GET" && url.pathname === "/entries") {
    return send(res, 200, { count: entries.length, entries });
  }

  return send(res, 404, { error: "not found" });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`hops-collector em http://127.0.0.1:${PORT}`);
  console.log(`token: ${TOKEN}`);
  console.log(`MY_IP: ${MY_IP ?? "(não definido)"}`);
});
