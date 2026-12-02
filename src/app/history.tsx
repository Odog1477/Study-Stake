import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { Card, Dim, Header, Screen, Tabs, colors, styles } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import type { StudySession, Transaction } from '@/lib/types';

const STATUS: Record<StudySession['status'], { label: string; color: string }> = {
  active: { label: 'In progress', color: colors.dim },
  success: { label: 'Completed', color: colors.mint },
  forfeit: { label: 'Forfeited', color: colors.coral },
  cheat: { label: 'Flagged — refunded', color: colors.accent },
};
const TABS = ['sessions', 'coins'] as const;
const when = (iso: string) => new Date(iso).toLocaleString();

export default function History() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('sessions');
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [txns, setTxns] = useState<Transaction[]>([]);

  useFocusEffect(
    useCallback(() => {
      supabase
        .from('sessions')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(50)
        .then(({ data }) => setSessions(data ?? []));
      supabase
        .from('transactions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100)
        .then(({ data }) => setTxns(data ?? []));
    }, []),
  );

  return (
    <Screen>
      <Header title="History" onBack={() => router.back()} />
      <Tabs options={TABS} value={tab} onChange={setTab} label={(t) => (t === 'sessions' ? 'Sessions' : 'Coins')} />

      {tab === 'sessions' ? (
        <>
          {sessions.length === 0 && (
            <Card>
              <Dim>No sessions yet.</Dim>
            </Card>
          )}
          {sessions.map((s) => (
            <Card key={s.id}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600', color: colors.text }}>
                    {s.duration_min} min · {s.stake ? `●${s.stake}` : 'Practice'}
                  </Text>
                  <Dim style={{ fontSize: 13 }}>{when(s.started_at)}</Dim>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: STATUS[s.status].color, fontWeight: '600' }}>{STATUS[s.status].label}</Text>
                  {s.stake > 0 && s.payout !== null && <Dim style={{ fontSize: 13 }}>●{s.payout} back</Dim>}
                </View>
              </View>
            </Card>
          ))}
        </>
      ) : (
        <>
          {txns.length === 0 && (
            <Card>
              <Dim>No coin movements yet.</Dim>
            </Card>
          )}
          {txns.map((t) => (
            <Card key={t.id}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600', color: colors.text }}>{t.note ?? t.type}</Text>
                  <Dim style={{ fontSize: 13 }}>
                    {t.type} · {when(t.created_at)}
                  </Dim>
                </View>
                <Text style={{ fontWeight: '700', color: t.amount >= 0 ? colors.mint : colors.coral }}>
                  {t.amount >= 0 ? '+' : ''}
                  {t.amount}
                </Text>
              </View>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
