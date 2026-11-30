/**
 * EMP Roaming Stations — Hubject Network (500k+ across Europe)
 *
 * Customers can start/stop charging at foreign stations here. The chain:
 * empRemoteStart → /api/emp/remote-start → OICP adapter → Hubject → CPO.
 * While a session runs, a status banner is shown and polled every 10s.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
} from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Stack, router } from 'expo-router';
import * as Location from 'expo-location';
import PressableScale from '../../components/ui/PressableScale';
import { useTheme } from '../../context/ThemeContext';
import { Colors } from '../../constants/colors';
import { Layout } from '../../constants/layout';
import {
  fetchEmpStations,
  EmpStation,
  empRemoteStart,
  empRemoteStop,
  fetchActiveEmpSession,
  EmpRoamingSession,
} from '../../lib/v2Features';
import { pickEvseForStart, describeEvse, remoteStartErrorMessage } from '../../lib/empRoaming';
import { fetchEmpSessions, EmpReceipt } from '../../lib/v2Features';
import { formatDbDate } from '../../lib/dates';
import { useLanguage } from '../../context/LanguageContext';
import { getLocale, Language } from '../../constants/translations';

const SESSION_POLL_MS = 10_000;

interface EmpTexts {
  sessionStatus: Record<string, string>;
  receiptStatus: Record<EmpReceipt['status'], string>;
  loadFailed: string;
  pickConnector: string;
  debt: (amount: string) => string;
  insufficient: (min: number, bal: string | null) => string;
  alreadyActive: string;
  stopCharging: string;
  loaded: (n: number) => string;
  myRoaming: string;
  tapToCharge: string;
  power: string;
  priceInclRoaming: string;
  perCdr: string;
  connectorPick: string;
  note: string;
  startCharging: string;
  cancel: string;
}

const TEXTS: Record<Language, EmpTexts> = {
  cz: {
    sessionStatus: { pending: 'Čeká na potvrzení…', authorizing: 'Autorizace u operátora…', active: 'Nabíjení probíhá' },
    receiptStatus: {
      billed: 'Zaúčtováno',
      pending: 'Čeká na vyúčtování',
      no_price: 'Čeká na cenu operátora',
      insufficient_credit: 'Čeká na dobití kreditu',
      active: 'Probíhá',
      failed: 'Nezdařilo se',
    },
    loadFailed: 'Nepodařilo se načíst EMP stanice',
    pickConnector: 'Vyberte konektor, do kterého je zapojené vaše auto.',
    debt: (a) => `Z předchozího nabíjení zbývá doplatit ${a} Kč. Dobijte kredit — nedoplatek se strhne automaticky a nabíjení bude znovu možné.`,
    insufficient: (min, bal) => `Nedostatečný kredit. Pro roaming na této stanici je potřeba alespoň ${min} Kč` + (bal != null ? ` (máte ${bal} Kč).` : '.'),
    alreadyActive: 'Už máte aktivní roamingové nabíjení.',
    stopCharging: 'Ukončit nabíjení',
    loaded: (n) => `Načteno ${n} stanic z evropské Hubject sítě. Plaťte s vaším ZAspot kreditem.`,
    myRoaming: 'Moje roamingová nabíjení',
    tapToCharge: 'Klepněte pro nabíjení',
    power: 'Výkon',
    priceInclRoaming: 'Cena vč. roamingu',
    perCdr: 'dle CDR',
    connectorPick: 'Konektor (kam je zapojené auto)',
    note: 'Částka se odečte z vašeho ZAspot kreditu po ukončení nabíjení. Zobrazená cena už obsahuje roamingovou přirážku. Minimální kredit: 200 Kč (AC), 500–800 Kč (DC).',
    startCharging: 'Zahájit nabíjení',
    cancel: 'Zrušit',
  },
  en: {
    sessionStatus: { pending: 'Waiting for confirmation…', authorizing: 'Authorizing with the operator…', active: 'Charging in progress' },
    receiptStatus: {
      billed: 'Billed',
      pending: 'Awaiting billing',
      no_price: 'Awaiting operator price',
      insufficient_credit: 'Awaiting credit top-up',
      active: 'In progress',
      failed: 'Failed',
    },
    loadFailed: 'Could not load EMP stations',
    pickConnector: 'Select the connector your car is plugged into.',
    debt: (a) => `${a} CZK is still outstanding from a previous charge. Top up your credit — the outstanding amount is deducted automatically and charging becomes available again.`,
    insufficient: (min, bal) => `Insufficient credit. Roaming at this station requires at least ${min} CZK` + (bal != null ? ` (you have ${bal} CZK).` : '.'),
    alreadyActive: 'You already have an active roaming charge.',
    stopCharging: 'Stop charging',
    loaded: (n) => `Loaded ${n} stations from the European Hubject network. Pay with your ZAspot credit.`,
    myRoaming: 'My roaming charges',
    tapToCharge: 'Tap to charge',
    power: 'Power',
    priceInclRoaming: 'Price incl. roaming',
    perCdr: 'per CDR',
    connectorPick: 'Connector (where your car is plugged in)',
    note: 'The amount is deducted from your ZAspot credit after charging ends. The displayed price already includes the roaming surcharge. Minimum credit: 200 CZK (AC), 500–800 CZK (DC).',
    startCharging: 'Start charging',
    cancel: 'Cancel',
  },
  de: {
    sessionStatus: { pending: 'Warte auf Bestätigung…', authorizing: 'Autorisierung beim Betreiber…', active: 'Ladevorgang läuft' },
    receiptStatus: {
      billed: 'Abgerechnet',
      pending: 'Abrechnung ausstehend',
      no_price: 'Preis des Betreibers ausstehend',
      insufficient_credit: 'Guthabenaufladung ausstehend',
      active: 'Läuft',
      failed: 'Fehlgeschlagen',
    },
    loadFailed: 'EMP-Ladestationen konnten nicht geladen werden',
    pickConnector: 'Wählen Sie den Anschluss, an dem Ihr Auto angeschlossen ist.',
    debt: (a) => `Aus einem früheren Ladevorgang sind noch ${a} Kč offen. Laden Sie Guthaben auf — der Fehlbetrag wird automatisch abgezogen und Laden ist wieder möglich.`,
    insufficient: (min, bal) => `Unzureichendes Guthaben. Für Roaming an dieser Ladestation sind mindestens ${min} Kč erforderlich` + (bal != null ? ` (Sie haben ${bal} Kč).` : '.'),
    alreadyActive: 'Sie haben bereits einen aktiven Roaming-Ladevorgang.',
    stopCharging: 'Laden beenden',
    loaded: (n) => `${n} Ladestationen aus dem europäischen Hubject-Netz geladen. Bezahlen Sie mit Ihrem ZAspot-Guthaben.`,
    myRoaming: 'Meine Roaming-Ladevorgänge',
    tapToCharge: 'Zum Laden tippen',
    power: 'Leistung',
    priceInclRoaming: 'Preis inkl. Roaming',
    perCdr: 'laut CDR',
    connectorPick: 'Anschluss (an dem das Auto angeschlossen ist)',
    note: 'Der Betrag wird nach Ende des Ladevorgangs von Ihrem ZAspot-Guthaben abgezogen. Der angezeigte Preis enthält bereits den Roaming-Aufschlag. Mindestguthaben: 200 Kč (AC), 500–800 Kč (DC).',
    startCharging: 'Laden starten',
    cancel: 'Abbrechen',
  },
  pl: {
    sessionStatus: { pending: 'Oczekiwanie na potwierdzenie…', authorizing: 'Autoryzacja u operatora…', active: 'Trwa ładowanie' },
    receiptStatus: {
      billed: 'Rozliczono',
      pending: 'Oczekuje na rozliczenie',
      no_price: 'Oczekuje na cenę operatora',
      insufficient_credit: 'Oczekuje na doładowanie środków',
      active: 'W toku',
      failed: 'Nie powiodło się',
    },
    loadFailed: 'Nie udało się wczytać stacji EMP',
    pickConnector: 'Wybierz złącze, do którego podłączony jest Twój samochód.',
    debt: (a) => `Z poprzedniego ładowania pozostało do zapłaty ${a} Kč. Doładuj środki — zaległość zostanie potrącona automatycznie i ładowanie znów będzie możliwe.`,
    insufficient: (min, bal) => `Niewystarczające środki. Roaming na tej stacji wymaga co najmniej ${min} Kč` + (bal != null ? ` (masz ${bal} Kč).` : '.'),
    alreadyActive: 'Masz już aktywne ładowanie w roamingu.',
    stopCharging: 'Zakończ ładowanie',
    loaded: (n) => `Wczytano ${n} stacji z europejskiej sieci Hubject. Płać środkami ZAspot.`,
    myRoaming: 'Moje ładowania w roamingu',
    tapToCharge: 'Dotknij, aby ładować',
    power: 'Moc',
    priceInclRoaming: 'Cena z roamingiem',
    perCdr: 'wg CDR',
    connectorPick: 'Złącze (do którego podłączony jest samochód)',
    note: 'Kwota zostanie pobrana z Twoich środków ZAspot po zakończeniu ładowania. Wyświetlana cena zawiera już dopłatę roamingową. Minimalne środki: 200 Kč (AC), 500–800 Kč (DC).',
    startCharging: 'Rozpocznij ładowanie',
    cancel: 'Anuluj',
  },
  hr: {
    sessionStatus: { pending: 'Čeka se potvrda…', authorizing: 'Autorizacija kod operatera…', active: 'Punjenje je u tijeku' },
    receiptStatus: {
      billed: 'Obračunato',
      pending: 'Čeka obračun',
      no_price: 'Čeka cijenu operatera',
      insufficient_credit: 'Čeka nadoplatu kredita',
      active: 'U tijeku',
      failed: 'Nije uspjelo',
    },
    loadFailed: 'EMP punionice nije bilo moguće učitati',
    pickConnector: 'Odaberite konektor na koji je priključen Vaš automobil.',
    debt: (a) => `Od prethodnog punjenja preostaje za platiti ${a} Kč. Nadoplatite kredit — dugovanje će se automatski naplatiti i punjenje će ponovno biti moguće.`,
    insufficient: (min, bal) => `Nedovoljno kredita. Za roaming na ovoj punionici potrebno je najmanje ${min} Kč` + (bal != null ? ` (imate ${bal} Kč).` : '.'),
    alreadyActive: 'Već imate aktivno roaming punjenje.',
    stopCharging: 'Završi punjenje',
    loaded: (n) => `Učitano ${n} punionica iz europske mreže Hubject. Plaćajte svojim ZAspot kreditom.`,
    myRoaming: 'Moja roaming punjenja',
    tapToCharge: 'Dodirnite za punjenje',
    power: 'Snaga',
    priceInclRoaming: 'Cijena uklj. roaming',
    perCdr: 'prema CDR-u',
    connectorPick: 'Konektor (na koji je priključen automobil)',
    note: 'Iznos se oduzima od Vašeg ZAspot kredita nakon završetka punjenja. Prikazana cijena već uključuje roaming naknadu. Minimalni kredit: 200 Kč (AC), 500–800 Kč (DC).',
    startCharging: 'Pokreni punjenje',
    cancel: 'Odustani',
  },
};

export default function EmpStationsScreen() {
  const { colors } = useTheme();
  const { language } = useLanguage();
  const tx = TEXTS[language];
  const [stations, setStations] = useState<EmpStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active roaming session (status banner)
  const [session, setSession] = useState<EmpRoamingSession | null>(null);
  const [stopping, setStopping] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Start flow (confirm modal)
  const [selected, setSelected] = useState<EmpStation | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  // Connector the user picked in the start sheet (multi-connector sites). The
  // plugged-in connector usually reports "occupied", so auto-picking a free one
  // starts the wrong cable — the user has to choose.
  const [selectedEvseId, setSelectedEvseId] = useState<string | null>(null);
  // Past roaming sessions with what they cost (receipt per row).
  const [history, setHistory] = useState<EmpReceipt[]>([]);
  const loadHistory = useCallback(async () => {
    const res = await fetchEmpSessions();
    if (res.ok && res.data?.success) setHistory(res.data.sessions.filter((s) => s.status !== 'active'));
  }, []);
  useEffect(() => { loadHistory(); }, [loadHistory]);

  const refreshSession = useCallback(async () => {
    const res = await fetchActiveEmpSession();
    if (res.ok && res.data?.success) {
      setSession(res.data.session);
    }
  }, []);

  // Poll the session while one is running so the banner tracks
  // authorizing → active → gone (completed).
  useEffect(() => {
    if (session && !pollRef.current) {
      pollRef.current = setInterval(refreshSession, SESSION_POLL_MS);
    }
    if (!session && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [session, refreshSession]);

  useEffect(() => {
    (async () => {
      refreshSession();
      const { status } = await Location.requestForegroundPermissionsAsync();
      let params = {};
      if (status === 'granted') {
        try {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          params = { lat: loc.coords.latitude, lng: loc.coords.longitude, radius_km: 50, groupByLocation: true };
        } catch {
          // no location → fetch generic list
        }
      }
      // group=location: one row per site with evses[] → connector picker works and
      // multi-connector sites no longer appear as duplicate rows.
      const res = await fetchEmpStations({ ...(params ?? {}), groupByLocation: true });
      if (res.ok && res.data?.success) {
        setStations(res.data.stations);
      } else {
        setError(tx.loadFailed);
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStart = async () => {
    if (!selected || starting) return;
    setStarting(true);
    setStartError(null);
    const evses = selected.evses ?? [];
    const userPicked = evses.length > 1 ? selectedEvseId : null;
    if (evses.length > 1 && !userPicked) {
      setStarting(false);
      setStartError(tx.pickConnector);
      return;
    }
    const evseId = userPicked ?? pickEvseForStart(selected)?.evse_id ?? selected.evse_id;
    const res = await empRemoteStart(evseId, { connectorSelected: !!userPicked });
    setStarting(false);
    if (res.ok && res.data?.success) {
      setSelected(null);
      await refreshSession();
    } else if (res.status === 402 && res.data?.reason === 'outstanding_debt') {
      const debt = (res.data.debt_czk ?? 0).toFixed(2);
      setStartError(tx.debt(language === 'en' ? debt : debt.replace('.', ',')));
    } else if (res.status === 402) {
      const min = res.data?.min_balance_czk ?? 200;
      const bal = res.data?.balance_czk;
      setStartError(tx.insufficient(min, bal != null ? bal.toFixed(0) : null));
    } else if (res.status === 409) {
      setStartError(tx.alreadyActive);
      refreshSession();
    } else {
      setStartError(remoteStartErrorMessage(res.data, language));
    }
  };

  const handleStop = async () => {
    if (stopping) return;
    setStopping(true);
    const res = await empRemoteStop(session?.hubject_session_id ?? undefined);
    setStopping(false);
    if (res.ok && res.data?.success) {
      setSession(null);
      refreshSession();
      setTimeout(loadHistory, 4000);
    }
  };

  const RECEIPT_STATUS = tx.receiptStatus;

  if (loading) return <ActivityIndicator style={{ flex: 1 }} color={Colors.brand.accentGreen} />;

  return (
    <>
      <Stack.Screen options={{ title: 'eRoaming (Hubject)', headerShown: true }} />
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          {/* Active session banner */}
          {session && (
            <Animated.View
              entering={FadeInUp.springify().damping(15)}
              style={[styles.sessionBanner, { backgroundColor: Colors.brand.accentGreen }]}
            >
              <View style={styles.sessionHeader}>
                <View style={styles.sessionPulse}>
                  <Ionicons name="flash" size={18} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sessionTitle} numberOfLines={1}>
                    {session.station_name || session.evse_id}
                  </Text>
                  <Text style={styles.sessionStatus}>
                    {tx.sessionStatus[session.session_status] || session.session_status}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.stopButton}
                onPress={handleStop}
                disabled={stopping}
                activeOpacity={0.8}
              >
                {stopping ? (
                  <ActivityIndicator size="small" color={Colors.brand.accentGreen} />
                ) : (
                  <>
                    <Ionicons name="stop-circle" size={18} color="#DC2626" />
                    <Text style={styles.stopButtonText}>{tx.stopCharging}</Text>
                  </>
                )}
              </TouchableOpacity>
            </Animated.View>
          )}

          <View style={[styles.infoCard, { backgroundColor: Colors.brand.accentGreen + '15', borderColor: Colors.brand.accentGreen }]}>
            <Ionicons name="globe" size={20} color={Colors.brand.accentGreen} />
            <Text style={[styles.infoText, { color: colors.text }]}>
              {tx.loaded(stations.length)}
            </Text>
          </View>

          {error && <Text style={{ color: colors.error, padding: 14 }}>{error}</Text>}

          {history.length > 0 && (
            <View style={{ marginBottom: 6 }}>
              <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>{tx.myRoaming}</Text>
              {history.slice(0, 5).map((h) => (
                <TouchableOpacity
                  key={h.id}
                  style={[styles.historyRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
                  onPress={() => router.push(`/emp-receipt/${h.id}`)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="receipt-outline" size={18} color={Colors.brand.accentGreen} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.historyTitle, { color: colors.text }]} numberOfLines={1}>
                      {h.stationName || h.evseId}
                    </Text>
                    <Text style={[styles.historySub, { color: colors.textMuted }]} numberOfLines={1}>
                      {h.endedAt ? formatDbDate(h.endedAt, getLocale(language), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' · ' : ''}
                      {h.energyKwh != null ? `${h.energyKwh.toFixed(2)} kWh · ` : ''}
                      {RECEIPT_STATUS[h.status]}
                    </Text>
                  </View>
                  <Text style={[styles.historyAmount, { color: h.totalCzk != null ? colors.text : colors.textMuted }]}>
                    {h.totalCzk != null ? `${h.totalCzk.toFixed(2)} Kč` : '–'}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {stations.map((s, idx) => {
            const startable = s.status === 'available' && !session;
            return (
              <Animated.View
                key={s.evse_id}
                entering={FadeInDown.delay(Math.min(idx, 8) * 50).springify().damping(16)}
              >
              <PressableScale
                style={[styles.stationCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
                onPress={() => {
                  if (startable) {
                    setStartError(null);
                    setSelected(s);
                  }
                }}
                scaleTo={startable ? 0.97 : 1}
                haptic={startable}
              >
                <View style={styles.headerRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.stationName, { color: colors.text }]} numberOfLines={1}>{s.name}</Text>
                    <Text style={[styles.operator, { color: colors.textMuted }]}>{s.operator}</Text>
                    <Text style={[styles.addr, { color: colors.textMuted }]} numberOfLines={2}>{s.address}</Text>
                  </View>
                  <View style={[styles.statusDot, { backgroundColor: s.status === 'available' ? Colors.brand.accentGreen : s.status === 'occupied' ? colors.warning : colors.textMuted }]} />
                </View>

                <View style={styles.specsRow}>
                  <Spec icon="flash" label={`${s.max_power_kw} kW`} colors={colors} />
                  <Spec icon="hardware-chip" label={s.connectors.map((c) => c.type).join(', ') || '–'} colors={colors} />
                  {(s.price_czk_kwh != null || s.price_per_kwh != null) && (
                    <Spec
                      icon="cash"
                      label={
                        (s.price_czk_kwh != null ? `${s.price_czk_kwh.toFixed(2)} Kč/kWh` : `${s.price_per_kwh!.toFixed(2)} ${s.currency ?? ''}/kWh`) +
                        (s.price_min_czk ? ` + ${s.price_min_czk.toFixed(2)} Kč/min` : '')
                      }
                      colors={colors}
                      highlight
                    />
                  )}
                </View>

                {startable && (
                  <View style={styles.startHint}>
                    <Ionicons name="play-circle" size={16} color={Colors.brand.accentGreen} />
                    <Text style={[styles.startHintText, { color: Colors.brand.accentGreen }]}>
                      {tx.tapToCharge}
                    </Text>
                  </View>
                )}
              </PressableScale>
              </Animated.View>
            );
          })}
        </ScrollView>

        {/* Start confirmation modal */}
        <Modal
          visible={selected !== null}
          transparent
          animationType="slide"
          onRequestClose={() => !starting && setSelected(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
              <View style={styles.modalHandle} />
              <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={2}>
                {selected?.name}
              </Text>
              <Text style={[styles.modalOperator, { color: colors.textMuted }]}>
                {selected?.operator}
              </Text>

              <View style={[styles.modalPriceRow, { borderColor: colors.borderLight }]}>
                <View style={styles.modalPriceItem}>
                  <Text style={[styles.modalPriceLabel, { color: colors.textMuted }]}>{tx.power}</Text>
                  <Text style={[styles.modalPriceValue, { color: colors.text }]}>
                    {selected?.max_power_kw ?? '–'} kW
                  </Text>
                </View>
                <View style={styles.modalPriceItem}>
                  <Text style={[styles.modalPriceLabel, { color: colors.textMuted }]}>{tx.priceInclRoaming}</Text>
                  <Text style={[styles.modalPriceValue, { color: Colors.brand.accentGreen }]}>
                    {selected?.price_czk_kwh != null
                      ? `${selected.price_czk_kwh.toFixed(2)} Kč/kWh${selected.price_min_czk ? ` + ${selected.price_min_czk.toFixed(2)} Kč/min` : ''}`
                      : selected?.price_per_kwh != null ? `${selected.price_per_kwh.toFixed(2)} ${selected.currency ?? ''}/kWh` : tx.perCdr}
                  </Text>
                </View>
              </View>

              {(selected?.evses?.length ?? 0) > 1 && (
                <View style={styles.connectorBlock}>
                  <Text style={[styles.modalPriceLabel, { color: colors.textMuted }]}>
                    {tx.connectorPick}
                  </Text>
                  <View style={styles.connectorRow}>
                    {selected!.evses.map((e) => {
                      const active = selectedEvseId === e.evse_id;
                      const idx = e.evse_id.split('*').pop();
                      return (
                        <TouchableOpacity
                          key={e.evse_id}
                          onPress={() => { setSelectedEvseId(e.evse_id); setStartError(null); }}
                          style={[
                            styles.connectorChip,
                            { borderColor: active ? Colors.brand.accentGreen : colors.borderLight,
                              backgroundColor: active ? 'rgba(22,163,74,0.12)' : 'transparent' },
                          ]}
                        >
                          <Text style={{ color: active ? Colors.brand.accentGreen : colors.text, fontWeight: '700', fontSize: 13 }}>
                            #{idx}
                          </Text>
                          <Text style={{ color: colors.textMuted, fontSize: 11 }}>{describeEvse(e, language)}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              <Text style={[styles.modalNote, { color: colors.textMuted }]}>
                {tx.note}
              </Text>

              {startError && (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={16} color="#DC2626" />
                  <Text style={styles.errorBoxText}>{startError}</Text>
                </View>
              )}

              <PressableScale
                style={[styles.primaryButton, { backgroundColor: Colors.brand.accentGreen, opacity: starting ? 0.7 : 1 }]}
                onPress={handleStart}
                disabled={starting}
                scaleTo={0.96}
              >
                {starting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="flash" size={18} color="#fff" />
                    <Text style={styles.primaryButtonText}>{tx.startCharging}</Text>
                  </>
                )}
              </PressableScale>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => { setSelected(null); setSelectedEvseId(null); }}
                disabled={starting}
              >
                <Text style={[styles.cancelButtonText, { color: colors.textMuted }]}>{tx.cancel}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </>
  );
}

function Spec({ icon, label, colors, highlight }: { icon: keyof typeof Ionicons.glyphMap; label: string; colors: any; highlight?: boolean }) {
  return (
    <View style={styles.spec}>
      <Ionicons name={icon} size={14} color={highlight ? Colors.brand.accentGreen : colors.textMuted} />
      <Text style={{ color: highlight ? Colors.brand.accentGreen : colors.text, fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Layout.spacing.lg, gap: 10, paddingBottom: 40 },
  infoCard: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  infoText: { flex: 1, fontSize: 13, lineHeight: 18 },
  stationCard: { padding: 14, borderRadius: 12, borderWidth: 1 },
  headerRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stationName: { fontSize: 15, fontWeight: '700' },
  operator: { fontSize: 12, marginTop: 2 },
  addr: { fontSize: 12, marginTop: 2 },
  statusDot: { width: 12, height: 12, borderRadius: 6, marginTop: 4 },
  specsRow: { flexDirection: 'row', gap: 14, marginTop: 12, flexWrap: 'wrap' },
  spec: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  startHint: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  startHintText: { fontSize: 12, fontWeight: '700' },

  // Active session banner
  sessionBanner: { borderRadius: 14, padding: 14, gap: 12 },
  sessionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sessionPulse: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', justifyContent: 'center',
  },
  sessionTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  sessionStatus: { color: 'rgba(255,255,255,0.9)', fontSize: 12, marginTop: 2 },
  stopButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#fff', borderRadius: 10, paddingVertical: 10,
  },
  stopButtonText: { color: '#DC2626', fontSize: 14, fontWeight: '700' },

  // Start confirmation modal
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: Layout.spacing.lg, paddingBottom: 34,
  },
  modalHandle: {
    alignSelf: 'center', width: 40, height: 4, borderRadius: 2,
    backgroundColor: 'rgba(128,128,128,0.4)', marginBottom: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  modalOperator: { fontSize: 13, marginTop: 2, marginBottom: 14 },
  modalPriceRow: {
    flexDirection: 'row', borderWidth: 1, borderRadius: 12, padding: 12, gap: 12,
  },
  modalPriceItem: { flex: 1 },
  modalPriceLabel: { fontSize: 11, marginBottom: 2 },
  modalPriceValue: { fontSize: 16, fontWeight: '700' },
  modalNote: { fontSize: 12, lineHeight: 17, marginTop: 12 },
  connectorBlock: { marginTop: 14 },
  sectionTitle: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, marginLeft: 4 },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 8 },
  historyTitle: { fontSize: 14, fontWeight: '600' },
  historySub: { fontSize: 12, marginTop: 2 },
  historyAmount: { fontSize: 14, fontWeight: '700' },
  connectorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  connectorChip: { borderWidth: 1.5, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, minWidth: 96, alignItems: 'center', gap: 2 },
  errorBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: 'rgba(220,38,38,0.1)', borderRadius: 10, padding: 10, marginTop: 12,
  },
  errorBoxText: { flex: 1, color: '#DC2626', fontSize: 12, lineHeight: 16 },
  primaryButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 12, paddingVertical: 14, marginTop: 16,
  },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  cancelButton: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  cancelButtonText: { fontSize: 14, fontWeight: '600' },
});
