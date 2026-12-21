# Vault · Campus marketplace escrow

A Sui testnet prototype for a campus marketplace, built for MUBA Hacks 2026. A buyer locks test SUI for a named seller. The buyer can confirm receipt, or the seller can return the payment or claim it once the deadline passes.

## How a trade ends

| Action | Who can act | Outcome |
| --- | --- | --- |
| `create_escrow` | Buyer | Locks the payment for a seller and sets a future deadline. |
| `confirm_receipt` | Buyer | Releases the payment to the seller. |
| `refund_buyer` | Seller | Returns the payment to the buyer. |
| `claim_timeout` | Seller | Releases the payment to the seller at or after the deadline. |

The contract uses the Sui clock for deadlines. Each settlement consumes the escrow object. **Delivery happens off-chain.** The contract cannot verify that an item arrived, and the prototype has no third-party dispute process. Use testnet assets only.

## Where to start

- [Move package](move/campus_escrow/sources/escrow.move) contains the escrow state, transaction functions and tests for confirmation, seller authorization and timeout.
- [Transaction builders](src/lib/ptb.ts) connect the React interface to those functions.
- [Network configuration](src/dapp-kit.ts) selects testnet by default. The [client constants](src/lib/constants.ts) use native SUI and the package ID recorded in [Published.toml](move/campus_escrow/Published.toml).
- [Optional sponsor service](server/src/index.ts) handles requests for sponsored transactions.

The publication record identifies a testnet package. It does not establish a current end-to-end test result or an audit of the contract.

## Run the interface locally

Install Node.js and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Connect a Sui-compatible wallet on **testnet** to try the payment flow. You can run the interface without Google sign-in or the sponsor service.

For a local walkthrough, use separate test accounts for buyer and seller. Create a trade with a future deadline and confirm receipt from the buyer account. Use a new trade for each alternative outcome.

## Build and test

Run the TypeScript and Vite build from the repository root.

```sh
npm run build
```

With the Sui CLI installed, use the existing Move package to build and run its tests.

```sh
cd move/campus_escrow
sui move build
sui move test
```

## Optional integrations

For Google sign-in, copy [the client template](.env.example) to `.env` and configure `VITE_ENOKI_PUBLIC_API_KEY` and `VITE_GOOGLE_CLIENT_ID`.

For sponsorship, copy [the server template](server/.env.example) to `server/.env`. Configure the testnet package ID, network, port and server-side Enoki key. Keep private keys out of the client configuration and version control.

```sh
cd server
npm ci
npm run dev
```

Point `VITE_SPONSOR_BACKEND_URL` in the client environment at the local sponsor service, then restart Vite.
