import { useQuery } from '@tanstack/react-query';
import { useCurrentClient } from '@mysten/dapp-kit-react';
import { eventType } from './constants';

export type EscrowRole = 'buyer' | 'seller';

export type EscrowSummary = {
  escrowId: string;
  buyer: string;
  seller: string;
  item: string;
  amount: string;
  deadlineMs: number;
  createdAtMs: number;
  role: EscrowRole;
};

/**
 * There's no backend indexer here — for a week-long hackathon build,
 * reading the module's own events straight from a full node is the
 * pragmatic way to reconstruct "escrows involving me". It's fine for a
 * demo; a real deployment would want a proper indexer (see the Sui
 * indexer example in the trading examples repo) so this doesn't have to
 * repaginate every event on every load.
 */
export function useMyEscrows(address: string | undefined) {
  const client = useCurrentClient();

  return useQuery({
    queryKey: ['my-escrows', address],
    enabled: Boolean(address),
    refetchInterval: 15_000,
    queryFn: async (): Promise<EscrowSummary[]> => {
      const [created, released] = await Promise.all([
        client.listEvents({
          filter: { eventType: eventType('EscrowCreated') },
          order: 'descending',
          limit: 50,
        }),
        client.listEvents({
          filter: { eventType: eventType('EscrowReleased') },
          order: 'descending',
          limit: 50,
        }),
      ]);

      const releasedIds = new Set(
        released.events.map((e) => (e.json as { escrow_id: string }).escrow_id),
      );

      return created.events
        .map((e) => e.json as {
          escrow_id: string;
          buyer: string;
          seller: string;
          item: string;
          amount: string;
          deadline_ms: string;
        })
        .filter((e) => !releasedIds.has(e.escrow_id))
        .filter((e) => e.buyer === address || e.seller === address)
        .map((e, i) => ({
          escrowId: e.escrow_id,
          buyer: e.buyer,
          seller: e.seller,
          item: e.item,
          amount: e.amount,
          deadlineMs: Number(e.deadline_ms),
          // The event itself doesn't carry a creation timestamp; checkpoint
          // time would need `include: { checkpoint: true }` on the query.
          // Falling back to "now minus a nominal week" only affects the
          // cosmetic progress bar, never the real on-chain deadline check.
          createdAtMs: Date.now() - 7 * 24 * 60 * 60 * 1000 + i,
          role: (e.buyer === address ? 'buyer' : 'seller') as EscrowRole,
        }));
    },
  });
}
