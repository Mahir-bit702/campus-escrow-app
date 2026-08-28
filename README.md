# Vault — Campus Marketplace Escrow

MUBA Hacks 2026 · Sui Track 01 (Payments & Stablecoins)

Buyer locks a stablecoin payment in a Move contract, seller ships, buyer
confirms and funds release — or the seller can claim after a deadline if
the buyer goes silent. No middleman holds the money at any point.

## What's in here

```
move/sources/escrow.move   The contract: create/confirm/refund/claim_timeout
src/                       React + TypeScript frontend (wallet connect, zkLogin, the 3 flows)
server/                    Small backend for sponsored (gasless) transactions
```

Everything under `src/` type-checks and builds (`tsc -b && vite build`) against
the exact package versions in `package.json` — that part is verified, not
just written. What's **not** verified: I have no Sui toolchain in my
sandbox, so `move/sources/escrow.move` has never actually been compiled,
and nothing here has touched a live testnet. That's the first thing to do.

## Setup, in order

### 1. Compile and deploy the contract

```bash
cd move
sui move new campus_escrow   # then move escrow.move into campus_escrow/sources/,
                              # replacing the placeholder file it generates
cd campus_escrow
sui move test                # fix whatever the compiler flags -- first pass
                              # on new Move code almost always needs one
sui move build
sui client publish --gas-budget 100000000
```

Copy the **package ID** from the publish output.

### 2. Wire the frontend to it

```bash
cd ../../          # back to the project root
npm install
```

Paste the package ID into `src/lib/constants.ts` (`PACKAGE_ID`). Copy
`.env.example` to `.env` -- you can leave the Enoki/sponsor variables blank
for now and the app still works with any browser wallet (Sui Wallet, Suiet).

```bash
npm run dev
```

### 3. (Optional but worth it) zkLogin + sponsored transactions

Both go through the Enoki portal (portal.enoki.mystenlabs.com):

1. Create an app, add Google as an auth provider (needs a Google OAuth
   Web Client ID from the Google Cloud Console).
2. Create a **public** API key, zkLogin-enabled -- goes in the frontend's
   `.env` as `VITE_ENOKI_PUBLIC_API_KEY` / `VITE_GOOGLE_CLIENT_ID`.
3. Create a **private** API key, sponsorship-enabled -- goes in
   `server/.env` as `ENOKI_PRIVATE_API_KEY` (never in frontend code).

```bash
cd server
npm install
cp .env.example .env   # fill in ENOKI_PRIVATE_API_KEY and PACKAGE_ID
npm run dev            # listens on :8787
```

Set `VITE_SPONSOR_BACKEND_URL=http://localhost:8787` in the frontend's
`.env`, restart `npm run dev`, and a "Cover my gas fee" checkbox appears
on the create-escrow form. With both of these on: a brand-new user can
sign in with Google and lock a payment having never touched crypto before.

## Notes for the pitch

- **Real workflow**: campus marketplace escrow is a genuine, specific pain
  point -- that answers "real-world readiness" directly.
- **Technical implementation**: this isn't a wrapper around an API. There's
  an actual Move contract holding real value, with real state transitions.
  Say that explicitly to judges.
- **Both "helpful Sui features"** from the brief are live, not just
  mentioned: zkLogin for onboarding, sponsored transactions for gas.
- **Known scope cut, worth naming on purpose**: no third-party dispute
  arbitration. Mention it as a deliberate v2 item, not an oversight -- it
  shows you understand the fuller design space without over-building for
  a one-week clock.
- Record a backup demo video before presenting. Testnet hiccups during a
  live demo cost real points last time.
