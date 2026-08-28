import { createDAppKit } from '@mysten/dapp-kit-core';
import { SuiGrpcClient } from '@mysten/sui/grpc';
import { enokiWalletsInitializer } from '@mysten/enoki';

const GRPC_URLS = {
  testnet: 'https://fullnode.testnet.sui.io:443',
  devnet: 'https://fullnode.devnet.sui.io:443',
} as const;

// Public key only — safe to ship in frontend code. Get it from
// portal.enoki.mystenlabs.com (create an app, then a zkLogin-enabled key).
const ENOKI_PUBLIC_API_KEY = import.meta.env.VITE_ENOKI_PUBLIC_API_KEY as string | undefined;
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

export const dAppKit = createDAppKit({
  networks: ['testnet', 'devnet'],
  defaultNetwork: 'testnet',
  createClient(network) {
    return new SuiGrpcClient({ network, baseUrl: GRPC_URLS[network] });
  },
  // Without an Enoki key the app still works with any browser wallet
  // (Sui Wallet, Suiet, etc.) — the "Sign in with Google" option just
  // won't appear in the connect button until these are set.
  walletInitializers:
    ENOKI_PUBLIC_API_KEY && GOOGLE_CLIENT_ID
      ? [
          enokiWalletsInitializer({
            apiKey: ENOKI_PUBLIC_API_KEY,
            providers: {
              google: { clientId: GOOGLE_CLIENT_ID },
            },
          }),
        ]
      : [],
});

// Registers the instance's concrete type globally so every dapp-kit-react
// hook (useCurrentAccount, useDAppKit, ...) infers the right network/client
// types without you passing `dAppKit` into each one by hand.
declare module '@mysten/dapp-kit-react' {
  interface Register {
    dAppKit: typeof dAppKit;
  }
}
