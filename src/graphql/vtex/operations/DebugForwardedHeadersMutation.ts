// TEMPORARIO: operação persistida para chamar o resolver de teste em produção.
// Em produção o servidor só aceita operações conhecidas; em `yarn dev` aceita query livre.
import { gql } from "@generated";

export const mutation = gql(`
  mutation DebugForwardedHeadersMutation($note: String, $trustedProxyHops: Int) {
    debugForwardedHeaders(note: $note, trustedProxyHops: $trustedProxyHops) {
      xForwardedFor
      hops
      trustedProxyHops
      clientIp
      forwarded
    }
  }
`);
