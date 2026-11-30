import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { Card, Choice, H1, Muted, Screen, colors, styles } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import type { StudySession, Transaction } from '@/lib/types';

const STATUS_LABEL: Record<StudySession['status'], string> = {
  active: 'In progress',
  success: 'Finished',
  forfeit: 'Gave up',
  cheat: 'Flagged',
};
const STATUS_COLOR: Record<StudySession['status'], string> = {
  active: colors.primary,
  success: colors.success,
  forfeit: colors.danger,
  cheat: colors.warn,
};

const TABS: ('Sessions' | 'Coins')[] = ['Sessions', 'Coins'];
const when = (iso: string) => new Date(iso).toLocaleString();

export default function History() {
  const [tab, setTab] = useState<'Sessions' | 'Coins'>('Sessions');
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
      <H1>History</H1>
      <Choice options={TABS} value={tab} onChange={setTab} />
      {tab === 'Sessions' ? (
        <Card>
          {sessions.length === 0 && <Muted>No sessions yet.</Muted>}
          {sessions.map((s) => (
            <View key={s.id} style={[styles.row, { paddingVertical: 6 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, color: colors.text }}>
                  {s.duration_min} min · {s.stake ? `${s.stake} coins` : 'practice'}
                </Text>
                <Muted>{when(s.started_at)}</Muted>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: STATUS_COLOR[s.status], fontWeight: '600' }}>{STATUS_LABEL[s.status]}</Text>
                {s.stake > 0 && s.payout !== null && <Muted>{s.payout} back</Muted>}
              </View>
            </View>
          ))}
        </Card>
      ) : (
        <Card>
          {txns.length === 0 && <Muted>No coin movements yet.</Muted>}
          {txns.map((t) => (
            <View key={t.id} style={[styles.row, { paddingVertical: 6 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, color: colors.text }}>{t.note ?? t.type}</Text>
                <Muted>
                  {t.type} · {when(t.created_at)}
                </Muted>
              </View>
              <Text style={{ fontWeight: '600', color: t.amount >= 0 ? colors.success : colors.danger }}>
                {t.amount >= 0 ? '+' : ''}
                {t.amount}
              </Text>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
