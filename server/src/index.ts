import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { EnokiClient } from '@mysten/enoki';

/**
 * Minimal gas station for the campus escrow app.
 *
 * Flow (see the frontend's lib/sponsor.ts for the client half):
 * 1. Client builds a Transaction, calls `tx.build({ client, onlyTransactionKind: true })`,
 *    and POSTs the resulting bytes here along with the connected address.
 * 2. This server asks Enoki to sponsor it (Enoki's own wallet pays gas) and
 *    returns the sponsored transaction bytes + a digest.
 * 3. The client signs those bytes with THEIR wallet (dAppKit's signTransaction) --
 *    this server never sees or needs their private key.
 * 4. The client POSTs the signature + digest back here; this server asks
 *    Enoki to execute it.
 *
 * Only ENOKI_PRIVATE_API_KEY (a *sponsorship*-scoped private key from the
 * Enoki portal) belongs on this server. Never ship it to the frontend.
 */

const PRIVATE_API_KEY = process.env.ENOKI_PRIVATE_API_KEY;
const PACKAGE_ID = process.env.PACKAGE_ID;
const NETWORK = (process.env.ENOKI_NETWORK ?? 'testnet') as 'testnet' | 'mainnet';
const PORT = Number(process.env.PORT ?? 8787);

if (!PRIVATE_API_KEY) {
  throw new Error('Set ENOKI_PRIVATE_API_KEY in server/.env (the private, sponsorship-scoped key).');
}
if (!PACKAGE_ID) {
  throw new Error('Set PACKAGE_ID in server/.env to the escrow package ID from `sui client publish`.');
}

const enoki = new EnokiClient({ apiKey: PRIVATE_API_KEY });

// Only these move calls can be sponsored through this server -- stops the
// endpoint being used as a free gas pump for unrelated transactions.
const ALLOWED_TARGETS = [
  `${PACKAGE_ID}::escrow::create_escrow`,
  `${PACKAGE_ID}::escrow::confirm_receipt`,
  `${PACKAGE_ID}::escrow::refund_buyer`,
  `${PACKAGE_ID}::escrow::claim_timeout`,
];

const app = express();
app.use(cors());
app.use(express.json());

app.post('/sponsor', async (req, res) => {
  try {
    const { transactionKindBytes, sender } = req.body as {
      transactionKindBytes?: string;
      sender?: string;
    };
    if (!transactionKindBytes || !sender) {
      return res.status(400).json({ error: 'transactionKindBytes and sender are required' });
    }

    const sponsored = await enoki.createSponsoredTransaction({
      network: NETWORK,
      sender,
      transactionKindBytes,
      allowedMoveCallTargets: ALLOWED_TARGETS,
    });

    res.json(sponsored); // { bytes, digest }
  } catch (err) {
    console.error('[/sponsor]', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Sponsorship failed' });
  }
});

app.post('/execute', async (req, res) => {
  try {
    const { digest, signature } = req.body as { digest?: string; signature?: string };
    if (!digest || !signature) {
      return res.status(400).json({ error: 'digest and signature are required' });
    }

    const result = await enoki.executeSponsoredTransaction({ digest, signature });
    res.json(result); // { digest }
  } catch (err) {
    console.error('[/execute]', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Execution failed' });
  }
});

app.get('/health', (_req, res) => res.json({ ok: true, network: NETWORK }));

app.listen(PORT, () => {
  console.log(`Sponsor server listening on http://localhost:${PORT}`);
});
