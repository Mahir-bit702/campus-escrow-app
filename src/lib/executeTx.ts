import type { Transaction } from '@mysten/sui/transactions';
import { useCurrentClient, useDAppKit } from '@mysten/dapp-kit-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { requestSponsorship, submitSponsoredSignature } from './sponsor';

/**
 * Wraps dAppKit.signAndExecuteTransaction and unwraps the v2 SDK's
 * `{ Transaction } | { FailedTransaction }` result into a plain
 * success/throw, so every call site doesn't need to repeat this check.
 * The connected wallet pays its own gas.
 */
export function useExecuteTransaction() {
  const dAppKit = useDAppKit();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (transaction: Transaction) => {
      const result = await dAppKit.signAndExecuteTransaction({ transaction });
      const tx = result.Transaction ?? result.FailedTransaction;

      if (!tx.effects.status.success) {
        throw new Error(tx.effects.status.error?.message ?? 'Transaction failed on-chain.');
      }
      return tx;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-escrows'] });
    },
  });
}

/**
 * Same outcome as useExecuteTransaction, but gas is paid by the sponsor
 * backend (see /server) instead of the connected account -- this is the
 * "buyer never needs to hold SUI" path called out in the hackathon brief.
 * Needs VITE_SPONSOR_BACKEND_URL and a running server/ instance.
 */
export function useSponsoredExecuteTransaction() {
  const dAppKit = useDAppKit();
  const client = useCurrentClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ transaction, sender }: { transaction: Transaction; sender: string }) => {
      const sponsored = await requestSponsorship({ transaction, client, sender });

      const { signature } = await dAppKit.signTransaction({ transaction: sponsored.bytes });

      await submitSponsoredSignature({ digest: sponsored.digest, signature });

      const result = await client.waitForTransaction({
        digest: sponsored.digest,
        include: { effects: true },
      });
      const tx = result.Transaction ?? result.FailedTransaction;

      if (!tx.effects.status.success) {
        throw new Error(tx.effects.status.error?.message ?? 'Sponsored transaction failed on-chain.');
      }
      return tx;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-escrows'] });
    },
  });
}
