import { PROVIDER } from '../../shared/provider.ts';
import { Button } from './ui/button.tsx';
import { Card } from './ui/card.tsx';
import Notice from './Notice.tsx';

const AUTH_MESSAGES: Record<string, string> = {
  denied: 'You didn’t give access, so nothing was connected.',
  expired: 'That login link expired. Try connecting again.',
  failed: `${PROVIDER} didn’t complete the login. Try again in a moment.`,
};

export default function Connect({ authResult, error }: { authResult: string | null; error: string }) {
  const message = error || (authResult && AUTH_MESSAGES[authResult]);
  return (
    <main className="mx-auto grid max-w-md gap-6 px-4 pt-16 pb-10 sm:pt-28">
      <div className="grid gap-3">
        <h1 className="text-4xl font-semibold tracking-tight text-balance">Set a training goal. Know if you’ll make it.</h1>
        <p className="text-muted-foreground">
          Goal forecaster reads your {PROVIDER} history, tells you whether a goal is realistic, and gives you a target for every week.
        </p>
      </div>
      <Card className="gap-4 p-5 shadow-none">
        {message && <Notice tone="bad">{message}</Notice>}
        <Button asChild size="lg"><a href="/auth/login">Connect with {PROVIDER}</a></Button>
        <p className="text-sm text-muted-foreground">It only reads your workouts. Nothing in your {PROVIDER} account is changed.</p>
      </Card>
    </main>
  );
}
