import { useRef, type ReactNode } from 'react';
import { METHOD } from '../lib/copy.ts';
import { useTheme } from '../hooks/useTheme.ts';
import type { Theme } from '../lib/theme.ts';
import { PROVIDER } from '../../shared/provider.ts';
import { logOut, type Account } from '../features/account/hooks/useAccount.ts';
import { useGoalFile } from '../features/goals/hooks/useGoalFile.ts';
import type { SavedGoals } from '../features/goals/hooks/useSavedGoals.ts';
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
  const [theme, setTheme] = useTheme();
  const { exportGoals, importGoals } = useGoalFile(saved);
  const file = useRef<HTMLInputElement>(null);
  const username = account.status?.user?.username;

  return (
    <>
      <PageHeader title="Settings" />
      <Panel title="Account and preferences">
        <div className="divide-y">
          <Row title={`${PROVIDER} account`} detail={`${username ? `Connected as ${username}` : 'Connected'}. Your data is only read, never changed.`}>
            {account.status?.mode === 'oauth' && <Button variant="outline" onClick={logOut}>Log out</Button>}
          </Row>
          <Row title="Appearance" detail="Light, dark, or the same as your device">
            <ToggleGroup type="single" variant="outline" aria-label="Appearance" value={theme}
              onValueChange={(t) => { if (t) setTheme(t as Theme); }}>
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
