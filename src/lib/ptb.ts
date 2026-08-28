import { Transaction } from '@mysten/sui/transactions';
import { CLOCK_OBJECT_ID, COIN_TYPE, targetFn } from './constants';

/**
 * Buyer creates and locks an escrow.
 *
 * `amountInSmallestUnit` must already be scaled for the coin's decimals
 * (e.g. 1 SUI -> 1_000_000_000). This splits the payment straight off the
 * connected account's gas coin, which only works because COIN_TYPE
 * defaults to native SUI (see constants.ts). If you switch to a real
 * stablecoin, replace the `splitCoins(tx.gas, ...)` line below with a
 * reference to an owned Coin<T> object instead — e.g.
 * `tx.object(theirUsdcCoinObjectId)` — merging multiple coins first if the
 * exact amount spans more than one.
 */
export function buildCreateEscrowTx(input: {
  amountInSmallestUnit: bigint;
  sellerAddress: string;
  itemDescription: string;
  deadlineMs: bigint;
}) {
  const tx = new Transaction();
  const [payment] = tx.splitCoins(tx.gas, [tx.pure.u64(input.amountInSmallestUnit)]);

  tx.moveCall({
    target: targetFn('create_escrow'),
    typeArguments: [COIN_TYPE],
    arguments: [
      payment,
      tx.pure.address(input.sellerAddress),
      tx.pure.string(input.itemDescription),
      tx.pure.u64(input.deadlineMs),
      tx.object(CLOCK_OBJECT_ID),
    ],
  });

  return tx;
}

/** Buyer confirms the item arrived — releases funds to the seller. */
export function buildConfirmReceiptTx(escrowObjectId: string) {
  const tx = new Transaction();
  tx.moveCall({
    target: targetFn('confirm_receipt'),
    typeArguments: [COIN_TYPE],
    arguments: [tx.object(escrowObjectId)],
  });
  return tx;
}

/** Seller voluntarily refunds the buyer. */
export function buildRefundBuyerTx(escrowObjectId: string) {
  const tx = new Transaction();
  tx.moveCall({
    target: targetFn('refund_buyer'),
    typeArguments: [COIN_TYPE],
    arguments: [tx.object(escrowObjectId)],
  });
  return tx;
}

/** Seller claims the funds after the buyer went silent past the deadline. */
export function buildClaimTimeoutTx(escrowObjectId: string) {
  const tx = new Transaction();
  tx.moveCall({
    target: targetFn('claim_timeout'),
    typeArguments: [COIN_TYPE],
    arguments: [tx.object(escrowObjectId), tx.object(CLOCK_OBJECT_ID)],
  });
  return tx;
}
