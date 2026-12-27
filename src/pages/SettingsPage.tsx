import { useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { logout } from '../lib/api.ts';
import { METHOD } from '../lib/copy.ts';
import { activeGoalFor, readSavedGoals } from '../lib/goals.ts';
import { readTheme, setTheme, type Theme } from '../lib/theme.ts';
import { PROVIDER } from '../../shared/provider.ts';
import type { Account } from '../hooks/useAccount.ts';
import type { SavedGoals } from '../hooks/useSavedGoals.ts';
import PageHeader from '../components/PageHeader.tsx';
import Panel from '../components/Panel.tsx';
import { Button } from '../components/ui/button.tsx';
import { ToggleGroup, ToggleGroupItem } from '../components/ui/toggle-group.tsx';

const Row = ({ title, detail, children }: { title: string; detail: string; children?: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
    <div className="min-w-48 flex-1">
      <p className="font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{detail}</p>
    </div>
    {children}
  </div>
);

export default function SettingsPage({ account, saved }: { account: Account; saved: SavedGoals }) {
  const [theme, setThemeState] = useState(readTheme);
  const file = useRef<HTMLInputElement>(null);
  const username = account.status?.user?.username;

  async function signOut() {
    try {
      await logout();
      window.location.assign('/');
    } catch {
      toast('Couldn’t log out. Try again.');
    }
  }

  function exportGoals() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(saved.goals, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'goals.json' }).click();
    URL.revokeObjectURL(url);
  }

  async function importGoals(f: File) {
    let data: unknown;
    try { data = JSON.parse(await f.text()); } catch { /* not JSON: nothing readable below */ }
    // An active goal here wins over an imported one for the same exercise.
    const goals = readSavedGoals(data).filter((g) => g.reachedOn || (activeGoalFor(saved.goals, g)?.id ?? g.id) === g.id);
    if (goals.length) saved.put(goals);
    toast(goals.length ? `${goals.length} ${goals.length === 1 ? 'goal' : 'goals'} imported` : 'No new goals in that file');
  }

  return (
    <>
      <PageHeader title="Settings" />
      <Panel title="Account and preferences">
        <div className="divide-y">
          <Row title={`${PROVIDER} account`} detail={`${username ? `Connected as ${username}` : 'Connected'}. Workouts are only read, never changed.`}>
            {account.status?.mode === 'oauth' && <Button variant="outline" onClick={signOut}>Log out</Button>}
          </Row>
          <Row title="Appearance" detail="Light, dark, or the same as your device">
            <ToggleGroup type="single" variant="outline" aria-label="Appearance" value={theme}
              onValueChange={(t) => { if (t) { setTheme(t as Theme); setThemeState(t as Theme); } }}>
              <ToggleGroupItem value="system">Device</ToggleGroupItem>
              <ToggleGroupItem value="light">Light</ToggleGroupItem>
              <ToggleGroupItem value="dark">Dark</ToggleGroupItem>
            </ToggleGroup>
          </Row>
          <Row title="Your goals" detail="Saved in this browser only. Export them to use on another device.">
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => file.current?.click()}>Import</Button>
              {saved.goals.length > 0 && <Button variant="outline" onClick={exportGoals}>Export</Button>}
              <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Goals file"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void importGoals(f); e.target.value = ''; }} />
            </div>
          </Row>
        </div>
      </Panel>
      <Panel title="How the forecast works"><p className="text-sm text-muted-foreground">{METHOD}</p></Panel>
    </>
  );
}
