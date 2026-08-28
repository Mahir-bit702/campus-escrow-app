import { useEffect, useState } from 'react';
import type { EscrowSummary } from '../lib/useEscrows';
import { formatAmount, formatCountdown, elapsedFraction, shortAddress } from '../lib/format';
import { buildConfirmReceiptTx, buildRefundBuyerTx, buildClaimTimeoutTx } from '../lib/ptb';
import { useExecuteTransaction } from '../lib/executeTx';

export function EscrowCard({ escrow }: { escrow: EscrowSummary }) {
  const [now, setNow] = useState(Date.now());
  const execute = useExecuteTransaction();

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const isExpired = now >= escrow.deadlineMs;
  const fraction = elapsedFraction(escrow.createdAtMs, escrow.deadlineMs, now);
  const counterparty = escrow.role === 'buyer' ? escrow.seller : escrow.buyer;

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-lg text-paper leading-snug">{escrow.item}</p>
          <p className="text-sm text-muted mt-0.5">
            {escrow.role === 'buyer' ? 'Selling to you' : 'You are selling to'}{' '}
            <span className="text-paper/80">{shortAddress(counterparty)}</span>
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
            escrow.role === 'buyer'
              ? 'bg-brass/15 text-brass'
              : 'bg-sage/15 text-sage'
          }`}
        >
          {escrow.role === 'buyer' ? 'Buying' : 'Selling'}
        </span>
      </div>

      <p className="font-display text-2xl text-paper">{formatAmount(escrow.amount)} SUI</p>

      {/* Signature element: a real countdown to the on-chain deadline, not
          a decorative progress bar — this literally is the contract state. */}
      <div>
        <div className="h-1.5 w-full rounded-full bg-black/30 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${isExpired ? 'bg-rust' : 'bg-brass'}`}
            style={{ width: `${fraction * 100}%` }}
          />
        </div>
        <p className={`mt-1.5 text-xs ${isExpired ? 'text-rust' : 'text-muted'}`}>
          {isExpired ? '🔓 deadline passed' : `🔒 ${formatCountdown(escrow.deadlineMs, now)}`}
        </p>
      </div>

      {execute.isError && (
        <p className="text-xs text-rust">{(execute.error as Error).message}</p>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        {escrow.role === 'buyer' && (
          <button
            onClick={() => execute.mutate(buildConfirmReceiptTx(escrow.escrowId))}
            disabled={execute.isPending}
            className="rounded-lg bg-brass px-3.5 py-2 text-sm font-medium text-ink hover:brightness-110 disabled:opacity-50 transition"
          >
            {execute.isPending ? 'Confirming…' : 'Confirm receipt'}
          </button>
        )}
        {escrow.role === 'seller' && (
          <>
            <button
              onClick={() => execute.mutate(buildRefundBuyerTx(escrow.escrowId))}
              disabled={execute.isPending}
              className="rounded-lg border border-border px-3.5 py-2 text-sm font-medium text-paper hover:bg-white/5 disabled:opacity-50 transition"
            >
              Refund buyer
            </button>
            <button
              onClick={() => execute.mutate(buildClaimTimeoutTx(escrow.escrowId))}
              disabled={execute.isPending || !isExpired}
              title={isExpired ? undefined : 'Available once the deadline passes'}
              className="rounded-lg bg-sage px-3.5 py-2 text-sm font-medium text-ink hover:brightness-110 disabled:opacity-40 transition"
            >
              Claim (timeout)
            </button>
          </>
        )}
      </div>
    </div>
  );
}
