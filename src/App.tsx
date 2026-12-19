import { useState } from 'react';
import { useAccount } from './hooks/useAccount.ts';
import Account from './components/Account.tsx';
import Connect from './components/Connect.tsx';
import GoalPage from './pages/GoalPage.tsx';
import { PROVIDER } from '../shared/provider.ts';

// After the OAuth round trip the server sends us back with ?auth=denied|expired|failed. Read it once, tidy the URL.
function takeAuthResult() {
  const result = new URLSearchParams(window.location.search).get('auth');
  if (result) window.history.replaceState(null, '', window.location.pathname);
  return result;
}

export default function App() {
  const [authResult] = useState(takeAuthResult);
  const account = useAccount();

  return (
    <>
      <header>
        <div>
          <h1>Goal forecaster</h1>
          <p>Set a number and a date. Your {PROVIDER} history says whether you'll make it.</p>
        </div>
        <Account status={account.status} failed={account.failed} />
      </header>

      <main>
        {account.signedOut ? (
          <>
            <Connect authResult={authResult} />
            {account.error && <p className="error">{account.error}</p>}
          </>
        ) : (
          <GoalPage account={account} />
        )}
      </main>
    </>
  );
}
