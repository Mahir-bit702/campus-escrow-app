import type { Transaction } from '@mysten/sui/transactions';
import type { ClientWithCoreApi } from '@mysten/sui/client';
import { toBase64 } from '@mysten/sui/utils';

const SPONSOR_URL = import.meta.env.VITE_SPONSOR_BACKEND_URL as string | undefined;

export function sponsorshipAvailable() {
  return Boolean(SPONSOR_URL);
}

/**
 * Sends the transaction's "kind" bytes (everything except who pays gas) to
 * our backend, which asks Enoki to sponsor it. Returns the *full* sponsored
 * transaction bytes, ready for the connected wallet to sign as-is.
 */
export async function requestSponsorship(input: {
  transaction: Transaction;
  client: ClientWithCoreApi;
  sender: string;
}): Promise<{ bytes: string; digest: string }> {
  if (!SPONSOR_URL) {
    throw new Error('Sponsored transactions are not configured (VITE_SPONSOR_BACKEND_URL unset).');
  }

  const kindBytes = await input.transaction.build({
    client: input.client,
    onlyTransactionKind: true,
  });

  const res = await fetch(`${SPONSOR_URL}/sponsor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transactionKindBytes: toBase64(kindBytes),
      sender: input.sender,
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Sponsorship request failed (${res.status})`);
  }
  return res.json();
}

/** Hands the buyer's signature over the sponsored bytes back to Enoki to submit. */
export async function submitSponsoredSignature(input: {
  digest: string;
  signature: string;
}): Promise<{ digest: string }> {
  if (!SPONSOR_URL) {
    throw new Error('Sponsored transactions are not configured (VITE_SPONSOR_BACKEND_URL unset).');
  }

  const res = await fetch(`${SPONSOR_URL}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Sponsored execution failed (${res.status})`);
  }
  return res.json();
}
