import { BookOpen, Layers, Smartphone, Sparkles } from 'lucide-react';
import type { SeriesType } from '../types';

export function TypeGlyph({ type, size = 20 }: { type: SeriesType; size?: number }) {
  if (type === 'Manga') return <BookOpen size={size} strokeWidth={1.8} aria-hidden="true" />;
  if (type === 'Manhwa') return <Smartphone size={size} strokeWidth={1.8} aria-hidden="true" />;
  if (type === 'Manhua') return <Sparkles size={size} strokeWidth={1.8} aria-hidden="true" />;
  return <Layers size={size} strokeWidth={1.8} aria-hidden="true" />;
}
