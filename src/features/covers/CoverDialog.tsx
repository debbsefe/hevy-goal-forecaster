import { useEffect, useRef, useState } from 'react';
import { Check, ImageUp } from 'lucide-react';
import { COVER_NAMES, COVERS, defaultCover } from './covers.ts';
import type { SavedGoal } from '../goals/goals.ts';
import { photoToCover } from './photo.ts';
import Cover from './Cover.tsx';
import Notice from '../../components/Notice.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog.tsx';

/** Choose a goal's picture: one of ours, or a photo from the device. */
export default function CoverDialog({ goal, onPick, onClose }: { goal: SavedGoal; onPick: (cover: string) => void; onClose: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const current = goal.cover ?? defaultCover(goal.title);

  // Reading a photo takes a moment: drop it if another picture was picked or the dialog closed meanwhile.
  const latest = useRef(0);
  useEffect(() => () => { latest.current++; }, []);

  function pick(id: string) {
    latest.current++;
    onPick(id);
  }
  async function upload(f: File) {
    const mine = ++latest.current;
    const photo = await photoToCover(f).catch(() => null);
    if (mine !== latest.current) return;
    if (photo) onPick(photo);
    else setError('That file couldn’t be opened as a photo. Try a JPEG or PNG.');
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogTitle>Choose a photo</DialogTitle>
        <DialogDescription>For your {goal.title} goal. Your own photos stay in this browser.</DialogDescription>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {COVERS.map((id) => (
            <button key={id} type="button" aria-label={COVER_NAMES[id]} aria-pressed={id === current} onClick={() => pick(id)}
              className="relative overflow-hidden rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-foreground aria-pressed:ring-offset-2 aria-pressed:ring-offset-background">
              <Cover title={goal.title} cover={id} className="aspect-3/2 w-full" />
              {id === current && <span className="absolute top-2 right-2 rounded-full bg-background p-1"><Check className="size-3.5" aria-hidden="true" /></span>}
            </button>
          ))}
        </div>
        {error && <Notice tone="bad">{error}</Notice>}
        <Button variant="outline" size="lg" onClick={() => file.current?.click()}><ImageUp aria-hidden="true" />Upload your own</Button>
        <input ref={file} type="file" accept="image/*" hidden aria-label="Photo"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
      </DialogContent>
    </Dialog>
  );
}
