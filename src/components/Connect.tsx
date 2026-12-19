import { PROVIDER } from '../../shared/provider.ts';

const AUTH_MESSAGES: Record<string, string> = {
  denied: 'You didn’t give access, so nothing was connected.',
  expired: 'That login link expired. Try connecting again.',
  failed: `${PROVIDER} didn’t complete the login. Try again in a moment.`,
};

export default function Connect({ authResult }: { authResult: string | null }) {
  return (
    <section className="card connect">
      <h2>Connect your {PROVIDER} account</h2>
      <p>
        The forecaster reads your workout history to work out where you are and how fast you're improving.
        It only reads workouts: nothing in your {PROVIDER} account is changed.
      </p>
      {authResult && AUTH_MESSAGES[authResult] && <p className="error">{AUTH_MESSAGES[authResult]}</p>}
      <div className="connect-actions">
        <a className="button" href="/auth/login">Connect with {PROVIDER}</a>
      </div>
    </section>
  );
}
