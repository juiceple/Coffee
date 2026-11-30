'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { kindRepo, upsert } from './repo';
import type { ItemKind } from './types';

/** 한 종류의 항목 목록 + 저장/삭제. 오류는 err 로 노출한다. */
export function useCollection<T extends { id: string }>(kind: ItemKind) {
  const r = useMemo(() => kindRepo<T>(kind), [kind]);
  const [items, setItems] = useState<T[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState('');
  const refresh = useCallback(() => r.list().then((l) => { setItems(l); setErr(''); }).catch(() => setErr('불러오지 못했어요')).finally(() => setLoaded(true)), [r]);
  useEffect(() => { refresh(); }, [refresh]);
  /** 저장에 성공하면 true. 실패하면 오류 문구를 띄우고 false — 호출부는 true 일 때만 폼을 닫는다. */
  const save = useCallback(async (x: T): Promise<boolean> => { try { await upsert(r, x); await refresh(); return true; } catch { setErr('저장하지 못했어요'); return false; } }, [r, refresh]);
  const remove = useCallback(async (id: string) => { try { await r.remove(id); await refresh(); } catch { setErr('삭제하지 못했어요'); } }, [r, refresh]);
  return { items, loaded, err, save, remove, refresh };
}
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
