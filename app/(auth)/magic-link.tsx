/**
 * Magic Link Login — Email-based passwordless auth
 */
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';
import { Colors } from '../../constants/colors';
import { Layout } from '../../constants/layout';
import { requestMagicLink } from '../../lib/v2Features';
import { useLanguage } from '../../context/LanguageContext';
import type { Language } from '../../constants/translations';

const TEXTS: Record<Language, {
  invalidEmail: string; error: string; sendFailed: string; checkEmail: string; sentTo: (email: string) => string;
  backToLogin: string; title: string; subtitle: string; placeholder: string; send: string; usePassword: string;
}> = {
  cz: {
    invalidEmail: 'Neplatný e-mail',
    error: 'Chyba',
    sendFailed: 'Magic link se nepodařilo odeslat. Zkuste klasické přihlášení.',
    checkEmail: 'Zkontrolujte e-mail',
    sentTo: (e) => `Odeslali jsme přihlašovací odkaz na ${e}. Klikněte na odkaz v e-mailu.`,
    backToLogin: 'Zpět na přihlášení',
    title: 'Přihlášení e-mailem',
    subtitle: 'Pošleme vám odkaz, kliknutím na který se automaticky přihlásíte.',
    placeholder: 'vas@email.cz',
    send: 'Poslat magic link',
    usePassword: 'Použít heslo',
  },
  en: {
    invalidEmail: 'Invalid email',
    error: 'Error',
    sendFailed: 'The magic link could not be sent. Try signing in with your password.',
    checkEmail: 'Check your email',
    sentTo: (e) => `We sent a sign-in link to ${e}. Click the link in the email.`,
    backToLogin: 'Back to sign in',
    title: 'Sign in with email',
    subtitle: 'We will send you a link — tap it to sign in automatically.',
    placeholder: 'you@email.com',
    send: 'Send magic link',
    usePassword: 'Use password',
  },
  de: {
    invalidEmail: 'Ungültige E-Mail',
    error: 'Fehler',
    sendFailed: 'Der Magic Link konnte nicht gesendet werden. Versuchen Sie die Anmeldung mit Passwort.',
    checkEmail: 'Prüfen Sie Ihre E-Mails',
    sentTo: (e) => `Wir haben einen Anmeldelink an ${e} gesendet. Klicken Sie auf den Link in der E-Mail.`,
    backToLogin: 'Zurück zur Anmeldung',
    title: 'Anmeldung per E-Mail',
    subtitle: 'Wir senden Ihnen einen Link, mit dem Sie automatisch angemeldet werden.',
    placeholder: 'ihre@email.de',
    send: 'Magic Link senden',
    usePassword: 'Passwort verwenden',
  },
  pl: {
    invalidEmail: 'Nieprawidłowy e-mail',
    error: 'Błąd',
    sendFailed: 'Nie udało się wysłać magic linku. Spróbuj zalogować się hasłem.',
    checkEmail: 'Sprawdź e-mail',
    sentTo: (e) => `Wysłaliśmy link do logowania na adres ${e}. Kliknij link w wiadomości.`,
    backToLogin: 'Powrót do logowania',
    title: 'Logowanie przez e-mail',
    subtitle: 'Wyślemy Ci link — po jego kliknięciu zalogujesz się automatycznie.',
    placeholder: 'twoj@email.pl',
    send: 'Wyślij magic link',
    usePassword: 'Użyj hasła',
  },
  hr: {
    invalidEmail: 'Nevaljana e-pošta',
    error: 'Pogreška',
    sendFailed: 'Magic link nije bilo moguće poslati. Pokušajte se prijaviti lozinkom.',
    checkEmail: 'Provjerite e-poštu',
    sentTo: (e) => `Poslali smo poveznicu za prijavu na ${e}. Kliknite na poveznicu u e-poruci.`,
    backToLogin: 'Natrag na prijavu',
    title: 'Prijava e-poštom',
    subtitle: 'Poslat ćemo Vam poveznicu — klikom na nju automatski ćete se prijaviti.',
    placeholder: 'vasa@email.hr',
    send: 'Pošalji magic link',
    usePassword: 'Koristi lozinku',
  },
};

export default function MagicLinkScreen() {
  const { colors } = useTheme();
  const { language } = useLanguage();
  const tx = TEXTS[language];
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const send = async () => {
    if (!email.trim().includes('@')) {
      Alert.alert(tx.invalidEmail);
      return;
    }
    setSubmitting(true);
    const res = await requestMagicLink(email.trim().toLowerCase());
    setSubmitting(false);
    if (res.ok && res.data?.success) {
      setSent(true);
    } else {
      Alert.alert(tx.error, tx.sendFailed);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.content}>
          <Ionicons name="mail" size={48} color={Colors.brand.accentGreen} />
          {sent ? (
            <>
              <Text style={[styles.title, { color: colors.text }]}>{tx.checkEmail}</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {tx.sentTo(email)}
              </Text>
              <TouchableOpacity onPress={() => router.replace('/(auth)/login')} style={[styles.btn, { backgroundColor: Colors.brand.accentGreen }]}>
                <Text style={styles.btnText}>{tx.backToLogin}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={[styles.title, { color: colors.text }]}>{tx.title}</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {tx.subtitle}
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder={tx.placeholder}
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
              />
              <TouchableOpacity
                onPress={send}
                disabled={submitting}
                style={[styles.btn, { backgroundColor: Colors.brand.accentGreen, opacity: submitting ? 0.6 : 1 }]}
              >
                {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>{tx.send}</Text>}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.back()}>
                <Text style={[styles.altLink, { color: colors.textSecondary }]}>{tx.usePassword}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Layout.spacing.lg, gap: 12 },
  title: { fontSize: 26, fontWeight: '700', marginTop: 8 },
  subtitle: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 12 },
  input: { width: '100%', borderWidth: 1, borderRadius: 12, padding: 16, fontSize: 16 },
  btn: { width: '100%', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  altLink: { fontSize: 14, marginTop: 12, textDecorationLine: 'underline' },
});
