import { useCurrentAccount } from '@mysten/dapp-kit-react';
import { useMyEscrows } from '../lib/useEscrows';
import { EscrowCard } from './EscrowCard';

export function MyEscrows() {
  const account = useCurrentAccount();
  const { data: escrows, isLoading } = useMyEscrows(account?.address);

  if (!account) {
    return <p className="text-sm text-muted">Connect a wallet to see escrows involving you.</p>;
  }

  if (isLoading) {
    return <p className="text-sm text-muted">Loading escrows…</p>;
  }

  if (!escrows || escrows.length === 0) {
    return (
      <p className="text-sm text-muted">
        No open escrows yet. Lock a payment above, or share your address with a buyer.
      </p>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {escrows.map((escrow) => (
        <EscrowCard key={escrow.escrowId} escrow={escrow} />
      ))}
    </div>
  );
}
