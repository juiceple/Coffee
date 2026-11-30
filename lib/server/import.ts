import { normalizeBrew, normalizeFood } from '@/lib/server/normalize';
import { extractRecipe } from '@/lib/server/recipe-extract';
import { fetchMeta, fetchTranscript } from '@/lib/server/youtube';
import type { Brew, FoodRecipe } from '@/lib/types';

export type Imported =
  | { ok: true; kind: 'food'; recipe: FoodRecipe }
  | { ok: true; kind: 'coffee'; recipe: Brew }
  | { ok: false; message: string };

/** 유튜브 링크 하나 → 자막 + 메타 → AI 정리 → 정규화된 레시피 (저장은 하지 않는다). */
export async function importVideo(url: string, hint: 'auto' | 'food' | 'coffee'): Promise<Imported> {
  const [t, meta] = await Promise.all([fetchTranscript(url), fetchMeta(url)]);
  if (!t.ok) return { ok: false, message: t.message };
  const r = await extractRecipe(t.text, hint, url, meta.title);
  if (!r.ok) return { ok: false, message: r.message };
  const data = { ...r.recipe.data, sourceTitle: meta.title, channel: meta.channel, thumb: meta.thumb };
  return r.recipe.kind === 'food'
    ? { ok: true, kind: 'food', recipe: normalizeFood(data) }
    : { ok: true, kind: 'coffee', recipe: normalizeBrew(data) };
}
