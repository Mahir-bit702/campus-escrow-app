/**
 * Fill these in once `sui client publish` gives you a package ID.
 * Everything else in the app reads from here — this is the only file
 * you should need to touch when you redeploy the contract.
 */

// The published campus_escrow package ID, e.g. "0xabc123...".
export const PACKAGE_ID = '0xe9e891b32c1881238166a7829efa5d944e8b17b1b2df391b017da5779b000638';

export const MODULE_NAME = 'escrow';

// The Sui system Clock object — this address is fixed on every network.
export const CLOCK_OBJECT_ID = '0x6';

/**
 * Coin type the escrow is denominated in. Defaults to native SUI so the
 * demo works with nothing but testnet faucet funds. Swap this for a real
 * testnet stablecoin's type (e.g. a USDC test-coin's `0xPKG::usdc::USDC`)
 * once your team has one minted — see the note in `ptb.ts` for what else
 * changes when you do.
 */
export const COIN_TYPE = '0x2::sui::SUI';

// 1 SUI = 1_000_000_000 MIST. If you switch COIN_TYPE to a coin with
// different decimals, update this to match.
export const COIN_DECIMALS = 9;

export function targetFn(fnName: string) {
  return `${PACKAGE_ID}::${MODULE_NAME}::${fnName}` as const;
}

export function eventType(eventName: string) {
  return `${PACKAGE_ID}::${MODULE_NAME}::${eventName}` as const;
}
