import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { Button, Card, Dim, Screen, colors, styles } from '@/components/ui';
import { supabase } from '@/lib/supabase';

function explain(e: unknown) {
  const msg = (e as Error)?.message ?? String(e);
  if (/network request failed|fetch failed|failed to fetch/i.test(msg)) {
    return (
      `Couldn't reach the StudyStake server at ${process.env.EXPO_PUBLIC_SUPABASE_URL}.\n\n` +
      'Check that Supabase is running on your computer and that your phone is on the same Wi-Fi.'
    );
  }
  return msg;
}

export default function SignIn() {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email || password.length < 6) {
      Alert.alert('Check your details', 'Enter an email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'sign-in') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        if (!data.session) {
          Alert.alert('Confirm your email', 'We sent you a link. Open it, then sign in here.');
          setMode('sign-in');
        }
      }
    } catch (e) {
      Alert.alert('Could not continue', explain(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen topBar={false}>
        <View
          style={{
            backgroundImage: `linear-gradient(155deg, ${colors.accentSoft}, ${colors.surface})`,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 24,
            padding: 24,
            marginTop: 24,
            gap: 6,
          }}>
          <Text style={{ fontSize: 34, fontWeight: '700', color: colors.text }}>
            <Text style={{ color: colors.accent }}>● </Text>StudyStake
          </Text>
          <Dim>Stake coins on a focused study session. Finish clean and win a share of the pool.</Dim>
        </View>

        <Card style={{ gap: 12 }}>
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor={colors.dim}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor={colors.dim}
            secureTextEntry
            autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            value={password}
            onChangeText={setPassword}
          />
          <Button title={mode === 'sign-in' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} />
        </Card>

        <Pressable accessibilityRole="button" onPress={() => setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')}>
          <Text style={{ color: colors.accent, textAlign: 'center', padding: 8, fontWeight: '600' }}>
            {mode === 'sign-in' ? 'New here? Create an account' : 'Have an account? Sign in'}
          </Text>
        </Pressable>
      </Screen>
    </KeyboardAvoidingView>
  );
}
