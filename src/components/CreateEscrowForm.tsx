import { useState } from 'react';
import { useCurrentAccount } from '@mysten/dapp-kit-react';
import { buildCreateEscrowTx } from '../lib/ptb';
import { toSmallestUnit } from '../lib/format';
import { useExecuteTransaction, useSponsoredExecuteTransaction } from '../lib/executeTx';
import { sponsorshipAvailable } from '../lib/sponsor';

const DEADLINE_OPTIONS = [
  { label: '3 days', ms: 3 * 24 * 60 * 60 * 1000 },
  { label: '7 days', ms: 7 * 24 * 60 * 60 * 1000 },
  { label: '14 days', ms: 14 * 24 * 60 * 60 * 1000 },
];

export function CreateEscrowForm() {
  const account = useCurrentAccount();
  const [item, setItem] = useState('');
  const [amount, setAmount] = useState('');
  const [seller, setSeller] = useState('');
  const [deadlineOption, setDeadlineOption] = useState(DEADLINE_OPTIONS[1].ms);
  const [useSponsor, setUseSponsor] = useState(sponsorshipAvailable());

  const normal = useExecuteTransaction();
  const sponsored = useSponsoredExecuteTransaction();
  const execute = useSponsor ? sponsored : normal;

  const canSubmit = item.trim() && amount.trim() && seller.trim().startsWith('0x') && account;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !account) return;

    const tx = buildCreateEscrowTx({
      amountInSmallestUnit: toSmallestUnit(amount),
      sellerAddress: seller.trim(),
      itemDescription: item.trim(),
      deadlineMs: BigInt(Date.now() + deadlineOption),
    });

    const onSuccess = () => {
      setItem('');
      setAmount('');
      setSeller('');
    };

    if (useSponsor) {
      sponsored.mutate({ transaction: tx, sender: account.address }, { onSuccess });
    } else {
      normal.mutate(tx, { onSuccess });
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-surface p-5 flex flex-col gap-4">
      <div>
        <h2 className="font-display text-lg text-paper">Lock a payment</h2>
        <p className="text-sm text-muted mt-0.5">
          Funds stay locked until you confirm receipt — the seller can't touch them early.
        </p>
      </div>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="text-muted">What are you buying</span>
        <input
          value={item}
          onChange={(e) => setItem(e.target.value)}
          placeholder="Used calculus textbook"
          className="rounded-lg border border-border bg-ink/40 px-3 py-2 text-paper placeholder:text-muted/60 focus:border-brass outline-none"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-muted">Amount (SUI)</span>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            placeholder="25"
            className="rounded-lg border border-border bg-ink/40 px-3 py-2 text-paper placeholder:text-muted/60 focus:border-brass outline-none"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-muted">Confirm by</span>
          <select
            value={deadlineOption}
            onChange={(e) => setDeadlineOption(Number(e.target.value))}
            className="rounded-lg border border-border bg-ink/40 px-3 py-2 text-paper focus:border-brass outline-none"
          >
            {DEADLINE_OPTIONS.map((opt) => (
              <option key={opt.ms} value={opt.ms}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="text-muted">Seller's address</span>
        <input
          value={seller}
          onChange={(e) => setSeller(e.target.value)}
          placeholder="0x..."
          className="rounded-lg border border-border bg-ink/40 px-3 py-2 font-mono text-sm text-paper placeholder:text-muted/60 focus:border-brass outline-none"
        />
      </label>

      {sponsorshipAvailable() && (
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={useSponsor}
            onChange={(e) => setUseSponsor(e.target.checked)}
            className="accent-brass"
          />
          Cover my gas fee (sponsored transaction)
        </label>
      )}

      {execute.isError && <p className="text-xs text-rust">{(execute.error as Error).message}</p>}
      {execute.isSuccess && <p className="text-xs text-sage">Locked. Check "My escrows" below.</p>}

      <button
        type="submit"
        disabled={!canSubmit || execute.isPending}
        className="rounded-lg bg-brass px-4 py-2.5 text-sm font-semibold text-ink hover:brightness-110 disabled:opacity-40 transition"
      >
        {!account
          ? 'Connect a wallet first'
          : execute.isPending
            ? 'Locking funds…'
            : '🔒 Lock payment'}
      </button>
    </form>
  );
}
