// On-device port of the StudyStake.html prototype: same data, same rules,
// same simulated pool payouts. Saved to the phone with AsyncStorage (the
// artifact used localStorage). Nothing here talks to a server yet.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

const KEY = 'studystake_v1';
export const DUR_OPTS = [5, 15, 25, 45];
export const STAKE_OPTS = [10, 25, 50, 100];

export type ItemType = 'room' | 'outfit';
export interface Room { id: string; name: string; price: number; color1: string; color2: string }
export interface Outfit { id: string; name: string; price: number; color: string }

export const ROOMS: Room[] = [
  { id: 'library', name: 'Cozy Library', price: 0, color1: '#8a6a4a', color2: '#5b4330' },
  { id: 'night', name: 'Night Sky', price: 60, color1: '#1b2550', color2: '#0a0e24' },
  { id: 'cabin', name: 'Forest Cabin', price: 60, color1: '#2f4a37', color2: '#1b2d20' },
  { id: 'arcade', name: 'Neon Arcade', price: 120, color1: '#3a1458', color2: '#13062a' },
];
export const OUTFITS: Outfit[] = [
  { id: 'hoodie', name: 'Hoodie', price: 0, color: '#e08a2c' },
  { id: 'wizard', name: 'Wizard Robe', price: 80, color: '#6a4fd9' },
  { id: 'astro', name: 'Astronaut', price: 100, color: '#d8d8e0' },
  { id: 'beanie', name: 'Beanie', price: 40, color: '#2f8f6b' },
];
export const roomById = (id: string) => ROOMS.find((r) => r.id === id) ?? ROOMS[0];
export const outfitById = (id: string) => OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];
export const roomGradient = (r: Room) => `linear-gradient(160deg, ${r.color1}, ${r.color2})`;

export type Outcome = 'success' | 'forfeit' | 'cheat';
export interface HistoryEntry { type: Outcome; dur: number; stake: number; room: string; delta: number }

export interface State {
  balance: number;
  strikes: number;
  banned: boolean;
  owned: Record<ItemType, string[]>;
  equipped: Record<ItemType, string>;
  history: HistoryEntry[];
}

const defaultState = (): State => ({
  balance: 150,
  strikes: 0,
  banned: false,
  owned: { room: ['library'], outfit: ['hoodie'] },
  equipped: { room: 'library', outfit: 'hoodie' },
  history: [],
});

export interface Selection { dur: number; stake: number; room: string; demo: boolean }

/** What the result screen shows. */
export type Result =
  | { type: 'success'; stake: number; completedCount: number; failedCount: number; share: number; houseCut: number; payout: number }
  | { type: 'forfeit'; stake: number }
  | { type: 'cheat'; stake: number; strikes: number };

interface Game {
  ready: boolean;
  state: State;
  sel: Selection;
  setSel: (s: Selection) => void;
  result: Result | null;
  startSession: () => void;
  finishSession: (type: Outcome) => Result;
  buy: (type: ItemType, id: string) => boolean;
  equip: (type: ItemType, id: string) => void;
}

const GameContext = createContext<Game | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<State>(defaultState);
  const [sel, setSel] = useState<Selection>({ dur: 15, stake: 25, room: 'library', demo: true });
  const [result, setResult] = useState<Result | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const p = raw ? (JSON.parse(raw) as State) : null;
        const s = p && typeof p.balance === 'number' ? p : defaultState();
        setState(s);
        setSel((cur) => ({ ...cur, room: s.equipped.room }));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const save = useCallback((next: State) => {
    stateRef.current = next;
    setState(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const startSession = useCallback(() => {
    const s = stateRef.current;
    save({ ...s, balance: s.balance - sel.stake });
  }, [save, sel.stake]);

  const finishSession = useCallback(
    (type: Outcome): Result => {
      const s = { ...stateRef.current };
      let delta = 0;
      let r: Result;
      if (type === 'success') {
        // Simulated pool, exactly as in the prototype.
        const others = 6 + Math.floor(Math.random() * 9);
        const failFrac = 0.2 + Math.random() * 0.25;
        const failedCount = Math.round(others * failFrac);
        const completedCount = others - failedCount + 1;
        const forfeited = failedCount * sel.stake;
        const houseCut = Math.round(forfeited * 0.1);
        const share = Math.floor((forfeited - houseCut) / completedCount);
        const payout = sel.stake + share;
        delta = payout - sel.stake;
        s.balance += payout;
        r = { type, stake: sel.stake, completedCount, failedCount, share, houseCut, payout };
      } else if (type === 'forfeit') {
        delta = -sel.stake;
        r = { type, stake: sel.stake };
      } else {
        s.balance += sel.stake;
        s.strikes += 1;
        if (s.strikes >= 3) s.banned = true;
        r = { type, stake: sel.stake, strikes: s.strikes };
      }
      s.history = [{ type, dur: sel.dur, stake: sel.stake, room: sel.room, delta }, ...s.history].slice(0, 20);
      save(s);
      setResult(r);
      return r;
    },
    [save, sel],
  );

  const buy = useCallback(
    (type: ItemType, id: string) => {
      const s = stateRef.current;
      const price = (type === 'outfit' ? outfitById(id) : roomById(id)).price;
      if (s.balance < price) return false;
      save({
        ...s,
        balance: s.balance - price,
        owned: { ...s.owned, [type]: [...s.owned[type], id] },
        equipped: { ...s.equipped, [type]: id },
      });
      return true;
    },
    [save],
  );

  const equip = useCallback(
    (type: ItemType, id: string) => {
      const s = stateRef.current;
      save({ ...s, equipped: { ...s.equipped, [type]: id } });
    },
    [save],
  );

  return (
    <GameContext.Provider value={{ ready, state, sel, setSel, result, startSession, finishSession, buy, equip }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const g = useContext(GameContext);
  if (!g) throw new Error('useGame must be used inside GameProvider');
  return g;
}
