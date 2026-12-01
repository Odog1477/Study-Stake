import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Modal, Text, TextInput, View } from 'react-native';

import { Button, Card, Dim, Header, Screen, colors, styles } from '@/components/ui';
import { useAccount } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { Appeal, StudySession } from '@/lib/types';

export default function Profile() {
  const { session } = useAuth();
  const { wallet, config } = useAccount();
  const [flagged, setFlagged] = useState<StudySession[]>([]);
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [appealing, setAppealing] = useState<StudySession | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    supabase
      .from('sessions')
      .select('*')
      .eq('status', 'cheat')
      .gt('stake', 0)
      .order('started_at', { ascending: false })
      .limit(20)
      .then(({ data }) => setFlagged(data ?? []));
    supabase
      .from('appeals')
      .select('id,session_id,status,created_at')
      .then(({ data }) => setAppeals(data ?? []));
  }, []);
  useFocusEffect(load);

  async function submitAppeal() {
    if (!appealing || !message.trim()) return;
    setBusy(true);
    const { error } = await supabase.rpc('submit_appeal', { p_session: appealing.id, p_message: message });
    setBusy(false);
    if (error) Alert.alert('Could not submit', errorMessage(error));
    else {
      Alert.alert('Appeal sent', 'We will review it. If approved, the strike is removed.');
      setAppealing(null);
      setMessage('');
      load();
    }
  }

  const appealFor = (id: string) => appeals.find((a) => a.session_id === id);

  return (
    <Screen>
      <Header title="Account" onBack={() => router.back()} />
      <Card>
        <Dim>Signed in as</Dim>
        <Text style={{ fontSize: 16, color: colors.text }}>{session?.user.email}</Text>
      </Card>
      <Card>
        <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>
          Strikes: {wallet?.strikes ?? 0} / {config?.strike_limit ?? 3}
        </Text>
        <Dim>
          {wallet?.staked_paused
            ? 'Staked sessions are paused. Practice mode is still available. An approved appeal removes a strike.'
            : 'A strike is added when a staked session is flagged. Flagged stakes are always refunded.'}
        </Dim>
      </Card>
      <Card>
        <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>Flagged sessions</Text>
        {flagged.length === 0 && <Dim>None. Keep it up.</Dim>}
        {flagged.map((s) => {
          const a = appealFor(s.id);
          return (
            <View key={s.id} style={[styles.row, { paddingVertical: 6 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text }}>
                  {s.duration_min} min · {s.stake} coins · {s.flag_reason?.replace('_', ' ')}
                </Text>
                <Dim>{new Date(s.started_at).toLocaleString()}</Dim>
              </View>
              <View style={{ width: 110 }}>
                {a ? <Dim>Appeal {a.status}</Dim> : <Button title="Appeal" variant="ghost" onPress={() => setAppealing(s)} />}
              </View>
            </View>
          );
        })}
      </Card>
      <Button title="Sign out" variant="ghost" onPress={() => supabase.auth.signOut()} />

      <Modal visible={!!appealing} transparent animationType="slide" onRequestClose={() => setAppealing(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: 32 }}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>Appeal this flag</Text>
            <Dim>Tell us what happened. A person reviews every appeal.</Dim>
            <TextInput
              style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]}
              multiline
              maxLength={1000}
              value={message}
              onChangeText={setMessage}
              placeholder="e.g. A phone call pulled me out of the app"
              placeholderTextColor={colors.dim}
            />
            <Button title="Submit appeal" onPress={submitAppeal} loading={busy} disabled={!message.trim()} />
            <Button title="Cancel" variant="ghost" onPress={() => setAppealing(null)} />
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}
