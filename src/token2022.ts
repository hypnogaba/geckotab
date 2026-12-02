/**
 * Token-2022 mint extensions that can hurt a holder. Read from the mint account on the
 * Solana RPC (free, no CoinGecko budget). A failed read returns no risks, and the
 * verdict then relies on the other facts as before.
 */
import { rpc } from "./pay/solanapay";

export const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

export type MintRisk =
  | { kind: "delegate" } // a permanent delegate can move or burn anyone's tokens
  | { kind: "hook" } // custom program runs on every transfer and can block sells
  | { kind: "nontransfer" } // tokens cannot be sent at all
  | { kind: "frozen_default" } // new holders start frozen
  | { kind: "paused" } // transfers are paused right now
  | { kind: "fee"; pct: number }; // part of every transfer goes to the creator

type Ext = { extension?: string; state?: any };

/** Pure: risky extensions in a jsonParsed mint account. */
export function riskyExtensions(account: { owner?: string; data?: any } | null | undefined): MintRisk[] {
  if (!account || account.owner !== TOKEN_2022) return [];
  const exts: Ext[] = account.data?.parsed?.info?.extensions ?? [];
  const out: MintRisk[] = [];
  for (const e of exts) {
    const st = e.state ?? {};
    switch (e.extension) {
      case "permanentDelegate":
        if (st.delegate) out.push({ kind: "delegate" });
        break;
      case "transferHook":
        if (st.programId) out.push({ kind: "hook" });
        break;
      case "nonTransferable":
        out.push({ kind: "nontransfer" });
        break;
      case "defaultAccountState":
        if (st.accountState === "frozen") out.push({ kind: "frozen_default" });
        break;
      case "pausableConfig":
        if (st.paused) out.push({ kind: "paused" });
        break;
      case "transferFeeConfig": {
        const bps = Number(st.newerTransferFee?.transferFeeBasisPoints ?? st.olderTransferFee?.transferFeeBasisPoints ?? 0);
        if (bps > 0) out.push({ kind: "fee", pct: bps / 100 });
        break;
      }
    }
  }
  return out;
}

export async function mintRisks(rpcUrl: string, mint: string): Promise<MintRisk[]> {
  const r = await rpc<{ value: { owner?: string; data?: any } | null }>(rpcUrl, "getAccountInfo", [mint, { encoding: "jsonParsed" }]);
  return riskyExtensions(r?.value);
}
