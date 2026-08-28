import { ConnectButton } from '@mysten/dapp-kit-react/ui';
import { useCurrentAccount } from '@mysten/dapp-kit-react';
import { CreateEscrowForm } from './components/CreateEscrowForm';
import { MyEscrows } from './components/MyEscrows';
import { shortAddress } from './lib/format';

export default function App() {
  const account = useCurrentAccount();

  return (
    <div className="min-h-screen mx-auto max-w-3xl px-4 py-8 sm:py-14">
      <header className="flex items-center justify-between gap-4 mb-10">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-brass">MUBA Hacks 2026 · Sui Track 01</p>
          <h1 className="font-display text-2xl sm:text-3xl text-paper mt-1">🔒 Vault</h1>
        </div>
        <div className="flex items-center gap-3">
          {account && (
            <span className="hidden sm:inline text-xs font-mono text-muted">
              {shortAddress(account.address)}
            </span>
          )}
          <ConnectButton />
        </div>
      </header>

      <p className="text-muted max-w-lg mb-10 leading-relaxed">
        Campus marketplace payments with no trust required. Buyers lock stablecoin in a Move
        contract; sellers get paid the moment the buyer confirms delivery — or automatically after
        the deadline if the buyer goes silent.
      </p>

      <main className="flex flex-col gap-10">
        <CreateEscrowForm />

        <section>
          <h2 className="font-display text-lg text-paper mb-4">My escrows</h2>
          <MyEscrows />
        </section>
      </main>

      <footer className="mt-16 pt-6 border-t border-border text-xs text-muted">
        Built on Sui · testnet demo
      </footer>
    </div>
  );
}
