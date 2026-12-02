import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAccount } from './account';
import { supabase } from './supabase';
import type { StudySession } from './types';

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** The signed-in user's recent sessions, refreshed whenever a screen gains focus or the wallet changes. */
export function useSessions(limit = 200) {
  const { wallet } = useAccount();
  const [sessions, setSessions] = useState<StudySession[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      supabase
        .from('sessions')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(limit)
        .then(({ data }) => setSessions(data ?? []));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [limit, wallet?.balance, wallet?.strikes]),
  );
  return sessions;
}

export function computeStats(sessions: StudySession[]) {
  const done = sessions.filter((s) => s.status === 'success');
  const resolved = sessions.filter((s) => s.status !== 'active');
  const today = dayKey(new Date());
  const todays = done.filter((s) => dayKey(new Date(s.started_at)) === today);

  // Streak: consecutive days (ending today or yesterday) with a completed session.
  const days = new Set(done.map((s) => dayKey(new Date(s.started_at))));
  let streak = 0;
  const cursor = new Date();
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Best streak across all history.
  const sorted = [...days].map((k) => {
    const [y, m, d] = k.split('-').map(Number);
    return new Date(y, m, d).getTime();
  });
  sorted.sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && Math.round((sorted[i] - sorted[i - 1]) / 86_400_000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }

  // Last 7 days of focused minutes, oldest first.
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const k = dayKey(d);
    return {
      label: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
      minutes: done.filter((s) => dayKey(new Date(s.started_at)) === k).reduce((a, s) => a + s.duration_min, 0),
      isToday: i === 6,
    };
  });

  return {
    todayMinutes: todays.reduce((a, s) => a + s.duration_min, 0),
    todaySessions: todays.length,
    totalMinutes: done.reduce((a, s) => a + s.duration_min, 0),
    completed: done.length,
    completionRate: resolved.length ? done.length / resolved.length : null,
    streak,
    bestStreak: best,
    week,
  };
}

export function formatMinutes(min: number) {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export const SESSION_STATUS = {
  active: { label: 'In progress', tone: 'accent', icon: 'clock' },
  success: { label: 'Completed', tone: 'success', icon: 'check' },
  forfeit: { label: 'Ended early', tone: 'danger', icon: 'x' },
  cheat: { label: 'Flagged, refunded', tone: 'neutral', icon: 'flag' },
} as const;
