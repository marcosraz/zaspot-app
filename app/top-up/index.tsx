/**
 * Top Up — Wallet recharge via card (GP Webpay) or bank transfer (with QR code).
 * UX mirrors the web /credit modal: tab switch, amount selector, QR/copyable
 * fields, and a pending-transfers list with cancel.
 */
import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Share,
  Image,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '../../context/ThemeContext';
import { useCredit } from '../../context/CreditContext';
import DebtBanner from '../../components/DebtBanner';
import { useCurrency } from '../../context/CurrencyContext';
import { getLocale, Language } from '../../constants/translations';
import { useLanguage } from '../../context/LanguageContext';
import { Colors } from '../../constants/colors';
import { Layout } from '../../constants/layout';
import {
  requestBankTransfer,
  fetchActiveBankTransfers,
  cancelBankTransfer,
  fetchMyCards,
  BankTransferInfo,
  PendingTransfer,
  SavedCard,
} from '../../lib/v2Features';

const PRESETS = [100, 250, 500, 1000, 2000, 5000];
const MIN_AMOUNT = 50;
const MAX_AMOUNT = 10000;

type Tab = 'card' | 'transfer';

interface TopUpTexts {
  currentBalance: string;
  tabCard: string;
  tabTransfer: string;
  paymentProcessing: string;
  finishInBrowser: string;
  cancel: string;
  topUpBtn: (amount: string) => string;
  savedCardHint: (pan: string) => string;
  gatewayHint: (wallet: string) => string;
  scanQr: string;
  orEnterManually: string;
  variableSymbol: string;
  amount: string;
  recipient: string;
  creditInfo: string;
  share: string;
  newPayment: string;
  pendingPayments: string;
  waiting: string;
  expires: string;
  cancelPayment: string;
  generateQr: string;
  selectAmount: string;
  customAmount: string;
}

