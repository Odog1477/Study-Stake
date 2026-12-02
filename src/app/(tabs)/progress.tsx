import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Card, Choice, EmptyState, FadeIn, Icon, ProgressBar, Row, Screen, SectionHeader, Stat, T, type IconName } from '@/components/ui';
import { SESSION_STATUS, computeStats, formatMinutes, useSessions } from '@/lib/stats';
import { supabase } from '@/lib/supabase';
import type { Transaction } from '@/lib/types';
import { color, radius, space } from '@/theme/tokens';

const TX_LABEL: Record<Transaction['type'], string> = { stake: 'Stake', payout: 'Payout', refund: 'Refund', purchase: 'Purchase' };
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function Progress() {
  const sessions = useSessions();
  const [tab, setTab] = useState<'Sessions' | 'Coins'>('Sessions');
  const [txns, setTxns] = useState<Transaction[] | null>(null);
  const stats = sessions ? computeStats(sessions) : null;

  useFocusEffect(
    useCallback(() => {
      supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(100).then(({ data }) => setTxns(data ?? []));
    }, []),
  );

  const maxDay = Math.max(30, ...(stats?.week.map((d) => d.minutes) ?? [0]));
  const milestones: { icon: IconName; title: string; value: number; goal: number; fmt?: (n: number) => string }[] = stats
    ? [
        { icon: 'flag', title: 'First session', value: stats.completed, goal: 1 },
        { icon: 'layers', title: 'Ten sessions', value: stats.completed, goal: 10 },
        { icon: 'clock', title: 'Ten focused hours', value: stats.totalMinutes, goal: 600, fmt: formatMinutes },
        { icon: 'zap', title: 'Seven-day streak', value: stats.bestStreak, goal: 7, fmt: (n) => `${n}d` },
      ]
    : [];

  return (
    <Screen>
      <FadeIn style={{ gap: 4 }}>
        <T variant="overline">Your record</T>
        <T variant="title">Progress</T>
      </FadeIn>

      <FadeIn delay={80} style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Stat label="Focused" icon="clock" value={stats ? formatMinutes(stats.totalMinutes) : '–'} />
          <Stat label="Completed" icon="check-circle" value={stats ? String(stats.completed) : '–'} />
        </View>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Stat label="Completion" icon="percent" value={stats?.completionRate == null ? '–' : `${Math.round(stats.completionRate * 100)}%`} />
          <Stat label="Best streak" icon="zap" value={stats ? `${stats.bestStreak}d` : '–'} />
        </View>
      </FadeIn>

      <SectionHeader title="This week" />
      <Card style={{ gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 120 }}>
          {(stats?.week ?? []).map((d, i) => (
            <View key={i} style={{ alignItems: 'center', gap: space.sm, flex: 1 }}>
              <View
                style={{
                  width: 18,
                  height: Math.max(4, (d.minutes / maxDay) * 96),
                  borderRadius: 6,
                  backgroundColor: d.minutes ? (d.isToday ? color.accent : color.sage) : color.border,
                }}
              />
              <T variant="caption" style={{ color: d.isToday ? color.text : color.textMuted, fontSize: 12 }}>{d.label}</T>
            </View>
          ))}
        </View>
        <T variant="caption">
          {stats ? `${formatMinutes(stats.week.reduce((a, d) => a + d.minutes, 0))} focused in the last seven days` : ' '}
        </T>
      </Card>

      <SectionHeader title="Milestones" />
      <Card style={{ gap: space.lg }}>
        {milestones.map((m) => {
          const done = m.value >= m.goal;
          const f = m.fmt ?? String;
          return (
            <View key={m.title} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{ width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? color.accentSoft : color.surfaceHigh }}>
                <Icon name={done ? 'award' : m.icon} size={16} tint={done ? color.accent : color.textMuted} />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T variant="label" style={{ color: done ? color.text : color.textSecondary }}>{m.title}</T>
                  <T variant="caption">{done ? 'Earned' : `${f(m.value)} / ${f(m.goal)}`}</T>
                </View>
                <ProgressBar value={m.value / m.goal} />
              </View>
            </View>
          );
        })}
      </Card>

      <SectionHeader title="History" />
      <Choice options={['Sessions', 'Coins'] as const} value={tab} onChange={setTab} equal />
      <Card style={{ paddingVertical: space.xs }}>
        {tab === 'Sessions' ? (
          sessions?.length === 0 ? (
            <EmptyState icon="book" title="No sessions yet" body="Your completed and forfeited sessions will appear here." />
          ) : (
            (sessions ?? []).slice(0, 50).map((s, i, arr) => {
              const st = SESSION_STATUS[s.status];
              return (
                <Row
                  key={s.id}
                  icon={st.icon}
                  iconTint={st.tone === 'success' ? color.success : st.tone === 'danger' ? color.danger : color.textSecondary}
                  title={`${s.duration_min} min · ${s.stake ? `${s.stake} staked` : 'practice'}`}
                  subtitle={`${st.label} · ${when(s.started_at)}`}
                  right={s.stake > 0 && s.payout !== null ? <T variant="caption">{s.payout} back</T> : undefined}
                  last={i === arr.length - 1}
                />
              );
            })
          )
        ) : txns?.length === 0 ? (
          <EmptyState icon="list" title="No coin movements yet" body="Stakes, payouts, refunds and purchases are all recorded here." />
        ) : (
          (txns ?? []).map((t, i, arr) => (
            <Row
              key={t.id}
              icon={t.amount >= 0 ? 'arrow-down-left' : 'arrow-up-right'}
              iconTint={t.amount >= 0 ? color.success : color.textSecondary}
              title={t.note ?? TX_LABEL[t.type]}
              subtitle={`${TX_LABEL[t.type]} · ${when(t.created_at)}`}
              right={<T variant="label" style={{ color: t.amount >= 0 ? color.success : color.text }}>{t.amount > 0 ? `+${t.amount}` : t.amount}</T>}
              last={i === arr.length - 1}
            />
          ))
        )}
      </Card>
    </Screen>
  );
}
