import { useEffect, useRef, useState } from 'react';
import type { SavedGoal } from '../../goals/model/goals.ts';
import { defaultCover } from '../model/covers.ts';
import { photoToCover } from '../model/photo.ts';

/** Choosing a goal's picture: the one it has now, picking one of ours, or reading a photo from the device. */
export function useCoverChoice(goal: SavedGoal, onPick: (cover: string) => void) {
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

  return { current, error, pick, upload };
}
