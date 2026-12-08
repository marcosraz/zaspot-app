/**
 * EMP Roaming Stations — Hubject Network (500k+ across Europe)
 *
 * Customers can start/stop charging at foreign stations here. The chain:
 * empRemoteStart → /api/emp/remote-start → OICP adapter → Hubject → CPO.
 * While a session runs, a status banner is shown and polled every 10s.
 *
 * What the banner can honestly say: the operator answers a start with
 * "accepted" or a refusal — and that answer may take up to a minute, so the
 * server replies `pending` first and the result arrives through the session
 * poll. After "accepted" hardly any operator reports whether the car really
 * charges, so the banner says "start accepted" and points to the charger; a
 * start that fails later comes back as `lastFailed` with its reason.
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
  Alert,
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
import { pickEvseForStart, describeEvse, describeChargePoint, remoteStartErrorMessage, sitePlugTypes } from '../../lib/empRoaming';
import { takeHandedOverEmpSite } from '../../lib/empHandoff';
import { fetchEmpSessions, EmpReceipt } from '../../lib/v2Features';
import { formatDbDate } from '../../lib/dates';
import { useLanguage } from '../../context/LanguageContext';
import { getLocale, Language } from '../../constants/translations';

const SESSION_POLL_MS = 10_000;
/** While the operator's answer to a start is outstanding, look more often. */
const PENDING_POLL_MS = 3_000;
/** How long to keep looking for a start the server reported as `pending`. */
const AWAIT_START_MS = 100_000;
/** After this long without a plugged-in car, hint that nothing is charging. */
const NOT_CONNECTED_HINT_MS = 3 * 60_000;
/** How long the station list waits for a position before it loads without one. */
const LOCATION_WAIT_MS = 5_000;
/** A position the phone already has is good enough if it is at most this old. */
const LAST_POSITION_MAX_AGE_MS = 15 * 60_000;
/** A station list that could not be loaded is asked for again after this long
 *  (the server's own "busy" answer, 503, says Retry-After: 5). */
const LIST_RETRY_MS = 5_000;
/** Requests for the station list before the screen says it could not load it. */
const LIST_ATTEMPTS = 3;

/** Failed starts already shown (or seen in the start sheet) in this app run. */
const shownFailedStartIds = new Set<string>();

interface Notice {
  kind: 'error' | 'info';
  title?: string;
  text: string;
}

