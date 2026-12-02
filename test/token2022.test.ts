import { describe, expect, it } from "vitest";
import { riskyExtensions, TOKEN_2022 } from "../src/token2022";

const acc = (extensions: unknown[], owner = TOKEN_2022) => ({ owner, data: { parsed: { info: { extensions } } } });

describe("riskyExtensions", () => {
  it("classic SPL mint has no extensions", () => expect(riskyExtensions(acc([], "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"))).toEqual([]));
  it("missing account", () => expect(riskyExtensions(null)).toEqual([]));
  it("permanent delegate set", () =>
    expect(riskyExtensions(acc([{ extension: "permanentDelegate", state: { delegate: "Abc" } }]))).toEqual([{ kind: "delegate" }]));
  it("permanent delegate cleared is fine", () =>
    expect(riskyExtensions(acc([{ extension: "permanentDelegate", state: { delegate: null } }]))).toEqual([]));
  it("transfer fee in percent", () =>
    expect(
      riskyExtensions(acc([{ extension: "transferFeeConfig", state: { newerTransferFee: { transferFeeBasisPoints: 250 } } }])),
    ).toEqual([{ kind: "fee", pct: 2.5 }]));
  it("harmless extensions are ignored", () =>
    expect(riskyExtensions(acc([{ extension: "metadataPointer", state: {} }, { extension: "tokenMetadata", state: {} }]))).toEqual([]));
  it("hook, non-transferable, frozen default, paused", () =>
    expect(
      riskyExtensions(
        acc([
          { extension: "transferHook", state: { programId: "Hook111" } },
          { extension: "nonTransferable" },
          { extension: "defaultAccountState", state: { accountState: "frozen" } },
          { extension: "pausableConfig", state: { paused: true } },
        ]),
      ).map((r) => r.kind),
    ).toEqual(["hook", "nontransfer", "frozen_default", "paused"]));
});
