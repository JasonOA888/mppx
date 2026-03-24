# Session Primitive Coverage Checklist

This document maps the session normative checklist to executable tests in `src/tempo/**`.

## Coverage Gate

- Branch/line/function/statement coverage for `src/tempo/**` is enforced at `>= 90%` via [`vitest.config.ts`](../vitest.config.ts) and CI `pnpm run test:session`.

## Normative Mapping

- [x] Open flow validates on-chain channel identity and recipient/token binding (`src/tempo/server/Session.test.ts`, `src/tempo/session/Chain.test.ts`).
- [x] Voucher flow is monotonic and rejects replay/non-increasing cumulative amounts (`src/tempo/server/Session.test.ts`).
- [x] Voucher flow rejects invalid signatures, forged payloads, and stale leaked vouchers (`src/tempo/server/Session.test.ts`).
- [x] Session path accepts EIP-2098 compact signatures and rejects malformed compact signatures (`src/tempo/server/Session.test.ts`).
- [x] Session path rejects high-s malleable signatures (`src/tempo/server/Session.test.ts`).
- [x] Delegated signer (`authorizedSigner`) is honored end-to-end for open/voucher/close (`src/tempo/server/Session.test.ts`).
- [x] topUp only updates deposit when on-chain increase is proven (`src/tempo/server/Session.test.ts`, `src/tempo/session/Chain.test.ts`).
- [x] Close enforces `max(spent, settledOnChain)` floor and on-chain finalization rules (`src/tempo/server/Session.test.ts`).
- [x] Force-close / close-requested channels are rejected in cached and refreshed paths (`src/tempo/server/Session.test.ts`).
- [x] Unknown fields are forward-compatible in credential/challenge/receipt parsing paths (`src/tempo/server/Session.test.ts`).
- [x] Error responses must not include `Payment-Receipt` (`src/tempo/server/Session.test.ts`).
- [x] Decimals=18 conversion behavior is validated for session request transforms (`src/tempo/server/Session.test.ts`).
- [x] Idempotency semantics are explicit for repeated open/voucher/close sequences (`src/tempo/server/Session.test.ts`).
- [x] Session-level concurrency preserves linearizable monotonic state (`src/tempo/server/Session.test.ts`).
- [x] Differential checks compare off-chain store state and on-chain state after each lifecycle action (`src/tempo/session/Chain.test.ts`).
- [x] Durability crash-point tests verify recovery after write failures/partial persistence (`src/tempo/server/Session.test.ts`).
- [x] SSE e2e loop covers `open -> stream -> need-voucher -> resume -> close` (`src/tempo/server/Session.test.ts`).

## Localnet-Only Suites

- Heavy on-chain suites use `describe.runIf(isLocalnet)` in:
  - `src/tempo/session/Chain.test.ts`
  - `src/tempo/server/Session.test.ts`
  - `src/tempo/client/Session.test.ts`