interface EmpTexts {
  sessionStatus: Record<string, string>;
  /** Under "start accepted": where to follow the charge. */
  acceptedHint: string;
  /** Same place, when the station reports no connected car minutes after the start. */
  notConnectedHint: string;
  startFailedTitle: string;
  stopPending: string;
  stopNotConfirmed: string;
  stopFailed: string;
  startStillPending: string;
  /** Starting or stopping needs an account; the station list does not. */
  loginTitle: string;
  loginMessage: string;
  signIn: string;
  receiptStatus: Record<EmpReceipt['status'], string>;
  loadFailed: string;
  pickConnector: string;
  debt: (amount: string) => string;
  insufficient: (min: number, bal: string | null) => string;
  alreadyActive: string;
  tryAgainNow: string;
  stopCharging: string;
  loaded: (n: number) => string;
  myRoaming: string;
  tapToCharge: string;
  tapIfPlugged: string;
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
    sessionStatus: { pending: 'Čekáme na odpověď operátora… (může trvat až minutu)', authorizing: 'Operátor start přijal', active: 'Nabíjení probíhá' },
    acceptedHint: 'Průběh nabíjení sledujte na stojanu nebo ve voze – operátor nám ho nehlásí. Cena se odečte po ukončení.',
    notConnectedHint: 'Stanice zatím nehlásí připojené vozidlo. Pokud nenabíjíte, relaci ukončete a spusťte nabíjení znovu.',
    startFailedTitle: 'Nabíjení se nespustilo',
    stopPending: 'Požadavek na ukončení je odeslán, čekáme na potvrzení operátora.',
    stopNotConfirmed: 'Relace je ukončena, operátor ale zastavení nepotvrdil (relaci už neeviduje). Pokud vůz stále nabíjí, ukončete nabíjení na stojanu nebo ve voze.',
    stopFailed: 'Ukončení se nepodařilo doručit na stanici. Zkuste to znovu, nebo nabíjení ukončete na stojanu či odpojením kabelu.',
    startStillPending: 'Start se ještě zpracovává. Zkuste to prosím za pár vteřin.',
    loginTitle: 'Přihlášení',
    loginMessage: 'Pro zahájení nabíjení se prosím přihlaste.',
    signIn: 'Přihlásit se',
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
    alreadyActive: 'Máte ještě otevřené roamingové nabíjení. Nejdřív ho ukončete tlačítkem „Ukončit nabíjení“, potom můžete spustit nové.',
    tryAgainNow: 'Předchozí relace je už uzavřená. Klepněte prosím znovu na „Zahájit nabíjení“.',
    stopCharging: 'Ukončit nabíjení',
    loaded: (n) => `Načteno ${n} stanic z evropské Hubject sítě. Plaťte s vaším ZAspot kreditem.`,
    myRoaming: 'Moje roamingová nabíjení',
    tapToCharge: 'Klepněte pro nabíjení',
    tapIfPlugged: 'Není hlášena jako volná – klepněte, pokud je připojen váš vůz',
    power: 'Výkon',
    priceInclRoaming: 'Cena vč. roamingu',
    perCdr: 'dle CDR',
    connectorPick: 'Konektor (kam je zapojené auto)',
    note: 'Částka se odečte z vašeho ZAspot kreditu po ukončení nabíjení. Zobrazená cena už obsahuje roamingovou přirážku. Minimální kredit: 200 Kč (AC), 500–800 Kč (DC).',
    startCharging: 'Zahájit nabíjení',
    cancel: 'Zrušit',
  },
  en: {
    sessionStatus: { pending: 'Waiting for the operator’s answer… (can take up to a minute)', authorizing: 'Start accepted by the operator', active: 'Charging in progress' },
    acceptedHint: 'Follow the charge on the charger or in your car – the operator does not report it to us. The cost is deducted when it ends.',
    notConnectedHint: 'The station does not report a connected vehicle yet. If you are not charging, end the session and start again.',
    startFailedTitle: 'Charging did not start',
    stopPending: 'Stop request sent, waiting for the operator to confirm.',
    stopNotConfirmed: 'The session is closed, but the operator did not confirm the stop (it no longer knows the session). If the car is still charging, end the charge at the charger or in the car.',
    stopFailed: 'The stop could not be delivered to the station. Try again, or end the charge at the charger or by unplugging.',
    startStillPending: 'The start is still being processed. Please try again in a few seconds.',
    loginTitle: 'Sign in',
    loginMessage: 'Please sign in to start charging.',
    signIn: 'Sign in',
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
    alreadyActive: 'You still have an open roaming charge. End it with “Stop charging” first, then you can start a new one.',
    tryAgainNow: 'The previous session is closed now. Please tap “Start charging” again.',
    stopCharging: 'Stop charging',
    loaded: (n) => `Loaded ${n} stations from the European Hubject network. Pay with your ZAspot credit.`,
    myRoaming: 'My roaming charges',
    tapToCharge: 'Tap to charge',
    tapIfPlugged: 'Not reported as free – tap if your car is plugged in',
    power: 'Power',
    priceInclRoaming: 'Price incl. roaming',
    perCdr: 'per CDR',
    connectorPick: 'Connector (where your car is plugged in)',
    note: 'The amount is deducted from your ZAspot credit after charging ends. The displayed price already includes the roaming surcharge. Minimum credit: 200 CZK (AC), 500–800 CZK (DC).',
    startCharging: 'Start charging',
    cancel: 'Cancel',
  },
  de: {
    sessionStatus: { pending: 'Warten auf die Antwort des Betreibers … (kann bis zu einer Minute dauern)', authorizing: 'Start vom Betreiber angenommen', active: 'Ladevorgang läuft' },
    acceptedHint: 'Den Ladeverlauf sehen Sie an der Ladesäule oder im Fahrzeug – der Betreiber meldet ihn uns nicht. Abgerechnet wird nach dem Ende.',
    notConnectedHint: 'Die Ladestation meldet bisher kein angeschlossenes Fahrzeug. Wenn Sie nicht laden, beenden Sie die Sitzung und starten Sie erneut.',
    startFailedTitle: 'Ladevorgang nicht gestartet',
    stopPending: 'Stopp-Anfrage gesendet, wir warten auf die Bestätigung des Betreibers.',
    stopNotConfirmed: 'Die Sitzung ist beendet, der Betreiber hat den Stopp aber nicht bestätigt (er kennt die Sitzung nicht mehr). Lädt das Fahrzeug noch, beenden Sie den Ladevorgang an der Ladesäule oder im Fahrzeug.',
    stopFailed: 'Der Stopp konnte der Ladestation nicht zugestellt werden. Versuchen Sie es erneut oder beenden Sie den Ladevorgang an der Ladesäule bzw. durch Abziehen des Kabels.',
    startStillPending: 'Der Start wird noch verarbeitet. Bitte versuchen Sie es in ein paar Sekunden erneut.',
    loginTitle: 'Anmeldung',
    loginMessage: 'Bitte melden Sie sich an, um den Ladevorgang zu starten.',
    signIn: 'Anmelden',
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
    alreadyActive: 'Sie haben noch einen offenen Roaming-Ladevorgang. Beenden Sie ihn zuerst mit „Laden beenden“, danach können Sie neu starten.',
    tryAgainNow: 'Die vorherige Sitzung ist inzwischen abgeschlossen. Tippen Sie bitte noch einmal auf „Laden starten“.',
    stopCharging: 'Laden beenden',
    loaded: (n) => `${n} Ladestationen aus dem europäischen Hubject-Netz geladen. Bezahlen Sie mit Ihrem ZAspot-Guthaben.`,
    myRoaming: 'Meine Roaming-Ladevorgänge',
    tapToCharge: 'Zum Laden tippen',
    tapIfPlugged: 'Nicht als frei gemeldet – tippen, wenn Ihr Fahrzeug angeschlossen ist',
    power: 'Leistung',
    priceInclRoaming: 'Preis inkl. Roaming',
    perCdr: 'laut CDR',
    connectorPick: 'Anschluss (an dem das Auto angeschlossen ist)',
    note: 'Der Betrag wird nach Ende des Ladevorgangs von Ihrem ZAspot-Guthaben abgezogen. Der angezeigte Preis enthält bereits den Roaming-Aufschlag. Mindestguthaben: 200 Kč (AC), 500–800 Kč (DC).',
    startCharging: 'Laden starten',
    cancel: 'Abbrechen',
  },
  pl: {
    sessionStatus: { pending: 'Czekamy na odpowiedź operatora… (może potrwać do minuty)', authorizing: 'Operator przyjął start', active: 'Trwa ładowanie' },
    acceptedHint: 'Przebieg ładowania sprawdzisz na stacji lub w samochodzie – operator nam go nie przekazuje. Koszt zostanie pobrany po zakończeniu.',
    notConnectedHint: 'Stacja nie zgłasza jeszcze podłączonego pojazdu. Jeśli nie ładujesz, zakończ sesję i uruchom ładowanie ponownie.',
    startFailedTitle: 'Ładowanie nie zostało uruchomione',
    stopPending: 'Żądanie zakończenia wysłane, czekamy na potwierdzenie operatora.',
    stopNotConfirmed: 'Sesja została zamknięta, ale operator nie potwierdził zatrzymania (nie ma już tej sesji). Jeśli samochód nadal się ładuje, zakończ ładowanie na stacji lub w samochodzie.',
    stopFailed: 'Nie udało się dostarczyć zatrzymania do stacji. Spróbuj ponownie lub zakończ ładowanie na stacji albo odłączając kabel.',
    startStillPending: 'Start jest jeszcze przetwarzany. Spróbuj ponownie za kilka sekund.',
    loginTitle: 'Logowanie',
    loginMessage: 'Zaloguj się, aby rozpocząć ładowanie.',
    signIn: 'Zaloguj się',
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
    alreadyActive: 'Masz jeszcze otwarte ładowanie w roamingu. Najpierw zakończ je przyciskiem „Zakończ ładowanie”, potem możesz uruchomić nowe.',
    tryAgainNow: 'Poprzednia sesja jest już zamknięta. Naciśnij ponownie „Rozpocznij ładowanie”.',
    stopCharging: 'Zakończ ładowanie',
    loaded: (n) => `Wczytano ${n} stacji z europejskiej sieci Hubject. Płać środkami ZAspot.`,
    myRoaming: 'Moje ładowania w roamingu',
    tapToCharge: 'Dotknij, aby ładować',
    tapIfPlugged: 'Nie jest zgłoszona jako wolna – dotknij, jeśli Twój pojazd jest podłączony',
    power: 'Moc',
    priceInclRoaming: 'Cena z roamingiem',
    perCdr: 'wg CDR',
    connectorPick: 'Złącze (do którego podłączony jest samochód)',
    note: 'Kwota zostanie pobrana z Twoich środków ZAspot po zakończeniu ładowania. Wyświetlana cena zawiera już dopłatę roamingową. Minimalne środki: 200 Kč (AC), 500–800 Kč (DC).',
    startCharging: 'Rozpocznij ładowanie',
    cancel: 'Anuluj',
  },
  hr: {
    sessionStatus: { pending: 'Čekamo odgovor operatera… (može potrajati do jedne minute)', authorizing: 'Operater je prihvatio pokretanje', active: 'Punjenje je u tijeku' },
    acceptedHint: 'Tijek punjenja pratite na punionici ili u vozilu – operater nam ga ne javlja. Iznos se oduzima po završetku.',
    notConnectedHint: 'Punionica još ne javlja priključeno vozilo. Ako ne punite, završite sesiju i pokrenite ponovno.',
    startFailedTitle: 'Punjenje nije pokrenuto',
    stopPending: 'Zahtjev za zaustavljanje je poslan, čekamo potvrdu operatera.',
    stopNotConfirmed: 'Sesija je zatvorena, ali operater nije potvrdio zaustavljanje (više ne vodi tu sesiju). Ako se vozilo i dalje puni, završite punjenje na punionici ili u vozilu.',
    stopFailed: 'Zaustavljanje nije isporučeno punionici. Pokušajte ponovno ili završite punjenje na punionici odnosno odspajanjem kabela.',
    startStillPending: 'Pokretanje se još obrađuje. Pokušajte ponovno za nekoliko sekundi.',
    loginTitle: 'Prijava',
    loginMessage: 'Za pokretanje punjenja prijavite se.',
    signIn: 'Prijavi se',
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
    alreadyActive: 'Još imate otvoreno roaming punjenje. Najprije ga završite gumbom „Završi punjenje“, zatim možete pokrenuti novo.',
    tryAgainNow: 'Prethodna sesija je sada zatvorena. Ponovno dodirnite „Pokreni punjenje“.',
    stopCharging: 'Završi punjenje',
    loaded: (n) => `Učitano ${n} punionica iz europske mreže Hubject. Plaćajte svojim ZAspot kreditom.`,
    myRoaming: 'Moja roaming punjenja',
    tapToCharge: 'Dodirnite za punjenje',
    tapIfPlugged: 'Nije prijavljena kao slobodna – dodirnite ako je vaše vozilo priključeno',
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
  // Something the customer has to be told outside the start sheet: a start
  // that failed after all, or what became of a stop.
  const [notice, setNotice] = useState<Notice | null>(null);
  // The server answered a start with `pending`; until this time we keep
  // looking for its outcome even if no session is visible yet.
  const [awaitStartUntil, setAwaitStartUntil] = useState<number | null>(null);
  // Whether the last look at the server worked — tells "the operator stays
  // silent" apart from "we are offline" when the waiting runs out.
  const lastReadOk = useRef(true);

  // Start flow (confirm modal)
  const [selected, setSelected] = useState<EmpStation | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  // Connector the user picked in the start sheet (multi-connector sites). The
  // plugged-in connector usually reports "occupied", so auto-picking a free one
  // starts the wrong cable — the user has to choose.
  const [selectedEvseId, setSelectedEvseId] = useState<string | null>(null);
  // The open sheet came from the map's "Charge" button (lib/empHandoff):
  // backing out of it leads back to the map, not into the list.
  const sheetFromMap = useRef(false);

  /** "#E00000068 · CHAdeMO · 50 kW" for the banner. Plug and power come from
   *  the loaded list (the customer is standing at that site); if the charge
   *  point is not in it, the number alone still tells which one was started. */
  const sessionPoint = (evseId: string) => {
    for (const site of stations) {
      const evse = site.evses.find((e) => e.evse_id === evseId);
      if (evse) return describeChargePoint(evseId, evse);
      if (site.evse_id === evseId) {
        return describeChargePoint(evseId, {
          plugs: site.connectors.map((c) => c.type),
          power_kw: site.max_power_kw,
          power_type: null,
        });
      }
    }
    return describeChargePoint(evseId);
  };

  /** Open the start sheet for a site. The connector choice starts empty every
   *  time: it belongs to one site and must never reach the next one. */
  const openSheet = (site: EmpStation, fromMap = false) => {
    sheetFromMap.current = fromMap;
    setStartError(null);
    setSelectedEvseId(null);
    setSelected(site);
  };
  const closeSheet = () => {
    setSelected(null);
    setSelectedEvseId(null);
  };
  /** The user backs out of the sheet without starting. */
  const dismissSheet = () => {
    closeSheet();
    if (sheetFromMap.current) {
      sheetFromMap.current = false;
      if (router.canGoBack()) router.back();
    }
  };

  // The map's "Charge" button leads here with the site the user tapped, when
  // the site has more charge points than the map's own dialog can offer.
  useEffect(() => {
    const site = takeHandedOverEmpSite();
    if (site) openSheet(site, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Past roaming sessions with what they cost (receipt per row).
  const [history, setHistory] = useState<EmpReceipt[]>([]);
  const loadHistory = useCallback(async () => {
    const res = await fetchEmpSessions();
    if (res.ok && res.data?.success) setHistory(res.data.sessions.filter((s) => s.status !== 'active'));
  }, []);

  /**
   * Read the session from the server. A start that has just failed comes back
   * as `lastFailed`; it is shown once — unless `quietFailed`, used right after
   * the start sheet has already told the customer why.
   * Returns the session (null = none, undefined = could not be read).
   */
  const refreshSession = useCallback(async (opts?: { quietFailed?: boolean }): Promise<EmpRoamingSession | null | undefined> => {
    const res = await fetchActiveEmpSession();
    if (res.status === 401) {
      // Signed out (or the login expired): there is no session to show.
      lastReadOk.current = true;
      setSession(null);
      setAwaitStartUntil(null);
      return null;
    }
    if (!res.ok || !res.data?.success) {
      lastReadOk.current = false;
      return undefined;
    }
    lastReadOk.current = true;
    const current = res.data.session;
    setSession(current);
    if (current) {
      setAwaitStartUntil(null);
      return current;
    }
    const failed = res.data.lastFailed;
    if (failed && !shownFailedStartIds.has(failed.id)) {
      shownFailedStartIds.add(failed.id);
      setAwaitStartUntil(null);
      if (!opts?.quietFailed) {
        setNotice({
          kind: 'error',
          title: failed.station_name ? `${tx.startFailedTitle} · ${failed.station_name}` : tx.startFailedTitle,
          text: remoteStartErrorMessage({ reason: failed.reason }, language),
        });
      }
    }
    return null;
  }, [tx, language]);

  // Poll while a session runs, so the banner tracks pending → accepted →
  // gone, and while the outcome of a `pending` start is still outstanding.
  const sessionStatus = session?.session_status ?? null;
  const waitingForStart = awaitStartUntil != null;
  useEffect(() => {
    if (!sessionStatus && !waitingForStart) return;
    const fast = sessionStatus === 'pending' || (!sessionStatus && waitingForStart);
    const timer = setInterval(() => {
      if (!sessionStatus && awaitStartUntil != null && Date.now() > awaitStartUntil) {
        // No session and no recorded failure after all this time. If we could
        // not even reach our own server, say that — we do not know what the
        // station did.
        setAwaitStartUntil(null);
        setNotice(
          lastReadOk.current
            ? { kind: 'error', title: tx.startFailedTitle, text: remoteStartErrorMessage({ reason: 'no_answer' }, language) }
            : { kind: 'error', text: remoteStartErrorMessage(undefined, language, 0) }
        );
        return;
      }
      refreshSession();
    }, fast ? PENDING_POLL_MS : SESSION_POLL_MS);
    return () => clearInterval(timer);
  }, [sessionStatus, waitingForStart, awaitStartUntil, refreshSession, tx, language]);

  // (Re)load the history at the start and whenever a session has just ended.
  useEffect(() => {
    if (!sessionStatus) loadHistory();
  }, [sessionStatus, loadHistory]);

  useEffect(() => {
    let gone = false;
    type Position = { latitude: number; longitude: number };

    // group=location: one row per site with evses[] → connector picker works and
    // multi-connector sites no longer appear as duplicate rows.
    const loadStations = async (position: Position | null, isRefinement = false) => {
      for (let attempt = 1; ; attempt++) {
        const res = await fetchEmpStations({
          ...(position ? { lat: position.latitude, lng: position.longitude, radius_km: 50 } : {}),
          groupByLocation: true,
        });
        if (gone) return;
        if (res.ok && res.data?.success) {
          setStations(res.data.stations);
          setError(null);
          break;
        }
        // The nearby list is a bonus on top of the list already shown.
        if (isRefinement) break;
        // "Busy" (503, 429), a server error or no answer at all may be over in
        // a moment; any other refusal will not change by asking again. With no
        // answer each try has already taken up to 15 s, so one repeat is enough.
        const mayPass = res.status === 0 || res.status === 429 || res.status >= 500;
        const attempts = res.status === 0 ? 2 : LIST_ATTEMPTS;
        if (!mayPass || attempt >= attempts) {
          setError(tx.loadFailed);
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, LIST_RETRY_MS));
        if (gone) return;
      }
      setLoading(false);
    };

    (async () => {
      refreshSession();
      // The position only decides which stations are listed. Indoors or under a
      // roof a fix can take a minute or never come, so the list waits for it
      // only briefly — and nothing else on the screen waits for it at all.
      let position: Position | null = null;
      // A fix that was asked for but did not come in time for the first list.
      let lateFix: Promise<Position | null> | null = null;
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const recent = await Location.getLastKnownPositionAsync({ maxAge: LAST_POSITION_MAX_AGE_MS }).catch(() => null);
          if (recent) {
            position = recent.coords;
          } else {
            const fix = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).then(
              (loc): Position | null => loc.coords,
              () => null
            );
            position = await Promise.race([
              fix,
              new Promise<null>((resolve) => setTimeout(() => resolve(null), LOCATION_WAIT_MS)),
            ]);
            if (!position) {
              lateFix = fix;
              // Where the phone last was, however long ago, still beats a list
              // without any place — the fix corrects it if it comes.
              const old = await Location.getLastKnownPositionAsync().catch(() => null);
              if (old) position = old.coords;
            }
          }
        }
      } catch {
        // no location → generic list
      }
      if (gone) return;
      await loadStations(position);
      if (lateFix) {
        const late = await lateFix;
        if (late && !gone) await loadStations(late, true);
      }
    })();
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The list is public, starting and stopping are not: say so instead of
  // letting a missing login look like a refusal by the operator.
  const askToSignIn = () => {
    Alert.alert(tx.loginTitle, tx.loginMessage, [
      { text: tx.cancel, style: 'cancel' },
      { text: tx.signIn, onPress: () => router.push('/(auth)/login') },
    ]);
  };

  const handleStart = async () => {
    if (!selected || starting) return;
    setStarting(true);
    setStartError(null);
    const evses = selected.evses ?? [];
    // Only a charge point of THIS site counts as chosen.
    const userPicked =
      evses.length > 1 ? (evses.find((e) => e.evse_id === selectedEvseId)?.evse_id ?? null) : null;
    if (evses.length > 1 && !userPicked) {
      setStarting(false);
      setStartError(tx.pickConnector);
      return;
    }
    const evseId = userPicked ?? pickEvseForStart(selected)?.evse_id ?? selected.evse_id;
    const res = await empRemoteStart(evseId, { connectorSelected: !!userPicked });
    setStarting(false);
    if (res.ok && res.data?.success) {
      closeSheet();
      setNotice(null);
      // `pending`: the operator has not answered yet. The banner shows the
      // waiting session; its outcome arrives through the poll.
      if (res.data.pending) setAwaitStartUntil(Date.now() + AWAIT_START_MS);
      await refreshSession();
    } else if (res.status === 401) {
      // Close the sheet first — it would stay on top of the login screen.
      closeSheet();
      askToSignIn();
    } else if (res.status === 402 && res.data?.reason === 'outstanding_debt') {
      const debt = (res.data.debt_czk ?? 0).toFixed(2);
      setStartError(tx.debt(language === 'en' ? debt : debt.replace('.', ',')));
    } else if (res.status === 402) {
      const min = res.data?.min_balance_czk ?? 200;
      const bal = res.data?.balance_czk;
      setStartError(tx.insufficient(min, bal != null ? bal.toFixed(0) : null));
    } else if (res.status === 409) {
      // Something of ours is still open and blocks a new start. Close the
      // sheet so the banner with that session — and its stop button — is what
      // the user sees, and say what to do about it.
      const current = await refreshSession();
      if (current) {
        closeSheet();
        setNotice({
          kind: 'info',
          text: current.session_status === 'pending' ? tx.startStillPending : tx.alreadyActive,
        });
      } else {
        // null: the blocking session closed in the meantime, the sheet stays
        // open for another tap. undefined: we could not read it.
        setStartError(current === null ? tx.tryAgainNow : tx.alreadyActive);
      }
    } else if (res.status === 0) {
      // Our request got no answer — it may still have gone through. Look for
      // the session before suggesting another try.
      setStartError(remoteStartErrorMessage(res.data, language, 0));
      const current = await refreshSession({ quietFailed: true });
      if (current) {
        setStartError(null);
        closeSheet();
      }
    } else {
      setStartError(remoteStartErrorMessage(res.data, language, res.status));
      // The sheet has said why; don't repeat it as a notice afterwards.
      refreshSession({ quietFailed: true });
    }
  };

  const handleStop = async () => {
    if (stopping) return;
    setStopping(true);
    const res = await empRemoteStop(session?.hubject_session_id ?? undefined);
    setStopping(false);
    if (res.ok && res.data?.success) {
      if (res.data.pending) {
        // Sent, but the operator has not confirmed yet: the banner stays until
        // the poll sees the session closed.
        setNotice({ kind: 'info', text: tx.stopPending });
        refreshSession();
        return;
      }
      setSession(null);
      setNotice(res.data.stop_confirmed === false ? { kind: 'info', text: tx.stopNotConfirmed } : null);
      refreshSession();
      setTimeout(loadHistory, 4000);
    } else if (res.status === 409 && res.data?.reason === 'start_pending') {
      setNotice({ kind: 'info', text: tx.startStillPending });
    } else if (res.status === 401) {
      askToSignIn();
    } else if (res.status === 404) {
      // Already over on the server (closed by its CDR meanwhile).
      setSession(null);
      refreshSession();
      setTimeout(loadHistory, 4000);
    } else {
      setNotice({ kind: 'error', text: tx.stopFailed });
      refreshSession();
    }
  };

  // Hint under the banner's status line. "Start accepted" is all we know from
  // the operator; the connector status can at least say that no car is plugged in.
  // (The 10 s session poll re-renders this, so the age check stays current.)
  const sessionAgeMs = session?.requested_at ? Date.now() - new Date(session.requested_at).getTime() : 0;
  const sessionHint =
    session?.session_status !== 'authorizing' ? null
    : String(session.connector_status ?? '').toLowerCase() === 'available' && sessionAgeMs > NOT_CONNECTED_HINT_MS
      ? tx.notConnectedHint
      : tx.acceptedHint;

  const RECEIPT_STATUS = tx.receiptStatus;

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
                  {/* Which charge point was started — a wrong choice (CHAdeMO
                      for CCS, the charger next door) shows at a glance. */}
                  <Text style={styles.sessionPoint} numberOfLines={1}>
                    {sessionPoint(session.evse_id)}
                  </Text>
                  <Text style={styles.sessionStatus}>
                    {tx.sessionStatus[session.session_status] || session.session_status}
                  </Text>
                </View>
                {session.session_status === 'pending' && <ActivityIndicator size="small" color="#fff" />}
              </View>
              {sessionHint && <Text style={styles.sessionHint}>{sessionHint}</Text>}
              {/* Nothing to stop while the operator has not answered the start. */}
              {session.session_status !== 'pending' && (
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
              )}
            </Animated.View>
          )}

          {/* Outcome of a start or stop that needs saying */}
          {notice && (
            <View
              style={[
                styles.noticeCard,
                notice.kind === 'error'
                  ? { backgroundColor: 'rgba(220,38,38,0.1)', borderColor: '#DC2626' }
                  : { backgroundColor: colors.surface, borderColor: colors.borderLight },
              ]}
            >
              <Ionicons
                name={notice.kind === 'error' ? 'alert-circle' : 'information-circle'}
                size={20}
                color={notice.kind === 'error' ? '#DC2626' : Colors.brand.accentGreen}
              />
              <View style={{ flex: 1 }}>
                {notice.title ? <Text style={[styles.noticeTitle, { color: colors.text }]}>{notice.title}</Text> : null}
                <Text style={[styles.noticeText, { color: colors.text }]}>{notice.text}</Text>
              </View>
              <TouchableOpacity onPress={() => setNotice(null)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          )}

          {/* Only the station list waits for loading. A running session, its
              stop button and any notice above are there from the first moment. */}
          {loading ? (
            <ActivityIndicator style={{ paddingVertical: 48 }} color={Colors.brand.accentGreen} />
          ) : error ? null : (
            <View style={[styles.infoCard, { backgroundColor: Colors.brand.accentGreen + '15', borderColor: Colors.brand.accentGreen }]}>
              <Ionicons name="globe" size={20} color={Colors.brand.accentGreen} />
              <Text style={[styles.infoText, { color: colors.text }]}>
                {tx.loaded(stations.length)}
              </Text>
            </View>
          )}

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
            // Whether a site is "free" is the operator's report about ONE of
            // its charge points (the strongest; the others may well be free),
            // up to a quarter of an hour behind — and the connector with the
            // customer's own car on it reports "occupied". So the report never
            // bars the start (the map does not either); only a session of our
            // own does.
            const startable = !session;
            const reportedFree = s.status === 'available';
            return (
              <Animated.View
                key={s.evse_id}
                entering={FadeInDown.delay(Math.min(idx, 8) * 50).springify().damping(16)}
              >
              <PressableScale
                style={[styles.stationCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
                onPress={() => {
                  if (startable) openSheet(s);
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
                  <Spec icon="hardware-chip" label={sitePlugTypes(s).join(', ') || '–'} colors={colors} />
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
                    <Ionicons name="play-circle" size={16} color={reportedFree ? Colors.brand.accentGreen : colors.textMuted} />
                    <Text style={[styles.startHintText, { color: reportedFree ? Colors.brand.accentGreen : colors.textMuted }]}>
                      {reportedFree ? tx.tapToCharge : tx.tapIfPlugged}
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
          onRequestClose={() => !starting && dismissSheet()}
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
                onPress={dismissSheet}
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
  // flexShrink: the longer hint ("not reported as free …") wraps instead of running out of the card
  startHintText: { fontSize: 12, fontWeight: '700', flexShrink: 1 },

  // Active session banner
  sessionBanner: { borderRadius: 14, padding: 14, gap: 12 },
  sessionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sessionPulse: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', justifyContent: 'center',
  },
  sessionTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  sessionPoint: { color: '#fff', fontSize: 12, fontWeight: '600', marginTop: 2 },
  sessionStatus: { color: 'rgba(255,255,255,0.9)', fontSize: 12, marginTop: 2 },
  sessionHint: { color: 'rgba(255,255,255,0.92)', fontSize: 12, lineHeight: 17 },
  noticeCard: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1, alignItems: 'flex-start' },
  noticeTitle: { fontSize: 13, fontWeight: '700', marginBottom: 2 },
  noticeText: { fontSize: 13, lineHeight: 18 },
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
