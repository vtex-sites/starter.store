// TEMPORARIO: compara o IP do cliente por hops (antigo) e por faixas de proxy (novo).
import { gql } from "@generated";

export const mutation = gql(`
  mutation DebugClientIpMutation($trustedProxyHops: Int) {
    debugForwardedHeaders(trustedProxyHops: $trustedProxyHops) {
      xForwardedFor
      hops
      clientIp
      clientIpByRange
    }
  }
`);
