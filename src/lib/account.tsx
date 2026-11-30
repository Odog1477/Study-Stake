import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from './auth';
import { supabase } from './supabase';
import type { AppConfig, CatalogItem, Equipped, ItemType, StudySession, Wallet } from './types';

interface Account {
  wallet: Wallet | null;
  equipped: Equipped | null;
  owned: Set<string>; // "room:library"
  catalog: CatalogItem[];
  config: AppConfig | null;
  activeSession: StudySession | null;
  refresh: () => Promise<void>;
}

const AccountContext = createContext<Account | null>(null);

export const ownedKey = (type: ItemType, id: string) => `${type}:${id}`;

/** Wallet, cosmetics and the active session, kept live via Supabase Realtime. */
export function AccountProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [equipped, setEquipped] = useState<Equipped | null>(null);
  const [owned, setOwned] = useState<Set<string>>(new Set());
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [activeSession, setActiveSession] = useState<StudySession | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    // Let the server resolve anything overdue and settle finished pools first.
    await supabase.rpc('refresh_my_state');
    const [w, e, o, c, cfg, s] = await Promise.all([
      supabase.from('wallets').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('cosmetics_equipped').select('room_id,outfit_id').eq('user_id', userId).maybeSingle(),
      supabase.from('cosmetics_owned').select('item_type,item_id').eq('user_id', userId),
      supabase.from('cosmetics_catalog').select('*').order('sort_order'),
      supabase.from('app_config').select('*').maybeSingle(),
      supabase.from('sessions').select('*').eq('user_id', userId).eq('status', 'active').maybeSingle(),
    ]);
    setWallet(w.data);
    setEquipped(e.data);
    setOwned(new Set((o.data ?? []).map((r) => ownedKey(r.item_type, r.item_id))));
    setCatalog(c.data ?? []);
    setConfig(cfg.data);
    setActiveSession(s.data);
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setWallet(null);
      setActiveSession(null);
      return;
    }
    refresh();

    const channel = supabase
      .channel(`account:${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'wallets', filter: `user_id=eq.${userId}` },
        (payload) => payload.new && setWallet(payload.new as Wallet),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sessions', filter: `user_id=eq.${userId}` },
        (payload) => {
          const s = payload.new as StudySession;
          setActiveSession((cur) => (s.status === 'active' ? s : cur?.id === s.id ? null : cur));
        },
      )
      .subscribe();

    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      supabase.removeChannel(channel);
      sub.remove();
    };
  }, [userId, refresh]);

  return (
    <AccountContext.Provider value={{ wallet, equipped, owned, catalog, config, activeSession, refresh }}>
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount() {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccount must be used inside AccountProvider');
  return ctx;
}