const TEXTS: Record<Language, TopUpTexts> = {
  cz: {
    currentBalance: 'Aktuální zůstatek',
    tabCard: 'Karta',
    tabTransfer: 'Bank. převod',
    paymentProcessing: 'Platba se zpracovává',
    finishInBrowser: 'Dokončete platbu v prohlížeči. Kredit se připíše automaticky.',
    cancel: 'Zrušit',
    topUpBtn: (a) => `Dobít ${a}`,
    savedCardHint: (pan) => `„Dobít" zaplatí okamžitě uloženou kartou${pan} — bez prohlížeče.`,
    gatewayHint: (w) => `„Dobít" otevře zabezpečenou platební bránu s výběrem karty (Visa, Mastercard) i peněženek. Tlačítko ${w} přejde rovnou na platbu peněženkou.`,
    scanQr: 'Naskenujte QR kód ve své bankovní aplikaci',
    orEnterManually: 'Nebo zadejte ručně:',
    variableSymbol: 'Variabilní symbol',
    amount: 'Částka',
    recipient: 'Příjemce',
    creditInfo: 'Po přijetí platby (obvykle 1 pracovní den) se kredit automaticky připíše.',
    share: 'Sdílet',
    newPayment: 'Nová platba',
    pendingPayments: 'Čekající platby',
    waiting: 'Čeká',
    expires: 'Expiruje',
    cancelPayment: 'Zrušit platbu',
    generateQr: 'Vygenerovat QR platbu',
    selectAmount: 'Vyberte částku',
    customAmount: 'Nebo vlastní částka',
  },
  en: {
    currentBalance: 'Current balance',
    tabCard: 'Card',
    tabTransfer: 'Bank transfer',
    paymentProcessing: 'Payment in progress',
    finishInBrowser: 'Complete the payment in your browser. Credit will be added automatically.',
    cancel: 'Cancel',
    topUpBtn: (a) => `Top up ${a}`,
    savedCardHint: (pan) => `"Top up" charges your saved card${pan} instantly — no browser needed.`,
    gatewayHint: (w) => `"Top up" opens a secure payment gateway where you can choose a card (Visa, Mastercard) or a wallet. The ${w} button goes straight to wallet payment.`,
    scanQr: 'Scan the QR code in your banking app',
    orEnterManually: 'Or enter manually:',
    variableSymbol: 'Variable symbol',
    amount: 'Amount',
    recipient: 'Recipient',
    creditInfo: 'Once the payment is received (usually 1 business day), the credit is added automatically.',
    share: 'Share',
    newPayment: 'New payment',
    pendingPayments: 'Pending payments',
    waiting: 'Pending',
    expires: 'Expires',
    cancelPayment: 'Cancel payment',
    generateQr: 'Generate QR payment',
    selectAmount: 'Select amount',
    customAmount: 'Or a custom amount',
  },
  de: {
    currentBalance: 'Aktuelles Guthaben',
    tabCard: 'Karte',
    tabTransfer: 'Überweisung',
    paymentProcessing: 'Zahlung wird verarbeitet',
    finishInBrowser: 'Schließen Sie die Zahlung im Browser ab. Das Guthaben wird automatisch gutgeschrieben.',
    cancel: 'Abbrechen',
    topUpBtn: (a) => `Aufladen ${a}`,
    savedCardHint: (pan) => `„Aufladen" belastet sofort Ihre gespeicherte Karte${pan} — ohne Browser.`,
    gatewayHint: (w) => `„Aufladen" öffnet ein sicheres Zahlungsportal mit Auswahl von Karte (Visa, Mastercard) und Wallets. Die Schaltfläche ${w} führt direkt zur Wallet-Zahlung.`,
    scanQr: 'Scannen Sie den QR-Code in Ihrer Banking-App',
    orEnterManually: 'Oder manuell eingeben:',
    variableSymbol: 'Variables Symbol (VS)',
    amount: 'Betrag',
    recipient: 'Empfänger',
    creditInfo: 'Nach Zahlungseingang (in der Regel 1 Werktag) wird das Guthaben automatisch gutgeschrieben.',
    share: 'Teilen',
    newPayment: 'Neue Zahlung',
    pendingPayments: 'Ausstehende Zahlungen',
    waiting: 'Ausstehend',
    expires: 'Läuft ab',
    cancelPayment: 'Zahlung stornieren',
    generateQr: 'QR-Zahlung erstellen',
    selectAmount: 'Betrag wählen',
    customAmount: 'Oder eigener Betrag',
  },
  pl: {
    currentBalance: 'Aktualne saldo',
    tabCard: 'Karta',
    tabTransfer: 'Przelew',
    paymentProcessing: 'Płatność jest przetwarzana',
    finishInBrowser: 'Dokończ płatność w przeglądarce. Środki zostaną zaksięgowane automatycznie.',
    cancel: 'Anuluj',
    topUpBtn: (a) => `Doładuj ${a}`,
    savedCardHint: (pan) => `„Doładuj" natychmiast obciąży zapisaną kartę${pan} — bez przeglądarki.`,
    gatewayHint: (w) => `„Doładuj" otwiera bezpieczną bramkę płatniczą z wyborem karty (Visa, Mastercard) i portfeli. Przycisk ${w} prowadzi bezpośrednio do płatności portfelem.`,
    scanQr: 'Zeskanuj kod QR w aplikacji bankowej',
    orEnterManually: 'Lub wprowadź ręcznie:',
    variableSymbol: 'Symbol zmienny (VS)',
    amount: 'Kwota',
    recipient: 'Odbiorca',
    creditInfo: 'Po otrzymaniu płatności (zwykle 1 dzień roboczy) środki zostaną zaksięgowane automatycznie.',
    share: 'Udostępnij',
    newPayment: 'Nowa płatność',
    pendingPayments: 'Oczekujące płatności',
    waiting: 'Oczekuje',
    expires: 'Wygasa',
    cancelPayment: 'Anuluj płatność',
    generateQr: 'Wygeneruj płatność QR',
    selectAmount: 'Wybierz kwotę',
    customAmount: 'Lub własna kwota',
  },
  hr: {
    currentBalance: 'Trenutno stanje',
    tabCard: 'Kartica',
    tabTransfer: 'Bankovni prijenos',
    paymentProcessing: 'Plaćanje se obrađuje',
    finishInBrowser: 'Dovršite plaćanje u pregledniku. Kredit će se pripisati automatski.',
    cancel: 'Otkaži',
    topUpBtn: (a) => `Nadoplati ${a}`,
    savedCardHint: (pan) => `„Nadoplati" odmah naplaćuje spremljenu karticu${pan} — bez preglednika.`,
    gatewayHint: (w) => `„Nadoplati" otvara sigurni platni pristupnik s izborom kartice (Visa, Mastercard) i digitalnih novčanika. Gumb ${w} vodi izravno na plaćanje novčanikom.`,
    scanQr: 'Skenirajte QR kod u svojoj bankovnoj aplikaciji',
    orEnterManually: 'Ili unesite ručno:',
    variableSymbol: 'Varijabilni simbol (VS)',
    amount: 'Iznos',
    recipient: 'Primatelj',
    creditInfo: 'Nakon primitka uplate (obično 1 radni dan) kredit će se automatski pripisati.',
    share: 'Podijeli',
    newPayment: 'Novo plaćanje',
    pendingPayments: 'Plaćanja na čekanju',
    waiting: 'Na čekanju',
    expires: 'Istječe',
    cancelPayment: 'Otkaži plaćanje',
    generateQr: 'Generiraj QR plaćanje',
    selectAmount: 'Odaberite iznos',
    customAmount: 'Ili vlastiti iznos',
  },
};

