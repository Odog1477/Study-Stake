import { router } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Text, View, useWindowDimensions } from 'react-native';

import { Buddy } from '@/components/Buddy';
import { Button, Screen, colors } from '@/components/ui';
import { outfitById, roomById, roomGradient, useGame, type Outcome } from '@/lib/game';

const fmt = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function Session() {
  const { state, sel, finishSession } = useGame();
  const { width } = useWindowDimensions();

  const total = useRef(sel.demo ? Math.max(20, Math.round((sel.dur * 60) / 10)) : sel.dur * 60).current;
  const [remaining, setRemaining] = useState(total);
  const [checkinSecs, setCheckinSecs] = useState<number | null>(null); // null = no check-in showing
  const ended = useRef(false);
  const checkinTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A phone that auto-locks would count as leaving the app.
  useKeepAwake();

  function finish(type: Outcome) {
    if (ended.current) return;
    ended.current = true;
    if (checkinTimer.current) clearTimeout(checkinTimer.current);
    setCheckinSecs(null);
    finishSession(type);
    router.replace('/result');
  }

  function scheduleCheckin() {
    if (ended.current) return;
    const [minGap, maxGap] = sel.demo ? [7, 14] : [90, 220];
    const delay = (minGap + Math.random() * (maxGap - minGap)) * 1000;
    checkinTimer.current = setTimeout(() => {
      if (!ended.current) setCheckinSecs(6);
    }, delay);
  }

  // Session clock.
  useEffect(() => {
    const t = setInterval(() => setRemaining((r) => r - 1), 1000);
    scheduleCheckin();
    return () => {
      clearInterval(t);
      if (checkinTimer.current) clearTimeout(checkinTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (remaining <= 0) finish('success');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  // Check-in countdown: miss it and you're flagged.
  useEffect(() => {
    if (checkinSecs === null) return;
    if (checkinSecs <= 0) {
      finish('cheat');
      return;
    }
    const t = setTimeout(() => setCheckinSecs((s) => (s === null ? null : s - 1)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkinSecs]);

  // Leaving the app for more than 1.5 s flags the session (the prototype's visibility check).
  useEffect(() => {
    let hiddenAt: number | null = null;
    const sub = AppState.addEventListener('change', (s) => {
      if (ended.current) return;
      if (s === 'background') hiddenAt = Date.now();
      else if (s === 'active' && hiddenAt) {
        const away = Date.now() - hiddenAt;
        hiddenAt = null;
        if (away > 1500) finish('cheat');
      }
    });
    // Android back button does nothing mid-session; use "Leave early".
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      sub.remove();
      back.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function checkIn() {
    setCheckinSecs(null);
    scheduleCheckin();
  }

  const stage = Math.min(width, 480) - 36;
  const shown = Math.max(0, remaining);
  const pct = Math.round((100 * (total - shown)) / total);

  return (
    <Screen>
      <View
        style={{
          width: stage,
          height: stage,
          borderRadius: 24,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 18,
          backgroundImage: roomGradient(roomById(sel.room)),
        }}>
        <View style={{ position: 'absolute', top: 16, left: 0, right: 0, alignItems: 'center' }}>
          <View style={{ backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 999, paddingVertical: 8, paddingHorizontal: 18 }}>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{fmt(shown)}</Text>
          </View>
        </View>

        <Buddy size={stage * 0.46} outfit={outfitById(state.equipped.outfit).color} />

        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 6, backgroundColor: 'rgba(255,255,255,0.25)' }}>
          <View style={{ height: 6, width: `${pct}%`, backgroundColor: colors.accent }} />
        </View>

        {checkinSecs !== null && (
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(10,12,18,0.72)',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
              padding: 20,
            }}>
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>Still here? Tap in {checkinSecs}s</Text>
            <Button title="I'm here ✓" onPress={checkIn} style={{ width: undefined, paddingHorizontal: 28, paddingVertical: 14 }} />
          </View>
        )}
      </View>

      <Text style={{ textAlign: 'center', color: colors.dim, fontSize: 13, marginBottom: 14 }}>
        Staked <Text style={{ color: colors.accent }}>●</Text>
        <Text style={{ fontWeight: '700' }}>{sel.stake}</Text> · stay in the app the whole time
      </Text>
      <Button title="Leave early (forfeit stake)" variant="coral" onPress={() => finish('forfeit')} />
    </Screen>
  );
}
