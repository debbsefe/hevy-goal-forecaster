import bench from '../../../assets/covers/bench.webp';
import dumbbells from '../../../assets/covers/dumbbells.webp';
import kettlebell from '../../../assets/covers/kettlebell.webp';
import plates from '../../../assets/covers/plates.webp';
import rack from '../../../assets/covers/rack.webp';
import rings from '../../../assets/covers/rings.webp';
import { defaultCover, isCoverId, type CoverId } from '../model/covers.ts';

const IMAGES: Record<CoverId, string> = { bench, rack, rings, kettlebell, dumbbells, plates };

/** A goal's picture. Decoration only: the text around it says everything. */
export default function Cover({ title, cover, className = '' }: { title: string; cover?: string; className?: string }) {
  const chosen = cover ?? defaultCover(title);
  return <img src={isCoverId(chosen) ? IMAGES[chosen] : chosen} alt="" className={`bg-neutral-800 object-cover ${className}`} />;
}