export default function TopUpScreen() {
  const { colors } = useTheme();
  const { balance, topUp, refreshBalance, paymentPending, clearPaymentPending } = useCredit();
  const { format, currency } = useCurrency();
  const { t, language } = useLanguage();
  const tt = t.topUpScreen;
  const tx = TEXTS[language];
  const isEur = currency === 'eur';

  const [tab, setTab] = useState<Tab>('card');
  const [selectedPreset, setSelectedPreset] = useState<number | null>(500);
  const [customAmount, setCustomAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Saved card → the backend CIT fast path will charge it instantly without a
  // browser. Shown as a hint so instant capture doesn't surprise the user.
  const [savedCard, setSavedCard] = useState<SavedCard | null>(null);
  useEffect(() => {
    fetchMyCards()
      .then((res) => setSavedCard(res.ok && res.data.cards?.length ? res.data.cards[0] : null))
      .catch(() => {});
  }, []);

  // Bank transfer state
  const [bankResult, setBankResult] = useState<BankTransferInfo | null>(null);
  const [pendingList, setPendingList] = useState<PendingTransfer[]>([]);
  const [pendingLoading, setPendingLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const getAmount = (): number | null => {
    if (customAmount.trim()) {
      const n = parseInt(customAmount, 10);
      return isNaN(n) ? null : n;
    }
    return selectedPreset;
  };

  // Refresh balance + pending transfers on focus
  const reloadPending = useCallback(async () => {
    setPendingLoading(true);
    const res = await fetchActiveBankTransfers();
    if (res.ok && res.data.success) setPendingList(res.data.transfers);
    setPendingLoading(false);
  }, []);

  useEffect(() => {
    if (tab === 'transfer') reloadPending();
  }, [tab, reloadPending]);

  // EUR top-up is bank-transfer only (SEPA). Switch to it and pick a EUR preset.
  useEffect(() => {
    if (isEur) {
      setTab('transfer');
      setSelectedPreset(20);
      setCustomAmount('');
    }
  }, [isEur]);

  const handleCard = async (payMethod?: 'GPAY' | 'APAY') => {
    const amount = getAmount();
    if (!amount || amount < MIN_AMOUNT) {
      Alert.alert(tt.minAmount, `Minimum ${MIN_AMOUNT} Kč`);
      return;
    }
    if (amount > MAX_AMOUNT) {
      Alert.alert(tt.maxAmount, `Maximum ${MAX_AMOUNT} Kč`);
      return;
    }
    setSubmitting(true);
    const result = await topUp(amount, payMethod);
    setSubmitting(false);
    if (!result.success) {
      const msg = result.error === 'payment_pending'
        ? tt.pendingPayment
        : result.error === 'Not authenticated' ? tt.notAuthenticated
        : result.error === 'network_error' ? tt.tryAgain
        : result.error || tt.tryAgain;
      Alert.alert(tt.startFailed, msg);
    } else if (result.completed) {
      // Instant saved-card (CIT) capture — no browser, credit is already there.
      Alert.alert(tt.paidTitle, tt.paidWithSavedCard.replace('{amount}', String(amount)));
    } else {
      // Browser payment in flight — the pending banner + balance poll take over.
      await refreshBalance();
    }
  };

  // Dedicated wallet button: Google Pay on Android, Apple Pay on iOS. Narrows
  // the GP hosted page to that single wallet (PAYMETHODS=GPAY/APAY) and skips
  // the saved-card fast path server-side.
  const walletMethod: 'GPAY' | 'APAY' = Platform.OS === 'ios' ? 'APAY' : 'GPAY';
  const handleWallet = () => handleCard(walletMethod);

  const handleTransferGenerate = async () => {
    const amount = getAmount();
    const minA = isEur ? 2 : MIN_AMOUNT;
    const maxA = isEur ? 400 : MAX_AMOUNT;
    if (!amount || amount < minA) {
      Alert.alert(tt.minAmount, isEur ? `Minimum ${minA} €` : `Minimum ${minA} Kč`);
      return;
    }
    if (amount > maxA) {
      Alert.alert(tt.maxAmount, isEur ? `Maximum ${maxA} €` : `Maximum ${maxA} Kč`);
      return;
    }
    setSubmitting(true);
    const res = await requestBankTransfer(amount, isEur ? 'EUR' : 'CZK');
    setSubmitting(false);
    if (res.ok && res.data.success && res.data.transfer) {
      setBankResult(res.data.transfer);
      reloadPending();
    } else {
      Alert.alert(tt.error, res.data.error ?? tt.transferFailed);
    }
  };

  const copy = async (value: string, key: string) => {
    await Clipboard.setStringAsync(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const share = async () => {
    if (!bankResult) return;
    await Share.share({
      message: `IBAN: ${bankResult.iban}\nBIC: ${bankResult.bic}\n${tx.recipient}: ${bankResult.recipient}\n${tx.amount}: ${bankResult.amount_czk} Kč\nVS: ${bankResult.variable_symbol}`,
    });
  };

  const handleCancel = (id: string) => {
    Alert.alert(
      tt.cancelTitle,
      tt.cancelMessage,
      [
        { text: tt.back, style: 'cancel' },
        {
          text: tt.cancel, style: 'destructive', onPress: async () => {
            setCancellingId(id);
            const res = await cancelBankTransfer(id);
            setCancellingId(null);
            if (res.ok && res.data.success) {
              // If we cancelled the one currently displayed, also clear the result panel
              setBankResult(prev => (prev && prev.variable_symbol === pendingList.find(p => p.id === id)?.variable_symbol) ? null : prev);
              reloadPending();
            } else {
              Alert.alert(tt.error, res.data.error ?? tt.cancelFailed);
            }
          },
        },
      ],
    );
  };

  const formatExpires = (iso: string) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(getLocale(language), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <>
      <Stack.Screen options={{ title: tt.title, headerShown: true }} />
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={tab === 'transfer' ? (
            <RefreshControl refreshing={pendingLoading} onRefresh={reloadPending} tintColor={Colors.brand.accentGreen} />
          ) : undefined}
        >
          {/* Open debt: this top-up pays it off first */}
          <DebtBanner showTopUpButton={false} />

          {/* Balance card */}
          <View style={[styles.balanceCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.balanceLabel, { color: colors.textMuted }]}>{tx.currentBalance}</Text>
            <Text style={[styles.balanceValue, { color: Colors.brand.accentGreen }]}>{format(balance, { decimals: 2 })}</Text>
          </View>

          {/* Tab switcher */}
          <View style={[styles.tabBar, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            {!isEur && <TabBtn label={tx.tabCard} icon="card" active={tab === 'card'} onPress={() => { setTab('card'); }} colors={colors} />}
            <TabBtn label={tx.tabTransfer} icon="business" active={tab === 'transfer'} onPress={() => setTab('transfer')} colors={colors} />
          </View>

          {/* Card flow */}
          {tab === 'card' && (
            <>
              {/* Payment in flight: GP has no server notification, so until the
                  balance poll confirms the credit we block a second payment. */}
              {paymentPending && (
                <View style={[styles.pendingBanner, { backgroundColor: '#F59E0B18', borderColor: '#F59E0B' }]}>
                  <ActivityIndicator size="small" color="#F59E0B" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.pendingTitle, { color: colors.text }]}>{tx.paymentProcessing}</Text>
                    <Text style={[styles.pendingSub, { color: colors.textSecondary }]}>
                      {tx.finishInBrowser}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={clearPaymentPending} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Text style={{ color: '#F59E0B', fontWeight: '600', fontSize: 13 }}>{tx.cancel}</Text>
                  </TouchableOpacity>
                </View>
              )}

              <AmountSelector
                presets={PRESETS}
                selectedPreset={selectedPreset}
                customAmount={customAmount}
                setSelectedPreset={(p) => { setSelectedPreset(p); setCustomAmount(''); }}
                setCustomAmount={(v) => { setCustomAmount(v); setSelectedPreset(null); }}
                colors={colors}
                disabled={submitting || paymentPending}
              />

              <TouchableOpacity
                onPress={() => handleCard()}
                disabled={submitting || paymentPending || !getAmount()}
                style={[styles.primaryBtn, { backgroundColor: Colors.brand.accentGreen, opacity: (submitting || paymentPending || !getAmount()) ? 0.55 : 1 }]}
              >
                {submitting ? <ActivityIndicator color="#fff" /> : (
                  <>
                    <Ionicons name="card" size={18} color="#fff" />
                    <Text style={styles.primaryBtnText}>
                      {tx.topUpBtn(getAmount() ? `${getAmount()} Kč` : '')}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              {/* Wallet button — Google Pay (Android) / Apple Pay (iOS), brand-black */}
              <TouchableOpacity
                onPress={handleWallet}
                disabled={submitting || paymentPending || !getAmount()}
                style={[styles.walletBtn, { opacity: (submitting || paymentPending || !getAmount()) ? 0.55 : 1 }]}
              >
                <Ionicons
                  name={walletMethod === 'APAY' ? 'logo-apple' : 'logo-google'}
                  size={18}
                  color="#fff"
                />
                <Text style={styles.walletBtnText}>
                  {walletMethod === 'APAY' ? 'Apple Pay' : 'Google Pay'}
                </Text>
              </TouchableOpacity>

              {savedCard ? (
                <View style={[styles.savedCardHint, { backgroundColor: Colors.brand.accentGreen + '12' }]}>
                  <Ionicons name="card" size={16} color={Colors.brand.accentGreen} />
                  <Text style={[styles.savedCardHintText, { color: colors.textSecondary }]}>
                    {tx.savedCardHint(savedCard.masked_pan ? ` (${savedCard.masked_pan})` : '')}
                  </Text>
                </View>
              ) : (
                <Text style={[styles.hint, { color: colors.textMuted }]}>
                  {tx.gatewayHint(walletMethod === 'APAY' ? 'Apple Pay' : 'Google Pay')}
                </Text>
              )}
            </>
          )}

          {/* Bank transfer flow */}
          {tab === 'transfer' && bankResult && (
            <View style={[styles.bankCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              {bankResult.qr_data_url ? (
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <Image
                    source={{ uri: bankResult.qr_data_url }}
                    style={styles.qrImage}
                    resizeMode="contain"
                  />
                  <Text style={[styles.qrHint, { color: colors.textMuted }]}>
                    {tx.scanQr}
                  </Text>
                </View>
              ) : null}

              <View style={{ height: 1, backgroundColor: colors.borderLight, marginVertical: 12 }} />

              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{tx.orEnterManually}</Text>

              <CopyRow label="IBAN" value={bankResult.iban} fieldKey="iban" copiedKey={copiedKey} onCopy={copy} colors={colors} />
              <CopyRow label="BIC/SWIFT" value={bankResult.bic} fieldKey="bic" copiedKey={copiedKey} onCopy={copy} colors={colors} />
              {bankResult.currency === 'EUR' ? (
                <CopyRow label="Verwendungszweck / Reference" value={bankResult.reference ?? ''} fieldKey="vs" copiedKey={copiedKey} onCopy={copy} colors={colors} highlight />
              ) : (
                <CopyRow label={tx.variableSymbol} value={bankResult.variable_symbol} fieldKey="vs" copiedKey={copiedKey} onCopy={copy} colors={colors} highlight />
              )}
              <CopyRow label={tx.amount} value={bankResult.currency === 'EUR' ? `${bankResult.amount_eur} EUR` : `${bankResult.amount_czk} CZK`} fieldKey="amount" copiedKey={copiedKey} onCopy={copy} colors={colors} highlight />
              <CopyRow label={tx.recipient} value={bankResult.recipient} fieldKey="recipient" copiedKey={copiedKey} onCopy={copy} colors={colors} />

              <View style={[styles.infoBox, { backgroundColor: '#3B82F615', borderColor: '#3B82F640' }]}>
                <Ionicons name="information-circle" size={18} color="#3B82F6" />
                <Text style={{ color: '#3B82F6', fontSize: 13, flex: 1 }}>
                  {tx.creditInfo}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity onPress={share} style={[styles.secondaryBtn, { borderColor: colors.border, flex: 1 }]}>
                  <Ionicons name="share-outline" size={18} color={colors.text} />
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>{tx.share}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => { setBankResult(null); setSelectedPreset(500); setCustomAmount(''); }}
                  style={[styles.secondaryBtn, { borderColor: colors.border, flex: 1 }]}
                >
                  <Ionicons name="add-circle-outline" size={18} color={colors.text} />
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>{tx.newPayment}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {tab === 'transfer' && !bankResult && (
            <>
              {/* Pending transfers list */}
              {pendingList.length > 0 && (
                <View style={{ gap: 8 }}>
                  <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{tx.pendingPayments}</Text>
                  {pendingList.map((p) => (
                    <View key={p.id} style={[styles.pendingCard, { backgroundColor: '#3B82F615', borderColor: '#3B82F640' }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Ionicons name="qr-code-outline" size={16} color="#3B82F6" />
                          <Text style={{ color: colors.text, fontWeight: '600' }}>VS: {p.variable_symbol}</Text>
                        </View>
                        <View style={{ backgroundColor: '#F59E0B30', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
                          <Text style={{ color: '#D97706', fontSize: 11, fontWeight: '700' }}>{tx.waiting}</Text>
                        </View>
                      </View>
                      <Text style={{ color: Colors.brand.accentGreen, fontSize: 18, fontWeight: '700', marginBottom: 4 }}>{p.amount_czk} Kč</Text>
                      <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 8 }}>{tx.expires}: {formatExpires(p.expires_at)}</Text>
                      <TouchableOpacity
                        onPress={() => handleCancel(p.id)}
                        disabled={cancellingId === p.id}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        {cancellingId === p.id ? (
                          <ActivityIndicator size="small" color="#EF4444" />
                        ) : (
                          <Ionicons name="trash-outline" size={14} color="#EF4444" />
                        )}
                        <Text style={{ color: '#EF4444', fontSize: 13, fontWeight: '600' }}>{tx.cancelPayment}</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <AmountSelector
                presets={isEur ? [5, 10, 20, 50] : PRESETS}
                eur={isEur}
                selectedPreset={selectedPreset}
                customAmount={customAmount}
                setSelectedPreset={(p) => { setSelectedPreset(p); setCustomAmount(''); }}
                setCustomAmount={(v) => { setCustomAmount(v); setSelectedPreset(null); }}
                colors={colors}
                disabled={submitting}
              />

              <TouchableOpacity
                onPress={handleTransferGenerate}
                disabled={submitting || !getAmount()}
                style={[styles.primaryBtn, { backgroundColor: '#3B82F6', opacity: (submitting || !getAmount()) ? 0.55 : 1 }]}
              >
                {submitting ? <ActivityIndicator color="#fff" /> : (
                  <>
                    <Ionicons name="qr-code" size={18} color="#fff" />
                    <Text style={styles.primaryBtnText}>{tx.generateQr}</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

// ─── Helper components ──────────────────────────────────────────────────────

function TabBtn({ label, icon, active, onPress, colors }: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  active: boolean;
  onPress: () => void;
  colors: any;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.tabBtn, active && { backgroundColor: Colors.brand.accentGreen }]}
    >
      <Ionicons name={icon} size={16} color={active ? '#fff' : colors.textSecondary} />
      <Text style={{ color: active ? '#fff' : colors.textSecondary, fontWeight: '600', fontSize: 14 }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function AmountSelector({ presets, eur, selectedPreset, customAmount, setSelectedPreset, setCustomAmount, colors, disabled }: {
  presets: number[];
  eur?: boolean;
  selectedPreset: number | null;
  customAmount: string;
  setSelectedPreset: (p: number) => void;
  setCustomAmount: (v: string) => void;
  colors: any;
  disabled: boolean;
}) {
  const { language } = useLanguage();
  const tx = TEXTS[language];
  return (
    <>
      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{tx.selectAmount}</Text>
      <View style={styles.presetGrid}>
        {presets.map((p) => (
          <TouchableOpacity
            key={p}
            disabled={disabled}
            onPress={() => setSelectedPreset(p)}
            style={[
              styles.presetBtn,
              {
                backgroundColor: selectedPreset === p ? Colors.brand.accentGreen : colors.surface,
                borderColor: selectedPreset === p ? Colors.brand.accentGreen : colors.borderLight,
              },
            ]}
          >
            <Text style={{ color: selectedPreset === p ? '#fff' : colors.text, fontWeight: '700' }}>
              {eur ? `€${p}` : `${p} Kč`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{tx.customAmount}</Text>
      <TextInput
        value={customAmount}
        onChangeText={setCustomAmount}
        keyboardType="numeric"
        placeholder={eur ? '2–400' : `${MIN_AMOUNT}–${MAX_AMOUNT}`}
        placeholderTextColor={colors.textMuted}
        editable={!disabled}
        style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
      />
      <Text style={{ color: colors.textMuted, fontSize: 11 }}>
        {eur ? 'Min. 2 € • Max. 400 €' : `Min. ${MIN_AMOUNT} Kč • Max. ${MAX_AMOUNT} Kč`}
      </Text>
    </>
  );
}

function CopyRow({ label, value, fieldKey, copiedKey, onCopy, colors, highlight }: {
  label: string;
  value: string;
  fieldKey: string;
  copiedKey: string | null;
  onCopy: (value: string, key: string) => void;
  colors: any;
  highlight?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={() => onCopy(value, fieldKey)}
      style={[styles.copyRow, { backgroundColor: highlight ? Colors.brand.accentGreen + '15' : colors.surface, borderColor: colors.borderLight }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.textMuted, fontSize: 11, marginBottom: 2 }}>{label}</Text>
        <Text style={{ color: colors.text, fontFamily: 'monospace', fontSize: 14, fontWeight: highlight ? '700' : '500' }} selectable numberOfLines={1}>{value}</Text>
      </View>
      {copiedKey === fieldKey ? (
        <Ionicons name="checkmark-circle" size={20} color={Colors.brand.accentGreen} />
      ) : (
        <Ionicons name="copy-outline" size={18} color={colors.textMuted} />
      )}
    </TouchableOpacity>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Layout.spacing.lg, gap: 12, paddingBottom: 40 },
  balanceCard: { padding: 20, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  pendingBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1 },
  pendingTitle: { fontSize: 14, fontWeight: '700' },
  pendingSub: { fontSize: 12, marginTop: 2 },
  savedCardHint: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10 },
  savedCardHintText: { fontSize: 12, flex: 1 },
  balanceLabel: { fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  balanceValue: { fontSize: 32, fontWeight: '700', marginTop: 6 },

  tabBar: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, padding: 4, gap: 4 },
  tabBtn: { flex: 1, flexDirection: 'row', gap: 6, paddingVertical: 10, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },

  sectionLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 10 },
  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  presetBtn: { width: '31.5%', paddingVertical: 14, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  input: { borderWidth: 1, borderRadius: 10, padding: 14, fontSize: 18, fontWeight: '600' },

  primaryBtn: { flexDirection: 'row', gap: 8, padding: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  // Wallet-brand button: both Google Pay and Apple Pay guidelines use solid black
  walletBtn: { flexDirection: 'row', gap: 8, padding: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 10, backgroundColor: '#000000' },
  walletBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondaryBtn: { flexDirection: 'row', gap: 6, padding: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  secondaryBtnText: { fontSize: 14, fontWeight: '600' },
  hint: { fontSize: 12, textAlign: 'center', marginTop: 4 },

  bankCard: { padding: 16, borderRadius: 14, borderWidth: 1, gap: 8 },
  qrImage: { width: 200, height: 200, borderRadius: 8, backgroundColor: '#fff' },
  qrHint: { fontSize: 12, textAlign: 'center' },

  copyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    gap: 10,
    marginVertical: 3,
  },

  infoBox: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 8, borderWidth: 1, marginTop: 4, alignItems: 'flex-start' },

  pendingCard: { padding: 14, borderRadius: 10, borderWidth: 1 },
});
