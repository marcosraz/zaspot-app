/**
 * Login Screen
 * Email/password authentication with validation
 */

import { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../constants/colors';
import { Layout } from '../../constants/layout';

// Configure GoogleSignin once at module load. The webClientId tells Google
// to issue id_tokens with that audience — our backend verifies tokens against
// this audience. iOS uses iosClientId for the native Sign-In dialog; Android
// uses webClientId + the package's SHA-1 (registered in Google Cloud).
GoogleSignin.configure({
  // Hardcoded fallbacks: OAuth client IDs are public-by-design (baked into the
  // APK either way — protection comes from the Google Cloud package+SHA-1
  // restriction, same rationale as the Maps key in app.config.ts). Without these
  // the env vars are `undefined` in EAS/sideload builds (no .env, no eas.json
  // env block) → webClientId undefined → Google login silently fails for anyone
  // who didn't build with a local .env. The web client = backend GOOGLE_CLIENT_ID.
  webClientId:
    process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB ||
    '819686551727-dp9d0ph5hn0hql6c1lgj8en6dqoo3rsp.apps.googleusercontent.com',
  iosClientId:
    process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_IOS ||
    '819686551727-lfjt408d3liucikppjtoqpjs0l3mg2pg.apps.googleusercontent.com',
  scopes: ['profile', 'email'],
  offlineAccess: false,
});

export default function LoginScreen() {
  const { colors, isDark } = useTheme();
  const { t } = useLanguage();
  const { login, loginWithGoogle, loginWithApple } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; general?: string }>({});

  const passwordRef = useRef<TextInput>(null);

  // Native Google Sign-In via @react-native-google-signin/google-signin.
  // Uses Google Play Services on Android and the native sign-in dialog on iOS.
  // Returns an id_token signed with the WEB client's audience — our backend
  // verifies it via /api/auth/mobile-google.
  const handleGoogleLogin = async () => {
    setErrors({});
    setGoogleLoading(true);
    try {
      // hasPlayServices throws on Android if Google Play Services missing/outdated
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

      // Make sure we always show the chooser even if the user previously signed in
      try { await GoogleSignin.signOut(); } catch { /* ignore */ }

      const result: any = await GoogleSignin.signIn();
      // GoogleSignin v15+ wraps the payload in a `data` field. v14 had it at top level.
      const idToken: string | undefined = result?.data?.idToken ?? result?.idToken;

      if (!idToken) {
        // Google returned no token — not a network problem.
        setErrors({ general: msg.google_signin_failed });
        return;
      }

      const r = await loginWithGoogle(idToken);
      if (r.success) {
        router.replace('/(tabs)');
      } else {
        setErrors({ general: msg[r.error || 'invalid_credentials'] || msg.google_signin_failed });
      }
    } catch (err: any) {
      // User cancelled — silent, not an error
      if (err?.code === statusCodes.SIGN_IN_CANCELLED || err?.code === statusCodes.IN_PROGRESS) return;

      const code = String(err?.code ?? '');
      if (err?.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        setErrors({ general: msg.play_services });
      } else if (code === '10' || code.toUpperCase().includes('DEVELOPER')) {
        // DEVELOPER_ERROR (code 10): the app's signing SHA-1 isn't registered with
        // the Google OAuth client (common on sideloaded debug builds). This is NOT
        // a connectivity issue — don't show "Connection error".
        setErrors({
          general: __DEV__
            ? 'Google DEVELOPER_ERROR: app signature (SHA-1) not registered for this OAuth client'
            : msg.google_signin_failed,
        });
      } else {
        setErrors({
          general: __DEV__
            ? `Google sign-in error: ${code} ${err?.message ?? ''}`.trim()
            : msg.google_signin_failed,
        });
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  // Sign in with Apple (iOS only) — App Store Guideline 4.8 requires it when a
  // third-party login (Google) is offered. fullName/email are ONLY delivered on
  // the very first authorization; the backend keys the account off the email
  // claim inside the identity token, so later logins work without them.
  const handleAppleLogin = async () => {
    setErrors({});
    setAppleLoading(true);
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) {
        setErrors({ general: msg.apple_signin_failed });
        return;
      }
      const fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
        .filter(Boolean)
        .join(' ') || null;
      const r = await loginWithApple(credential.identityToken, fullName);
      if (r.success) {
        router.replace('/(tabs)');
      } else {
        setErrors({ general: msg[r.error || 'apple_signin_failed'] || msg.apple_signin_failed });
      }
    } catch (err: any) {
      // User cancelled — silent, not an error
      if (err?.code === 'ERR_REQUEST_CANCELED') return;
      setErrors({
        general: __DEV__
          ? `Apple sign-in error: ${err?.code ?? ''} ${err?.message ?? ''}`.trim()
          : msg.apple_signin_failed,
      });
    } finally {
      setAppleLoading(false);
    }
  };

  const errorMessages: Record<string, Record<string, string>> = {
    cz: {
      invalid_credentials: 'Nesprávný e-mail nebo heslo',
      too_many_attempts: 'Příliš mnoho pokusů. Zkuste to za 15 minut.',
      network_error: 'Chyba připojení. Zkontrolujte internet.',
      email_required: 'Zadejte e-mail',
      email_invalid: 'Neplatný e-mail',
      password_required: 'Zadejte heslo',
      password_short: 'Heslo musí mít alespoň 6 znaků',
      google_signin_failed: 'Přihlášení přes Google se nezdařilo. Zkuste to znovu nebo použijte e-mail.',
      apple_signin_failed: 'Přihlášení přes Apple se nezdařilo. Zkuste to znovu nebo použijte e-mail.',
      play_services: 'Služby Google Play nejsou dostupné nebo jsou zastaralé.',
    },
    en: {
      invalid_credentials: 'Invalid email or password',
      too_many_attempts: 'Too many attempts. Try again in 15 minutes.',
      network_error: 'Connection error. Check your internet.',
      email_required: 'Enter your email',
      email_invalid: 'Invalid email',
      password_required: 'Enter your password',
      password_short: 'Password must be at least 6 characters',
      google_signin_failed: 'Google sign-in failed. Try again or use email.',
      apple_signin_failed: 'Apple sign-in failed. Try again or use email.',
      play_services: 'Google Play Services unavailable or outdated.',
    },
    de: {
      invalid_credentials: 'Ungültige E-Mail oder Passwort',
      too_many_attempts: 'Zu viele Versuche. Versuchen Sie es in 15 Minuten.',
      network_error: 'Verbindungsfehler. Überprüfen Sie Ihr Internet.',
      email_required: 'E-Mail eingeben',
      email_invalid: 'Ungültige E-Mail',
      password_required: 'Passwort eingeben',
      password_short: 'Passwort muss mindestens 6 Zeichen haben',
      google_signin_failed: 'Google-Anmeldung fehlgeschlagen. Erneut versuchen oder E-Mail nutzen.',
      apple_signin_failed: 'Apple-Anmeldung fehlgeschlagen. Erneut versuchen oder E-Mail nutzen.',
      play_services: 'Google Play Services nicht verfügbar oder veraltet.',
    },
    pl: {
      invalid_credentials: 'Nieprawidłowy e-mail lub hasło',
      too_many_attempts: 'Zbyt wiele prób. Spróbuj za 15 minut.',
      network_error: 'Błąd połączenia. Sprawdź internet.',
      email_required: 'Podaj e-mail',
      email_invalid: 'Nieprawidłowy e-mail',
      password_required: 'Podaj hasło',
      password_short: 'Hasło musi mieć co najmniej 6 znaków',
      google_signin_failed: 'Logowanie Google nie powiodło się. Spróbuj ponownie lub użyj e-maila.',
      apple_signin_failed: 'Logowanie Apple nie powiodło się. Spróbuj ponownie lub użyj e-maila.',
      play_services: 'Usługi Google Play niedostępne lub nieaktualne.',
    },
    hr: {
      invalid_credentials: 'Neispravna e-pošta ili lozinka',
      too_many_attempts: 'Previše pokušaja. Pokušajte ponovno za 15 minuta.',
      network_error: 'Pogreška veze. Provjerite internetsku vezu.',
      email_required: 'Unesite e-poštu',
      email_invalid: 'Nevaljana e-pošta',
      password_required: 'Unesite lozinku',
      password_short: 'Lozinka mora imati najmanje 6 znakova',
      google_signin_failed: 'Prijava putem Googlea nije uspjela. Pokušajte ponovno ili upotrijebite e-poštu.',
      apple_signin_failed: 'Prijava putem Applea nije uspjela. Pokušajte ponovno ili upotrijebite e-poštu.',
      play_services: 'Usluge Google Play nisu dostupne ili su zastarjele.',
    },
  };

  const { language } = useLanguage();
  const msg = errorMessages[language] || errorMessages.en;

  const labels: Record<string, Record<string, string>> = {
    cz: {
      title: 'Přihlášení',
      subtitle: 'Vítejte zpět v ZAspot',
      email: 'E-mail',
      password: 'Heslo',
      login: 'Přihlásit se',
      forgotPassword: 'Zapomenuté heslo?',
      noAccount: 'Nemáte účet?',
      register: 'Zaregistrujte se',
      skipLogin: 'Pokračovat bez přihlášení',
    },
    en: {
      title: 'Sign In',
      subtitle: 'Welcome back to ZAspot',
      email: 'Email',
      password: 'Password',
      login: 'Sign In',
      forgotPassword: 'Forgot password?',
      noAccount: "Don't have an account?",
      register: 'Sign up',
      skipLogin: 'Continue without signing in',
    },
    de: {
      title: 'Anmelden',
      subtitle: 'Willkommen zurück bei ZAspot',
      email: 'E-Mail',
      password: 'Passwort',
      login: 'Anmelden',
      forgotPassword: 'Passwort vergessen?',
      noAccount: 'Kein Konto?',
      register: 'Registrieren',
      skipLogin: 'Ohne Anmeldung fortfahren',
    },
    pl: {
      title: 'Logowanie',
      subtitle: 'Witamy ponownie w ZAspot',
      email: 'E-mail',
      password: 'Hasło',
      login: 'Zaloguj się',
      forgotPassword: 'Zapomniałeś hasła?',
      noAccount: 'Nie masz konta?',
      register: 'Zarejestruj się',
      skipLogin: 'Kontynuuj bez logowania',
    },
    hr: {
      title: 'Prijava',
      subtitle: 'Dobro došli natrag u ZAspot',
      email: 'E-pošta',
      password: 'Lozinka',
      login: 'Prijavi se',
      forgotPassword: 'Zaboravili ste lozinku?',
      noAccount: 'Nemate račun?',
      register: 'Registrirajte se',
      skipLogin: 'Nastavi bez prijave',
    },
  };

  const l = labels[language] || labels.en;

  const validate = (): boolean => {
    const newErrors: typeof errors = {};

    if (!email.trim()) {
      newErrors.email = msg.email_required;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = msg.email_invalid;
    }

    if (!password) {
      newErrors.password = msg.password_required;
    } else if (password.length < 6) {
      newErrors.password = msg.password_short;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) return;

    setIsLoading(true);
    setErrors({});

    const result = await login(email, password);

    if (result.success) {
      router.replace('/(tabs)');
    } else {
      setErrors({ general: msg[result.error || 'invalid_credentials'] || msg.invalid_credentials });
    }

    setIsLoading(false);
  };

  const handleSkip = () => {
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo & Header */}
          <View style={styles.header}>
            <View style={[styles.logoContainer, { backgroundColor: Colors.brand.accentGreen }]}>
              <Ionicons name="flash" size={36} color="#FFFFFF" />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{l.title}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{l.subtitle}</Text>
          </View>

          {/* General Error */}
          {errors.general && (
            <View style={[styles.errorBanner, { backgroundColor: colors.error + '15' }]}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={[styles.errorBannerText, { color: colors.error }]}>{errors.general}</Text>
            </View>
          )}

          {/* Email Input */}
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>{l.email}</Text>
            <View
              style={[
                styles.inputContainer,
                {
                  backgroundColor: colors.surface,
                  borderColor: errors.email ? colors.error : colors.border,
                },
              ]}
            >
              <Ionicons
                name="mail-outline"
                size={20}
                color={errors.email ? colors.error : colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                value={email}
                onChangeText={setEmail}
                placeholder={l.email}
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
            </View>
            {errors.email && (
              <Text style={[styles.errorText, { color: colors.error }]}>{errors.email}</Text>
            )}
          </View>

          {/* Password Input */}
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>{l.password}</Text>
            <View
              style={[
                styles.inputContainer,
                {
                  backgroundColor: colors.surface,
                  borderColor: errors.password ? colors.error : colors.border,
                },
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={errors.password ? colors.error : colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                ref={passwordRef}
                style={[styles.input, { color: colors.text }]}
                value={password}
                onChangeText={setPassword}
                placeholder={l.password}
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                autoComplete="password"
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
            </View>
            {errors.password && (
              <Text style={[styles.errorText, { color: colors.error }]}>{errors.password}</Text>
            )}
          </View>

          {/* Forgot Password */}
          <TouchableOpacity
            onPress={() => router.push('/(auth)/forgot-password')}
            style={styles.forgotPasswordBtn}
          >
            <Text style={[styles.forgotPasswordText, { color: Colors.brand.accentGreen }]}>
              {l.forgotPassword}
            </Text>
          </TouchableOpacity>

          {/* Login Button */}
          <TouchableOpacity
            onPress={handleLogin}
            disabled={isLoading}
            style={[
              styles.loginButton,
              { backgroundColor: Colors.brand.accentGreen },
              isLoading && styles.buttonDisabled,
            ]}
            activeOpacity={0.8}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.loginButtonText}>{l.login}</Text>
            )}
          </TouchableOpacity>

          {/* Divider — "or" */}
          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            <Text style={[styles.dividerText, { color: colors.textMuted }]}>
              {language === 'de' ? 'oder' : language === 'cz' ? 'nebo' : language === 'pl' ? 'lub' : language === 'hr' ? 'ili' : 'or'}
            </Text>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          </View>

          {/* Google Sign-In Button */}
          <TouchableOpacity
            onPress={handleGoogleLogin}
            disabled={googleLoading}
            style={[
              styles.googleButton,
              { borderColor: colors.border, backgroundColor: isDark ? '#1F2937' : '#FFFFFF' },
              googleLoading && styles.buttonDisabled,
            ]}
            activeOpacity={0.8}
          >
            {googleLoading ? (
              <ActivityIndicator color={Colors.brand.accentGreen} size="small" />
            ) : (
              <>
                <Ionicons name="logo-google" size={20} color="#EA4335" />
                <Text style={[styles.googleButtonText, { color: colors.text }]}>
                  {language === 'de' ? 'Mit Google anmelden'
                    : language === 'cz' ? 'Přihlásit přes Google'
                    : language === 'pl' ? 'Zaloguj przez Google'
                    : language === 'hr' ? 'Prijava putem Googlea'
                    : 'Continue with Google'}
                </Text>
              </>
            )}
          </TouchableOpacity>

          {/* Sign in with Apple — iOS only. Required by App Store Guideline 4.8
              because we offer Google login. Official Apple button component
              (HIG-mandated look), theme-matched. */}
          {Platform.OS === 'ios' && (
            appleLoading ? (
              <View style={[styles.appleButton, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator color={isDark ? '#FFFFFF' : '#000000'} size="small" />
              </View>
            ) : (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={
                  isDark
                    ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                    : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                }
                cornerRadius={12}
                style={styles.appleButton}
                onPress={handleAppleLogin}
              />
            )
          )}

          {/* Register Link */}
          <View style={styles.registerRow}>
            <Text style={[styles.registerText, { color: colors.textSecondary }]}>
              {l.noAccount}{' '}
            </Text>
            <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
              <Text style={[styles.registerLink, { color: Colors.brand.accentGreen }]}>
                {l.register}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Skip Login */}
          <TouchableOpacity onPress={handleSkip} style={styles.skipButton}>
            <Text style={[styles.skipText, { color: colors.textMuted }]}>{l.skipLogin}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Layout.spacing.lg,
    paddingTop: Layout.spacing.xxl,
    paddingBottom: Layout.spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Layout.spacing.xl,
  },
  logoContainer: {
    width: 72,
    height: 72,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Layout.spacing.md,
  },
  title: {
    fontSize: Layout.fontSize.xxxl,
    fontWeight: '700',
    marginBottom: Layout.spacing.xs,
  },
  subtitle: {
    fontSize: Layout.fontSize.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Layout.spacing.md,
    borderRadius: Layout.borderRadius.lg,
    marginBottom: Layout.spacing.md,
    gap: Layout.spacing.sm,
  },
  errorBannerText: {
    fontSize: Layout.fontSize.sm,
    fontWeight: '500',
    flex: 1,
  },
  inputGroup: {
    marginBottom: Layout.spacing.md,
  },
  label: {
    fontSize: Layout.fontSize.sm,
    fontWeight: '600',
    marginBottom: Layout.spacing.xs,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Layout.borderRadius.lg,
    paddingHorizontal: Layout.spacing.md,
    height: 52,
  },
  inputIcon: {
    marginRight: Layout.spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: Layout.fontSize.md,
    height: '100%',
  },
  errorText: {
    fontSize: Layout.fontSize.xs,
    marginTop: Layout.spacing.xs,
    marginLeft: Layout.spacing.xs,
  },
  forgotPasswordBtn: {
    alignSelf: 'flex-end',
    marginBottom: Layout.spacing.lg,
  },
  forgotPasswordText: {
    fontSize: Layout.fontSize.sm,
    fontWeight: '600',
  },
  loginButton: {
    height: 52,
    borderRadius: Layout.borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Layout.spacing.lg,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: Layout.fontSize.lg,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Layout.spacing.md,
    gap: Layout.spacing.sm,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: Layout.fontSize.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  googleButton: {
    height: 52,
    borderRadius: Layout.borderRadius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: Layout.spacing.lg,
  },
  googleButtonText: {
    fontSize: Layout.fontSize.md,
    fontWeight: '600',
  },
  appleButton: {
    height: 52,
    marginBottom: Layout.spacing.lg,
  },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: Layout.spacing.xl,
  },
  registerText: {
    fontSize: Layout.fontSize.sm,
  },
  registerLink: {
    fontSize: Layout.fontSize.sm,
    fontWeight: '700',
  },
  skipButton: {
    alignItems: 'center',
    paddingVertical: Layout.spacing.sm,
  },
  skipText: {
    fontSize: Layout.fontSize.sm,
  },
});
