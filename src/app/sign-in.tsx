import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';

import { RoomScene } from '@/components/RoomScene';
import { Button, FadeIn, Screen, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { color, font, radius, space } from '@/theme/tokens';

function explain(e: unknown) {
  const msg = (e as Error)?.message ?? String(e);
  if (/network request failed|fetch failed|failed to fetch/i.test(msg)) {
    return "We couldn't reach Study Stake. Check your connection and try again.";
  }
  if (/rate limit/i.test(msg)) return 'Too many attempts. Wait a few minutes and try again.';
  return msg;
}

const input = {
  minHeight: 52,
  paddingHorizontal: space.lg,
  borderRadius: radius.md,
  borderWidth: 1,
  borderColor: color.border,
  backgroundColor: color.surface,
  color: color.text,
  fontFamily: font.regular,
  fontSize: 16,
} as const;

export default function SignIn() {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim() || password.length < 6) {
      Alert.alert('Check your details', 'Enter your email and a password of at least 6 characters.');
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
      Alert.alert(mode === 'sign-in' ? "Couldn't sign in" : "Couldn't create account", explain(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['top', 'left', 'right', 'bottom']} contentStyle={{ paddingTop: space.xl }}>
        <FadeIn>
          <View style={{ borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: color.border }}>
            <RoomScene />
          </View>
        </FadeIn>
        <FadeIn delay={100} style={{ gap: space.sm, marginTop: space.sm }}>
          <T variant="hero">Study Stake</T>
          <T variant="body" style={{ color: color.textSecondary }}>
            Commit to your focus. Earn it back by staying with it.
          </T>
        </FadeIn>
        <FadeIn delay={180} style={{ gap: space.md }}>
          <TextInput
            style={input}
            placeholder="Email"
            placeholderTextColor={color.textMuted}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={input}
            placeholder="Password"
            placeholderTextColor={color.textMuted}
            secureTextEntry
            autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
          />
          <Button title={mode === 'sign-in' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} />
          <Pressable accessibilityRole="button" onPress={() => setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')} style={{ padding: space.sm }}>
            <T variant="caption" style={{ textAlign: 'center' }}>
              {mode === 'sign-in' ? 'New to Study Stake? ' : 'Already have an account? '}
              <T variant="caption" style={{ color: color.accent }}>{mode === 'sign-in' ? 'Create an account' : 'Sign in'}</T>
            </T>
          </Pressable>
        </FadeIn>
      </Screen>
    </KeyboardAvoidingView>
  );
}
