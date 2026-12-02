import { router } from 'expo-router';
import { View } from 'react-native';

import { RoomScene } from '@/components/RoomScene';
import { Badge, Button, Card, Coin, FadeIn, Icon, Row, Screen, SectionHeader, Stat, T } from '@/components/ui';
import { useAccount } from '@/lib/account';
import { SESSION_STATUS, computeStats, formatMinutes, useSessions } from '@/lib/stats';
import { color, radius, space } from '@/theme/tokens';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Late night';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

const HOW = [
  { icon: 'lock', title: 'Commit', body: 'Put Focus Coins on the line for a set length of time.' },
  { icon: 'smartphone', title: 'Stay present', body: 'Keep Study Stake open and answer the occasional check-in.' },
  { icon: 'award', title: 'Earn it back', body: 'Finish and your stake returns, plus a share of what others forfeited.' },
] as const;

export default function Focus() {
  const { wallet, equipped, activeSession, catalog, config } = useAccount();
  const sessions = useSessions();
  const stats = sessions ? computeStats(sessions) : null;
  const recent = (sessions ?? []).filter((s) => s.status !== 'active').slice(0, 3);
  const roomName = catalog.find((c) => c.item_type === 'room' && c.item_id === equipped?.room_id)?.name ?? 'Your library';
  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <Screen>
      <FadeIn style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View style={{ gap: 4 }}>
          <T variant="overline">{date}</T>
          <T variant="title">{greeting()}</T>
        </View>
        <View style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: color.surfaceRaised, borderWidth: 1, borderColor: color.border }}>
          <Coin amount={wallet?.balance ?? '–'} />
        </View>
      </FadeIn>

      <FadeIn delay={80}>
        <View style={{ borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: color.border }}>
          <RoomScene roomId={equipped?.room_id} outfitId={equipped?.outfit_id} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.lg, backgroundColor: color.surface }}>
            <View style={{ gap: 2 }}>
              <T variant="heading">{roomName}</T>
              <T variant="caption">{stats?.streak ? `${stats.streak}-day streak` : 'Your study room'}</T>
            </View>
            {stats && stats.streak > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="zap" size={15} tint={color.accent} />
                <T variant="label" style={{ color: color.accent }}>{stats.streak}</T>
              </View>
            )}
          </View>
        </View>
      </FadeIn>

      <FadeIn delay={140}>
        {activeSession ? (
          <Card raised style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T variant="label">Session in progress</T>
              <Badge label={activeSession.stake ? `${activeSession.stake} staked` : 'Practice'} tone="accent" />
            </View>
            <T variant="caption">{activeSession.duration_min}-minute session. Return before the timer ends to claim it.</T>
            <Button title="Return to session" icon="arrow-right" onPress={() => router.push(`/session/${activeSession.id}`)} />
          </Card>
        ) : (
          <Button title="Begin a focus session" icon="play" onPress={() => router.push('/setup')} />
        )}
      </FadeIn>

      {wallet?.staked_paused ? (
        <Card style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start', borderColor: color.dangerSoft }}>
          <Icon name="pause-circle" size={18} tint={color.danger} />
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="label">Staked sessions paused</T>
            <T variant="caption">You have {config?.strike_limit ?? 3} strikes. Practice sessions are still open, and you can appeal a flag from Profile.</T>
          </View>
        </Card>
      ) : null}

      <SectionHeader title="Today" />
      <FadeIn delay={200} style={{ flexDirection: 'row', gap: space.md }}>
        <Stat label="Focused" icon="clock" value={stats ? formatMinutes(stats.todayMinutes) : '–'} />
        <Stat label="Sessions" icon="check-circle" value={stats ? String(stats.todaySessions) : '–'} />
        <Stat label="Streak" icon="zap" value={stats ? `${stats.streak}d` : '–'} />
      </FadeIn>

      {sessions && sessions.length === 0 ? (
        <>
          <SectionHeader title="How it works" />
          <Card style={{ gap: space.xs }}>
            {HOW.map((h, i) => (
              <Row key={h.title} icon={h.icon} iconTint={color.accent} title={h.title} subtitle={h.body} last={i === HOW.length - 1} />
            ))}
          </Card>
        </>
      ) : (
        <>
          <SectionHeader title="Recent sessions" action="See all" onAction={() => router.navigate('/progress')} />
          <Card style={{ paddingVertical: space.xs }}>
            {recent.map((s, i) => {
              const st = SESSION_STATUS[s.status];
              const delta = s.status === 'success' ? (s.payout ?? s.stake) - s.stake : s.status === 'forfeit' ? -s.stake : 0;
              return (
                <Row
                  key={s.id}
                  icon={st.icon}
                  iconTint={st.tone === 'success' ? color.success : st.tone === 'danger' ? color.danger : color.textSecondary}
                  title={`${s.duration_min} min${s.stake ? '' : ' · practice'}`}
                  subtitle={`${st.label} · ${new Date(s.started_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}
                  right={s.stake ? <T variant="label" style={{ color: delta > 0 ? color.success : delta < 0 ? color.danger : color.textSecondary }}>{delta > 0 ? `+${delta}` : delta}</T> : undefined}
                  last={i === recent.length - 1}
                />
              );
            })}
          </Card>
        </>
      )}
    </Screen>
  );
}
