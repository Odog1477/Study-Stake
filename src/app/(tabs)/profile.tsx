import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View } from 'react-native';

import { Badge, Button, Card, Coin, FadeIn, Row, Screen, SectionHeader, T } from '@/components/ui';
import { useAccount } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { Appeal, StudySession } from '@/lib/types';
import { color, font, radius, space } from '@/theme/tokens';

const FLAG: Record<string, string> = { left_app: 'Left the app', missed_checkin: 'Missed a check-in', no_completion: 'Not claimed in time' };

export default function Profile() {
  const { session } = useAuth();
  const { wallet, config } = useAccount();
  const [flagged, setFlagged] = useState<StudySession[]>([]);
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [appealing, setAppealing] = useState<StudySession | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    supabase.from('sessions').select('*').eq('status', 'cheat').gt('stake', 0).order('started_at', { ascending: false }).limit(20).then(({ data }) => setFlagged(data ?? []));
    supabase.from('appeals').select('id,session_id,status,created_at').then(({ data }) => setAppeals(data ?? []));
  }, []);
  useFocusEffect(load);

  async function submitAppeal() {
    if (!appealing || !message.trim()) return;
    setBusy(true);
    const { error } = await supabase.rpc('submit_appeal', { p_session: appealing.id, p_message: message });
    setBusy(false);
    if (error) Alert.alert('Could not submit', errorMessage(error));
    else {
      setAppealing(null);
      setMessage('');
      load();
      Alert.alert('Appeal sent', 'A person will review it. If it is approved, the strike is removed.');
    }
  }

  function signOut() {
    Alert.alert('Sign out?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  }

  const email = session?.user.email ?? '';
  const since = session?.user.created_at ? new Date(session.user.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : '';
  const limit = config?.strike_limit ?? 3;
  const strikes = wallet?.strikes ?? 0;

  return (
    <Screen>
      <FadeIn style={{ gap: 4 }}>
        <T variant="overline">Account</T>
        <T variant="title">Profile</T>
      </FadeIn>

      <FadeIn delay={80}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: color.surfaceHigh, borderWidth: 1, borderColor: color.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
            <T variant="heading" style={{ color: color.accent }}>{email.charAt(0).toUpperCase() || '·'}</T>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="bodyMedium" numberOfLines={1}>{email}</T>
            {since ? <T variant="caption">Member since {since}</T> : null}
          </View>
        </Card>
      </FadeIn>

      <SectionHeader title="Wallet" />
      <Card style={{ gap: space.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ gap: 6 }}>
            <T variant="overline">Focus Coins</T>
            <Coin amount={wallet?.balance ?? '–'} size="lg" />
          </View>
          <View style={{ gap: 8, alignItems: 'flex-end' }}>
            <T variant="overline">Strikes</T>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {Array.from({ length: limit }, (_, i) => (
                <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i < strikes ? color.danger : color.border }} />
              ))}
            </View>
          </View>
        </View>
        <T variant="caption">
          {wallet?.staked_paused
            ? 'Staked sessions are paused. Practice sessions still work, and an approved appeal removes a strike.'
            : 'Focus Coins are earned by studying. A flagged session is always refunded, but adds a strike.'}
        </T>
      </Card>

      <Card style={{ paddingVertical: space.xs }}>
        <Row icon="shopping-bag" title="Shop" subtitle="Rooms and outfits" onPress={() => router.push('/shop')} />
        <Row icon="bar-chart-2" title="Session history" subtitle="Sessions and coin movements" onPress={() => router.navigate('/progress')} last={!__DEV__} />
        {__DEV__ && <Row icon="box" title="World lab" subtitle="Developer 3D performance test" onPress={() => router.push('/world-lab')} last />}
      </Card>

      {flagged.length > 0 && (
        <>
          <SectionHeader title="Flagged sessions" />
          <Card style={{ paddingVertical: space.xs }}>
            {flagged.map((s, i) => {
              const a = appeals.find((x) => x.session_id === s.id);
              return (
                <Row
                  key={s.id}
                  icon="flag"
                  title={`${s.duration_min} min · ${s.stake} staked`}
                  subtitle={`${FLAG[s.flag_reason ?? ''] ?? 'Flagged'} · ${new Date(s.started_at).toLocaleDateString()}`}
                  right={a ? <Badge label={`Appeal ${a.status}`} tone={a.status === 'approved' ? 'success' : a.status === 'denied' ? 'danger' : 'neutral'} /> : <Button title="Appeal" size="sm" variant="secondary" onPress={() => setAppealing(s)} />}
                  last={i === flagged.length - 1}
                />
              );
            })}
          </Card>
        </>
      )}

      <Button title="Sign out" variant="ghost" icon="log-out" onPress={signOut} />
      <T variant="caption" style={{ textAlign: 'center', color: color.textMuted }}>Study Stake {Constants.expoConfig?.version ?? ''}</T>

      <Modal visible={!!appealing} transparent animationType="slide" onRequestClose={() => setAppealing(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: color.overlay }}>
          <Pressable style={{ flex: 1 }} onPress={() => setAppealing(null)} accessibilityLabel="Close" />
          <View style={{ backgroundColor: color.surfaceRaised, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, gap: space.md, paddingBottom: space.xxxl }}>
            <T variant="heading">Appeal this flag</T>
            <T variant="caption">Tell us what happened. A person reviews every appeal.</T>
            <TextInput
              value={message}
              onChangeText={setMessage}
              multiline
              maxLength={1000}
              placeholder="A phone call pulled me out of the app"
              placeholderTextColor={color.textMuted}
              style={{ minHeight: 110, textAlignVertical: 'top', color: color.text, fontFamily: font.regular, fontSize: 16, backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, padding: space.lg }}
            />
            <Button title="Submit appeal" onPress={submitAppeal} loading={busy} disabled={!message.trim()} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}
