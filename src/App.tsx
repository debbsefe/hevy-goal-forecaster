import { useState } from 'react';
import { useAccount } from './features/account/hooks/useAccount.ts';
import Connect from './features/account/components/Connect.tsx';
import Notice from './components/Notice.tsx';
import SignedIn from './pages/SignedIn.tsx';

// After the OAuth round trip the server sends us back with ?auth=denied|expired|failed. Read it once, tidy the URL.
function takeAuthResult() {
  const result = new URLSearchParams(window.location.search).get('auth');
  if (result) window.history.replaceState(null, '', window.location.pathname);
  return result;
}

export default function App() {
  const [authResult] = useState(takeAuthResult);
  const account = useAccount();

  // Only once we know who it is: saved goals are kept per account.
  if (account.status && !account.signedOut) return <SignedIn key={account.owner} account={account} />;
  if (account.signedOut) return <Connect authResult={authResult} error={account.error} />;
  return (
    <main className="mx-auto max-w-md p-6 pt-24 text-center">
      {account.error ? <Notice tone="bad">{account.error}</Notice> : <p className="text-muted-foreground">Connecting…</p>}
    </main>
  );
}
