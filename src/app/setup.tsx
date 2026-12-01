import { router } from 'expo-router';
import { Alert, Pressable, Text, View } from 'react-native';

import { Button, Card, Chip, H2, SectionTitle, Screen, colors, styles } from '@/components/ui';
import { DUR_OPTS, STAKE_OPTS, roomById, useGame } from '@/lib/game';

export default function Setup() {
  const { state, sel, setSel, startSession } = useGame();

  function go() {
    if (sel.stake > state.balance) {
      Alert.alert('', 'That stake is more than your balance.');
      return;
    }
    startSession();
    router.replace('/session');
  }

  const b = (n: number) => <Text style={{ fontWeight: '700' }}>●{n}</Text>;

  return (
    <Screen>
      <H2 style={{ marginBottom: 4 }}>Set up your session</H2>
      <Text style={{ color: colors.dim, fontSize: 16, marginBottom: 18 }}>
        Pick a length and a stake. Both lock in once you start.
      </Text>

      <SectionTitle>Length</SectionTitle>
      <View style={styles.chipRow}>
        {DUR_OPTS.map((d) => (
          <Chip key={d} label={`${d} min`} selected={sel.dur === d} onPress={() => setSel({ ...sel, dur: d })} />
        ))}
      </View>

      <SectionTitle>Stake</SectionTitle>
      <View style={styles.chipRow}>
        {STAKE_OPTS.map((s) => (
          <Chip key={s} label={`● ${s}`} selected={sel.stake === s} onPress={() => setSel({ ...sel, stake: s })} />
        ))}
      </View>

      <SectionTitle>Room</SectionTitle>
      <View style={styles.chipRow}>
        {state.owned.room.map((rid) => (
          <Chip key={rid} label={roomById(rid).name} selected={sel.room === rid} onPress={() => setSel({ ...sel, room: rid })} />
        ))}
      </View>

      <View style={[styles.row, { paddingVertical: 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '600', fontSize: 16, color: colors.text }}>Demo speed</Text>
          <Text style={{ color: colors.dim, fontSize: 13 }}>Runs 10× faster so you can test the flow now</Text>
        </View>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: sel.demo }}
          onPress={() => setSel({ ...sel, demo: !sel.demo })}
          style={{
            width: 44,
            height: 26,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: sel.demo ? colors.accentSoft : colors.surface2,
          }}>
          <View
            style={{
              position: 'absolute',
              top: 2,
              left: sel.demo ? 20 : 2,
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: sel.demo ? colors.accent : colors.dim,
            }}
          />
        </Pressable>
      </View>

      <Card style={{ marginVertical: 14 }}>
        <Text style={{ color: colors.text, fontSize: 16, lineHeight: 23 }}>
          If you finish: stake back + a share of what others forfeit.{'\n'}
          If you leave early: you forfeit {b(sel.stake)}, split among everyone who finishes.{'\n'}
          If you're flagged: full refund of {b(sel.stake)} + 1 strike.
        </Text>
      </Card>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Back" variant="ghost" onPress={() => router.back()} style={{ flex: 1, width: undefined }} />
        <Button title="Lock in & start" onPress={go} style={{ flex: 1, width: undefined }} />
      </View>
    </Screen>
  );
}
