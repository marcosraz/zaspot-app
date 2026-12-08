/**
 * Map Screen - Charging stations map with clustering
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  Platform,
  Linking,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import type { Language } from '../../constants/translations';
import { useFavorites } from '../../context/FavoritesContext';
import { useCurrency } from '../../context/CurrencyContext';
import { Colors } from '../../constants/colors';
import { Layout } from '../../constants/layout';
import { ChargingStation } from '../../lib/stations';
import { fetchStationsWithCache, fetchOcppStationsWithCache, formatCacheAge } from '../../lib/stationsCache';
import { fetchEmpStations, empRemoteStart } from '../../lib/v2Features';
import { pickEvseForStart, describeEvse, remoteStartErrorMessage, sitePlugTypes } from '../../lib/empRoaming';
import { handOverEmpSite } from '../../lib/empHandoff';
import { openNavigationTo } from '../../lib/navigation';
import FavoriteButton from '../../components/FavoriteButton';
import { LiveStationPrice } from '../../components/LiveStationPrice';
import { loadPriceContext, getStationPriceCzk, sortByPrice, PriceContext } from '../../lib/stationPrices';
import { calculateDistance } from '../../lib/routePlanner';
import { loadMapPrefs, saveMapPrefs, subscribeMapPrefs } from '../../lib/mapPreferences';

// Diakritika-unempfindlich: "popuvky" findet auch "Popůvky"
const normalizeText = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Region type
type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

interface MapTexts {
  roamingNote: string;
  loginTitle: string;
  loginMessage: string;
  cancel: string;
  signIn: string;
  debtTitle: string;
  debt: (amount: string) => string;
  topUp: string;
  insufficientTitle: string;
  insufficient: (min: number) => string;
  activeTitle: string;
  alreadyActive: string;
  error: string;
  startTitle: string;
  pickConnector: string;
  charge: string;
  cheapestA11y: string;
  cheapest: string;
  loadingMap: string;
  loadingRoaming: string;
  fromMinute: (n: number) => string;
  operatorFee: string;
  externalStation: string;
  cheapestTitle: (nearby: boolean) => string;
  noPricedStations: string;
  tryDisable: (label: string) => string;
  inThisArea: string;
  maxPrice: string;
  maxPriceHint: string;
}

const TEXTS: Record<Language, MapTexts> = {
  cz: {
    roamingNote: 'Částka se odečte z vašeho ZAspot kreditu po nabití. Zobrazená cena už obsahuje roamingovou přirážku. Minimální kredit: 200 Kč (AC), 500–800 Kč (DC).',
    loginTitle: 'Přihlášení',
    loginMessage: 'Pro zahájení nabíjení se prosím přihlaste.',
    cancel: 'Zrušit',
    signIn: 'Přihlásit se',
    debtTitle: 'Nedoplatek',
    debt: (a) => `Z předchozího nabíjení zbývá doplatit ${a} Kč. Po dobití kreditu se strhne automaticky a nabíjení bude znovu možné.`,
    topUp: 'Dobít kredit',
    insufficientTitle: 'Nedostatečný kredit',
    insufficient: (min) => `Pro roaming na této stanici je potřeba alespoň ${min} Kč.`,
    activeTitle: 'Aktivní nabíjení',
    alreadyActive: 'Máte ještě otevřené roamingové nabíjení. Nejdřív ho ukončete tlačítkem „Ukončit nabíjení“, potom můžete spustit nové.',
    error: 'Chyba',
    startTitle: 'Zahájit nabíjení',
    pickConnector: 'Vyberte konektor, do kterého je zapojené vaše auto.',
    charge: 'Nabít',
    cheapestA11y: 'Nejlevnější stanice v okolí',
    cheapest: 'Nejlevnější',
    loadingMap: 'Načítání mapy...',
    loadingRoaming: 'Načítání roamingových stanic...',
    fromMinute: (n) => ` od ${n}. minuty`,
    operatorFee: '(poplatek operátora)',
    externalStation: 'Externí stanice — nabíjení přes ZAspot zde není dostupné.',
    cheapestTitle: (nearby) => `Nejlevnější ${nearby ? 'v okolí (30 km)' : 'stanice'}`,
    noPricedStations: 'Žádné stanice se zveřejněnou cenou',
    tryDisable: (l) => `. Zkuste zrušit „${l}".`,
    inThisArea: ' v této oblasti.',
    maxPrice: 'Max. cena',
    maxPriceHint: 'Stanice bez zveřejněné ceny jsou při aktivním filtru skryté.',
  },
  en: {
    roamingNote: 'The amount is deducted from your ZAspot credit after charging. The displayed price already includes the roaming surcharge. Minimum credit: 200 CZK (AC), 500–800 CZK (DC).',
    loginTitle: 'Sign in',
    loginMessage: 'Please sign in to start charging.',
    cancel: 'Cancel',
    signIn: 'Sign in',
    debtTitle: 'Outstanding balance',
    debt: (a) => `${a} CZK is still outstanding from a previous charge. It is deducted automatically after you top up, and charging becomes available again.`,
    topUp: 'Top up credit',
    insufficientTitle: 'Insufficient credit',
    insufficient: (min) => `Roaming at this station requires at least ${min} CZK.`,
    activeTitle: 'Active charging',
    alreadyActive: 'You still have an open roaming charge. End it with “Stop charging” first, then you can start a new one.',
    error: 'Error',
    startTitle: 'Start charging',
    pickConnector: 'Select the connector your car is plugged into.',
    charge: 'Charge',
    cheapestA11y: 'Cheapest stations nearby',
    cheapest: 'Cheapest',
    loadingMap: 'Loading map...',
    loadingRoaming: 'Loading roaming stations...',
    fromMinute: (n) => ` from minute ${n}`,
    operatorFee: '(operator fee)',
    externalStation: 'External station — charging via ZAspot is not available here.',
    cheapestTitle: (nearby) => (nearby ? 'Cheapest nearby (30 km)' : 'Cheapest stations'),
    noPricedStations: 'No stations with a published price',
    tryDisable: (l) => `. Try turning off "${l}".`,
    inThisArea: ' in this area.',
    maxPrice: 'Max. price',
    maxPriceHint: 'Stations without a published price are hidden while this filter is active.',
  },
  de: {
    roamingNote: 'Der Betrag wird nach dem Laden von Ihrem ZAspot-Guthaben abgezogen. Der angezeigte Preis enthält bereits den Roaming-Aufschlag. Mindestguthaben: 200 Kč (AC), 500–800 Kč (DC).',
    loginTitle: 'Anmeldung',
    loginMessage: 'Bitte melden Sie sich an, um den Ladevorgang zu starten.',
    cancel: 'Abbrechen',
    signIn: 'Anmelden',
    debtTitle: 'Offener Betrag',
    debt: (a) => `Aus einem früheren Ladevorgang sind noch ${a} Kč offen. Der Betrag wird nach dem Aufladen automatisch abgezogen und Laden ist wieder möglich.`,
    topUp: 'Guthaben aufladen',
    insufficientTitle: 'Unzureichendes Guthaben',
    insufficient: (min) => `Für Roaming an dieser Ladestation sind mindestens ${min} Kč erforderlich.`,
    activeTitle: 'Aktiver Ladevorgang',
    alreadyActive: 'Sie haben noch einen offenen Roaming-Ladevorgang. Beenden Sie ihn zuerst mit „Laden beenden“, danach können Sie neu starten.',
    error: 'Fehler',
    startTitle: 'Laden starten',
    pickConnector: 'Wählen Sie den Anschluss, an dem Ihr Auto angeschlossen ist.',
    charge: 'Laden',
    cheapestA11y: 'Günstigste Ladestationen in der Nähe',
    cheapest: 'Günstigste',
    loadingMap: 'Karte wird geladen...',
    loadingRoaming: 'Roaming-Ladestationen werden geladen...',
    fromMinute: (n) => ` ab der ${n}. Minute`,
    operatorFee: '(Gebühr des Betreibers)',
    externalStation: 'Externe Ladestation — Laden über ZAspot ist hier nicht möglich.',
    cheapestTitle: (nearby) => (nearby ? 'Am günstigsten in der Nähe (30 km)' : 'Günstigste Ladestationen'),
    noPricedStations: 'Keine Ladestationen mit veröffentlichtem Preis',
    tryDisable: (l) => `. Deaktivieren Sie „${l}".`,
    inThisArea: ' in diesem Gebiet.',
    maxPrice: 'Max. Preis',
    maxPriceHint: 'Ladestationen ohne veröffentlichten Preis werden bei aktivem Filter ausgeblendet.',
  },
  pl: {
    roamingNote: 'Kwota zostanie pobrana z Twoich środków ZAspot po naładowaniu. Wyświetlana cena zawiera już dopłatę roamingową. Minimalne środki: 200 Kč (AC), 500–800 Kč (DC).',
    loginTitle: 'Logowanie',
    loginMessage: 'Zaloguj się, aby rozpocząć ładowanie.',
    cancel: 'Anuluj',
    signIn: 'Zaloguj się',
    debtTitle: 'Zaległość',
    debt: (a) => `Z poprzedniego ładowania pozostało do zapłaty ${a} Kč. Po doładowaniu środków kwota zostanie potrącona automatycznie i ładowanie znów będzie możliwe.`,
    topUp: 'Doładuj środki',
    insufficientTitle: 'Niewystarczające środki',
    insufficient: (min) => `Roaming na tej stacji wymaga co najmniej ${min} Kč.`,
    activeTitle: 'Aktywne ładowanie',
    alreadyActive: 'Masz jeszcze otwarte ładowanie w roamingu. Najpierw zakończ je przyciskiem „Zakończ ładowanie”, potem możesz uruchomić nowe.',
    error: 'Błąd',
    startTitle: 'Rozpocznij ładowanie',
    pickConnector: 'Wybierz złącze, do którego podłączony jest Twój samochód.',
    charge: 'Ładuj',
    cheapestA11y: 'Najtańsze stacje w pobliżu',
    cheapest: 'Najtańsze',
    loadingMap: 'Ładowanie mapy...',
    loadingRoaming: 'Wczytywanie stacji roamingowych...',
    fromMinute: (n) => ` od ${n}. minuty`,
    operatorFee: '(opłata operatora)',
    externalStation: 'Stacja zewnętrzna — ładowanie przez ZAspot nie jest tu dostępne.',
    cheapestTitle: (nearby) => (nearby ? 'Najtańsze w pobliżu (30 km)' : 'Najtańsze stacje'),
    noPricedStations: 'Brak stacji z opublikowaną ceną',
    tryDisable: (l) => `. Spróbuj wyłączyć „${l}".`,
    inThisArea: ' w tym obszarze.',
    maxPrice: 'Maks. cena',
    maxPriceHint: 'Stacje bez opublikowanej ceny są ukryte przy aktywnym filtrze.',
  },
  hr: {
    roamingNote: 'Iznos se oduzima od Vašeg ZAspot kredita nakon punjenja. Prikazana cijena već uključuje roaming naknadu. Minimalni kredit: 200 Kč (AC), 500–800 Kč (DC).',
    loginTitle: 'Prijava',
    loginMessage: 'Za pokretanje punjenja prijavite se.',
    cancel: 'Odustani',
    signIn: 'Prijavi se',
    debtTitle: 'Dugovanje',
    debt: (a) => `Od prethodnog punjenja preostaje za platiti ${a} Kč. Nakon nadoplate kredita iznos će se automatski naplatiti i punjenje će ponovno biti moguće.`,
    topUp: 'Nadoplati kredit',
    insufficientTitle: 'Nedovoljno kredita',
    insufficient: (min) => `Za roaming na ovoj punionici potrebno je najmanje ${min} Kč.`,
    activeTitle: 'Aktivno punjenje',
    alreadyActive: 'Još imate otvoreno roaming punjenje. Najprije ga završite gumbom „Završi punjenje“, zatim možete pokrenuti novo.',
    error: 'Pogreška',
    startTitle: 'Pokreni punjenje',
    pickConnector: 'Odaberite konektor na koji je priključen Vaš automobil.',
    charge: 'Puni',
    cheapestA11y: 'Najjeftinije punionice u blizini',
    cheapest: 'Najjeftinije',
    loadingMap: 'Učitavanje karte...',
    loadingRoaming: 'Učitavanje roaming punionica...',
    fromMinute: (n) => ` od ${n}. minute`,
    operatorFee: '(naknada operatera)',
    externalStation: 'Vanjska punionica — punjenje putem ZAspota ovdje nije dostupno.',
    cheapestTitle: (nearby) => (nearby ? 'Najjeftinije u blizini (30 km)' : 'Najjeftinije punionice'),
    noPricedStations: 'Nema punionica s objavljenom cijenom',
    tryDisable: (l) => `. Pokušajte isključiti „${l}".`,
    inThisArea: ' na ovom području.',
    maxPrice: 'Maks. cijena',
    maxPriceHint: 'Punionice bez objavljene cijene skrivene su dok je filter aktivan.',
  },
};

export default function MapScreen() {
  const { colors, isDark } = useTheme();
  const { t, language } = useLanguage();
  const tx = TEXTS[language];
  const { isFavorite } = useFavorites();
  const { symbol } = useCurrency();
  const insets = useSafeAreaInsets();

  // Diagnostic: tells when the WebView Leaflet map has loaded
  const [mapStatus, setMapStatus] = useState<'init' | 'ready' | 'loaded'>('init');
  const webViewRef = useRef<WebView>(null);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStation, setSelectedStation] = useState<ChargingStation | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [ocppStations, setOcppStations] = useState<ChargingStation[]>([]);
  // Hubject roaming stations — loaded per map viewport (see loadEmpForBounds)
  const [empStations, setEmpStations] = useState<ChargingStation[]>([]);
  const [empLoading, setEmpLoading] = useState(false);
  // Default 'all': the map opens with every station nearby (ZAspot + Hubject
  // roaming + public directory). 'zaspot' is the opt-in "Jen ZAspot" checkbox.
  // The stored preference (lib/mapPreferences) replaces this once it is read.
  const [networkFilter, setNetworkFilter] = useState<'zaspot' | 'all'>('all');
  // False until the stored preference is known — holds back the first roaming
  // fetch so a "Jen ZAspot" user doesn't download the CZ seed for nothing.
  const [prefsReady, setPrefsReady] = useState(false);
  const rememberRef = useRef(true);

  useEffect(() => {
    let alive = true;
    loadMapPrefs().then((p) => {
      if (!alive) return;
      rememberRef.current = p.remember;
      setNetworkFilter(p.network);
      setPrefsReady(true);
    });
    // Profile → Settings changes the default while this screen stays mounted.
    const unsubscribe = subscribeMapPrefs((p) => {
      rememberRef.current = p.remember;
      setNetworkFilter(p.network);
    });
    return () => { alive = false; unsubscribe(); };
  }, []);

  // The map checkbox: applies at once; stored only while "remember" is on.
  const chooseNetwork = (next: 'zaspot' | 'all') => {
    if (rememberRef.current) saveMapPrefs({ network: next });
    else setNetworkFilter(next);
  };
  const [isOffline, setIsOffline] = useState(false);
  const [cacheInfo, setCacheInfo] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    dcOnly: false,
    acOnly: false,
    availableOnly: false,
    favoritesOnly: false,
    freeParking: false,
    connectorType: null as string | null,
    minPower: 0,
    // Max price in CZK/kWh (0 = off). Stations without a published price are
    // excluded while this filter is active — "unknown" is not "cheap".
    maxPrice: 0,
  });
  // Live prices for sorting/filtering (ZAspot bulk prices + EUR/CZK rate)
  const [priceCtx, setPriceCtx] = useState<PriceContext | null>(null);
  const [showCheapest, setShowCheapest] = useState(false);
  const [empStarting, setEmpStarting] = useState(false);

  // Default: Czech Republic center
  const [region, setRegion] = useState<Region>({
    latitude: 49.8175,
    longitude: 15.4730,
    latitudeDelta: 3,
    longitudeDelta: 3,
  });

  useEffect(() => {
    loadStations();
    requestLocationPermission();
    loadPriceContext().then(setPriceCtx).catch(() => {});
  }, []);

  const loadStations = async () => {
    setLoading(true);
    try {
      // Load both ZAspot's own OCPP stations + public stations DB in parallel
      const [ocppResult, publicResult] = await Promise.all([
        fetchOcppStationsWithCache(),
        fetchStationsWithCache(),
      ]);

      setOcppStations(ocppResult.stations);
      setStations(publicResult.stations);
      const { isFromCache, cacheAge } = publicResult;
      setIsOffline(isFromCache);

      if (isFromCache && cacheAge) {
        setCacheInfo(`Offline • Cache: ${formatCacheAge(cacheAge)}`);
      } else {
        setCacheInfo(null);
      }
    } catch (error) {
      console.error('Error loading stations:', error);
    } finally {
      setLoading(false);
    }
  };

  const requestLocationPermission = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === 'granted') {
      const loc = await Location.getCurrentPositionAsync({});
      setLocation(loc);
    }
  };

  // ── Hubject roaming stations: loaded PER MAP VIEWPORT (like the web map).
  // The full Hubject set is ~53k EVSE rows = ~19k physical locations. We fetch
  // GROUPED (one row per location, group=location) with limit 2500: all of CZ
  // is ~2,253 locations, so the CZ seed below covers the whole country, and a
  // Prague/Vienna viewport fits without the silent alphabetical truncation the
  // raw per-EVSE mode suffered (4-connector sites ate 4 of 1000 slots, cut by
  // name). Grouped truncation, if any, drops lowest-power AC posts first.
  const EMP_MIN_ZOOM = 8; // below this a viewport spans whole countries — skip
  const empCacheRef = useRef<Map<string, ChargingStation>>(new Map());
  const empDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const networkFilterRef = useRef(networkFilter);
  networkFilterRef.current = networkFilter;

  const mapEmpToStation = (s: import('../../lib/v2Features').EmpStation): ChargingStation => ({
    id: 'emp-' + s.evse_id,
    name: s.name,
    address: s.address,
    city: null,
    postal_code: null,
    country: 'EU',
    latitude: s.latitude,
    longitude: s.longitude,
    type: s.max_power_kw >= 50 ? 'DC' : 'AC',
    power_kw: s.max_power_kw,
    price_per_kwh: s.price_per_kwh,
    price_currency: s.currency,
    price_czk_kwh: s.price_czk_kwh,
    price_min_czk: s.price_min_czk,
    min_fee_after_min: s.min_fee_after_min,
    available: s.status === 'available',
    status: s.status === 'available' ? 'operational' : 'offline',
    operator: s.operator,
    operator_phone: null,
    // Every plug type at the site, not only the representative's: otherwise a
    // site with CCS, CHAdeMO and Type 2 reads "CHAdeMO" on its card and drops
    // off the map as soon as the connector filter is set to CCS.
    connector_types: sitePlugTypes(s),
    // Grouped rows represent a whole site: evse_count = charge points there
    // (the representative row only carries the top EVSE's plug list).
    num_connectors: Math.max(s.evse_count, s.connectors.length),
    access_hours: '24/7',
    // Hubject liefert keine Parkinfo — null = keine Angabe
    parking_fee: null,
    description: null,
    emp_evses: s.evses,
    emp_site: s,
  });

  // Cap the pan-accumulated roaming cache: panning across Europe used to grow
  // it without bound (tens of thousands of entries → ever-slower marker
  // rebuilds, monotonic memory). Map preserves insertion order, so dropping
  // the oldest entries evicts what the user panned away from longest ago.
  const EMP_CACHE_MAX = 5000;

  const loadEmpForBounds = useCallback((b: { west: number; south: number; east: number; north: number }) => {
    setEmpLoading(true);
    fetchEmpStations({ bounds: `${b.west},${b.south},${b.east},${b.north}`, limit: 2500, groupByLocation: true })
      .then((res) => {
        if (res.ok && res.data?.success) {
          const cache = empCacheRef.current;
          res.data.stations.forEach((s) => {
            const st = mapEmpToStation(s);
            // Re-insert to refresh recency (Map keeps first-insert order otherwise)
            cache.delete(st.id);
            cache.set(st.id, st);
          });
          if (cache.size > EMP_CACHE_MAX) {
            const excess = cache.size - EMP_CACHE_MAX;
            let dropped = 0;
            for (const key of cache.keys()) {
              if (dropped >= excess) break;
              cache.delete(key);
              dropped++;
            }
          }
          setEmpStations(Array.from(cache.values()));
        }
      })
      .finally(() => setEmpLoading(false));
  }, []);

  const onMapBounds = useCallback((msg: { west: number; south: number; east: number; north: number; zoom: number }) => {
    if (networkFilterRef.current !== 'all') return;
    if (msg.zoom < EMP_MIN_ZOOM) return;
    if (empDebounceRef.current) clearTimeout(empDebounceRef.current);
    empDebounceRef.current = setTimeout(() => loadEmpForBounds(msg), 500);
  }, [loadEmpForBounds]);

  // Clear the pending debounce on unmount — a late timer would setState on an
  // unmounted component.
  useEffect(() => {
    return () => {
      if (empDebounceRef.current) clearTimeout(empDebounceRef.current);
    };
  }, []);

  // 'all' is the default, so this runs on mount (before Leaflet exists) and
  // again once the map reports 'loaded' — only then can requestBounds() answer
  // with the real viewport. Also seeds a wide CZ box while zoomed out.
  useEffect(() => {
    if (!prefsReady || networkFilter !== 'all') return;
    if (mapStatus === 'loaded') {
      webViewRef.current?.injectJavaScript('window.requestBounds && window.requestBounds(); true;');
    }
    if (empCacheRef.current.size === 0) {
      // CZ-wide seed (grouped, limit 2500, strongest chargers first) so the
      // country is populated even before the first zoom-in.
      loadEmpForBounds({ west: 12.0, south: 48.5, east: 18.9, north: 51.1 });
    }
  }, [prefsReady, networkFilter, mapStatus, loadEmpForBounds]);

  const hasActiveFilters = filters.dcOnly || filters.acOnly || filters.availableOnly
    || filters.favoritesOnly || filters.freeParking || filters.connectorType !== null
    || filters.minPower > 0 || filters.maxPrice > 0;

  const resetFilters = () => setFilters({
    dcOnly: false,
    acOnly: false,
    availableOnly: false,
    favoritesOnly: false,
    freeParking: false,
    connectorType: null,
    minPower: 0,
    maxPrice: 0,
  });

  // Combine stations based on network filter
  // 'all'    = ZAspot + Hubject roaming + public DB, dedup by id (default)
  // 'zaspot' = only ZAspot-owned OCPP stations ("Jen ZAspot" ticked)
  const allStations = React.useMemo(() => {
    if (networkFilter === 'zaspot') return ocppStations;
    const seen = new Set(ocppStations.map((s) => s.id));
    // EMP roaming stations first (these are what user actually charges with through ZAspot wallet)
    const empOnly = empStations.filter((s) => !seen.has(s.id));
    empOnly.forEach((s) => seen.add(s.id));
    const publicOnly = stations.filter((s) => !seen.has(s.id));
    return [...ocppStations, ...empOnly, ...publicOnly];
  }, [networkFilter, ocppStations, empStations, stations]);

  // Collect all unique connector types from stations for the filter UI
  const availableConnectorTypes = React.useMemo(() => {
    const types = new Set<string>();
    allStations.forEach(s => s.connector_types?.forEach(c => types.add(c)));
    return Array.from(types).sort();
  }, [allStations]);

  // Debounced search: every keystroke used to produce a fresh filteredStations
  // array → the marker effect re-serialized up to 2,500 markers into the
  // WebView per keypress. 200ms of quiet keeps typing smooth.
  const [debouncedQuery, setDebouncedQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Memoized: the marker-push effect depends on this array's identity — an
  // inline .filter() re-created it every render and rebuilt all markers.
  const filteredStations = useMemo(() => allStations.filter(station => {
    if (filters.dcOnly && station.type !== 'DC') return false;
    if (filters.acOnly && station.type !== 'AC') return false;
    if (filters.availableOnly && !station.available) return false;
    if (filters.favoritesOnly && !isFavorite(station.id)) return false;
    if (filters.freeParking && station.parking_fee !== false) return false;
    if (filters.connectorType && !station.connector_types?.includes(filters.connectorType)) return false;
    if (station.power_kw < filters.minPower) return false;
    if (filters.maxPrice > 0) {
      const p = priceCtx ? getStationPriceCzk(station, priceCtx) : null;
      if (p == null || p > filters.maxPrice) return false;
    }
    if (debouncedQuery) {
      const query = normalizeText(debouncedQuery);
      return (
        (station.name ? normalizeText(station.name).includes(query) : false) ||
        (station.city ? normalizeText(station.city).includes(query) : false) ||
        (station.address ? normalizeText(station.address).includes(query) : false)
      );
    }
    return true;
  }), [allStations, filters, debouncedQuery, priceCtx, isFavorite]);

  // Suchvorschläge unter der Suchleiste: Tippen → Top-5-Stationen, Tap zentriert
  // die Karte und öffnet das Detail (wie die Stationssuche auf der Web-Karte)
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchSuggestions = useMemo(() => {
    if (!showSuggestions || searchQuery.trim().length < 2) return [];
    const q = normalizeText(searchQuery.trim());
    return allStations
      .filter(s =>
        (s.name ? normalizeText(s.name).includes(q) : false) ||
        (s.address ? normalizeText(s.address).includes(q) : false)
      )
      .slice(0, 5);
  }, [allStations, searchQuery, showSuggestions]);

  // "Nejlevnější v okolí" — filtered stations within 30 km of the user
  // (whole filtered set as fallback without GPS), price-ascending, top 20.
  const cheapestNearby = useMemo(() => {
    if (!priceCtx) return [];
    let pool = filteredStations;
    if (location) {
      pool = pool.filter(
        (s) =>
          calculateDistance(
            location.coords.latitude, location.coords.longitude,
            Number(s.latitude), Number(s.longitude)
          ) <= 30
      );
    }
    return sortByPrice(pool, priceCtx)
      .filter((e) => e.priceCzk != null)
      .slice(0, 20)
      .map((e) => ({
        ...e,
        distanceKm: location
          ? calculateDistance(
              location.coords.latitude, location.coords.longitude,
              Number(e.station.latitude), Number(e.station.longitude)
            )
          : null,
      }));
  }, [filteredStations, priceCtx, location]);

  const focusStation = (station: ChargingStation) => {
    setShowCheapest(false);
    setSelectedStation(station);
    webViewRef.current?.injectJavaScript(
      `map.setView([${Number(station.latitude)}, ${Number(station.longitude)}], 14); true;`
    );
  };

  // Station classification for the detail card's primary action.
  const isEmpStation = (s: ChargingStation) => typeof s.id === 'string' && s.id.startsWith('emp-');
  const isChargeableHere = (s: ChargingStation) => s.is_ocpp === true || isEmpStation(s);

  // Start a roaming charge straight from the map card (foreign Hubject station).
  // Mirrors the emp-stations screen flow; on success we hand off to that screen
  // which has the live session banner + stop button.
  const handleRoamingStart = (station: ChargingStation) => {
    const evses = station.emp_evses ?? [];
    const repId = String(station.id).replace(/^emp-/, '');
    const note = tx.roamingNote;
    const startOn = async (evseId: string, connectorSelected: boolean) => {
            setEmpStarting(true);
            const res = await empRemoteStart(evseId, { connectorSelected });
            setEmpStarting(false);
            if (res.ok && res.data?.success) {
              setSelectedStation(null);
              router.push('/emp-stations');
            } else if (res.status === 401) {
              // Guests see roaming stations too (the list is public) — starting
              // a charge is what needs an account.
              Alert.alert(tx.loginTitle, tx.loginMessage, [
                { text: tx.cancel, style: 'cancel' },
                { text: tx.signIn, onPress: () => router.push('/(auth)/login') },
              ]);
            } else if (res.status === 402 && res.data?.reason === 'outstanding_debt') {
              Alert.alert(
                tx.debtTitle,
                tx.debt(language === 'en'
                  ? (res.data.debt_czk ?? 0).toFixed(2)
                  : (res.data.debt_czk ?? 0).toFixed(2).replace('.', ',')),
                [
                  { text: tx.cancel, style: 'cancel' },
                  { text: tx.topUp, onPress: () => router.push('/top-up') },
                ]
              );
            } else if (res.status === 402) {
              const min = res.data?.min_balance_czk ?? 200;
              Alert.alert(tx.insufficientTitle, tx.insufficient(min));
            } else if (res.status === 409) {
              Alert.alert(tx.activeTitle, tx.alreadyActive);
              router.push('/emp-stations');
            } else {
              // status 0 = our request got no answer; the start may still have
              // gone through, the eRoaming screen shows whether it did.
              Alert.alert(tx.error, remoteStartErrorMessage(res.data, language, res.status));
            }
    };
    // Multi-connector site: the user must say which cable their car is on — the
    // plugged-in connector typically reports "occupied", so auto-picking a free
    // one would start the wrong cable. A native alert can only ask as long as
    // every charge point gets a button: Android shows three buttons in total and
    // drops the rest without a word, so next to "Cancel" there is room for two
    // (a third charge point was simply not on offer there); iOS takes three.
    const maxAlertChoices = Platform.OS === 'android' ? 2 : 3;
    if (evses.length > 1 && evses.length <= maxAlertChoices) {
      Alert.alert(
        tx.startTitle,
        `${station.name}\n\n${tx.pickConnector}\n\n${note}`,
        [
          { text: tx.cancel, style: 'cancel' },
          ...evses.map((e) => ({
            text: `#${e.evse_id.split('*').pop()} · ${describeEvse(e, language)}`,
            onPress: () => startOn(e.evse_id, true),
          })),
        ]
      );
      return;
    }
    if (evses.length > maxAlertChoices) {
      // The eRoaming screen's start sheet offers any number of charge points.
      // It gets the site along, so it opens for this one; the card stays
      // selected here for the case that the user backs out of the sheet.
      if (station.emp_site) handOverEmpSite(station.emp_site);
      router.push('/emp-stations');
      return;
    }
    const picked = pickEvseForStart({ evse_id: repId, evses });
    const evseId = picked?.evse_id ?? repId;
    Alert.alert(tx.startTitle, `${station.name}\n\n${note}`, [
      { text: tx.cancel, style: 'cancel' },
      { text: tx.charge, onPress: () => startOn(evseId, false) },
    ]);
  };

  const centerOnLocation = () => {
    if (location && webViewRef.current) {
      const js = `map.setView([${location.coords.latitude}, ${location.coords.longitude}], 14); true;`;
      webViewRef.current.injectJavaScript(js);
    }
  };

  const openNavigation = (station: ChargingStation) => {
    openNavigationTo(station.latitude, station.longitude, station.name);
  };

  // Push user location into WebView whenever it's available
  useEffect(() => {
    if (mapStatus !== 'loaded' || !webViewRef.current || !location) return;
    const js = `window.updateUserLocation && window.updateUserLocation(${location.coords.latitude}, ${location.coords.longitude}); true;`;
    webViewRef.current.injectJavaScript(js);
  }, [location, mapStatus]);

  // Push markers into the WebView whenever filtered stations change.
  // Runs after map.ready (post-message from Leaflet init) so updateMarkers exists.
  useEffect(() => {
    if (mapStatus !== 'loaded' || !webViewRef.current) return;
    // Deckungsgleiche Stationen (z.B. Panorama Hotel 1+2) minimal auffächern,
    // sonst verdeckt der obere Pin den unteren dauerhaft
    const coordSeen: Record<string, number> = {};
    const stationsJson = JSON.stringify(
      filteredStations.map((s) => {
        let lat = Number(s.latitude);
        let lng = Number(s.longitude);
        const key = `${lat.toFixed(6)},${lng.toFixed(6)}`;
        const n = coordSeen[key] ?? 0;
        coordSeen[key] = n + 1;
        if (n > 0) {
          const angle = (n * 2 * Math.PI) / 8;
          const r = 0.00012 * Math.ceil(n / 8);
          lat += r * Math.sin(angle);
          lng += r * Math.cos(angle);
        }
        return {
          id: s.id,
          lat,
          lng,
          name: s.name,
          isOcpp: s.is_ocpp === true,
          isEmp: typeof s.id === 'string' && s.id.startsWith('emp-'),
          available: s.available === true,
        };
      })
    );
    const js = `window.updateMarkers && window.updateMarkers(${stationsJson}); true;`;
    webViewRef.current.injectJavaScript(js);
  }, [filteredStations, mapStatus]);

  // CRITICAL: this HTML is computed ONCE per mount. We do NOT include region/isDark
  // in deps — otherwise every pan/zoom invalidates the source and reloads the WebView.
  const initialCenter = useRef({ lat: 49.8175, lng: 15.4730 });
  const leafletHtml = useMemo(
    () => `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css" />
<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css" />
<style>
  html,body,#map{margin:0;padding:0;height:100%;width:100%;background:#f3f4f6;}
  .pin{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 4px rgba(0,0,0,.3);}
  .pin svg{width:15px;height:15px;}
  .user-dot{width:18px;height:18px;background:#3B82F6;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 4px rgba(59,130,246,.25);animation:pulse 2s infinite;}
  @keyframes pulse {
    0% { box-shadow: 0 0 0 4px rgba(59,130,246,.4); }
    70% { box-shadow: 0 0 0 14px rgba(59,130,246,0); }
    100% { box-shadow: 0 0 0 4px rgba(59,130,246,0); }
  }
  .marker-cluster-small div { background-color: rgba(22,163,74,.85) !important; color: #fff !important; }
  .marker-cluster-medium div { background-color: rgba(22,163,74,.95) !important; color: #fff !important; }
  .marker-cluster-large div { background-color: rgba(20,83,45,1) !important; color: #fff !important; }
  .marker-cluster { background-color: rgba(22,163,74,.3) !important; }
</style></head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js"></script>
<script>
  const map = L.map('map', { zoomControl: false }).setView([${initialCenter.current.lat}, ${initialCenter.current.lng}], 7);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap',
  }).addTo(map);
  L.control.zoom({ position: 'bottomright' }).addTo(map);

  // Marker clustering (auto-groups markers within zoom-dependent radius)
  const markerCluster = L.markerClusterGroup({
    showCoverageOnHover: false,
    spiderfyOnMaxZoom: true,
    disableClusteringAtZoom: 14,
    maxClusterRadius: 50,
  });
  map.addLayer(markerCluster);

  // User location pin (pulsing blue dot)
  let userMarker = null;
  window.updateUserLocation = function(lat, lng) {
    if (userMarker) { map.removeLayer(userMarker); }
    userMarker = L.marker([lat, lng], {
      icon: L.divIcon({ className: '', html: '<div class="user-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
      zIndexOffset: 1000,
      interactive: false,
    }).addTo(map);
  };

  window.updateMarkers = function(stations) {
    markerCluster.clearLayers();
    const markers = stations.map(function(s) {
      // EMP roaming pins reflect availability too — a permanently-cyan pin made
      // occupied roaming stations look free.
      const color = s.isOcpp ? '#16A34A' : (s.isEmp ? (s.available ? '#06B6D4' : '#9CA3AF') : (s.available ? '#3B82F6' : '#9CA3AF'));
      const icon = L.divIcon({
        className: '',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: '<div class="pin" style="background:' + color + ';"><svg viewBox="0 0 24 24" fill="#fff" xmlns="http://www.w3.org/2000/svg"><path d="M13 2L3 14h7v8l10-12h-7V2z"/></svg></div>'
      });
      const m = L.marker([s.lat, s.lng], { icon: icon });
      m.on('click', function() {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'marker', id: s.id }));
      });
      return m;
    });
    markerCluster.addLayers(markers);
  };

  // Report the visible viewport after every pan/zoom (and on demand) so RN can
  // lazy-load Hubject roaming stations for exactly this area — the full set is
  // ~53k rows, far too many to ship at once.
  function postBounds() {
    const b = map.getBounds();
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'bounds',
      west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth(),
      zoom: map.getZoom(),
    }));
  }
  map.on('moveend', postBounds);
  window.requestBounds = postBounds;

  window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
</script>
</body></html>`,
    [] // empty deps: HTML is built ONCE
  );

  const onWebViewMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'ready') setMapStatus('loaded');
      else if (msg.type === 'bounds') onMapBounds(msg);
      else if (msg.type === 'marker' && msg.id) {
        const found = filteredStations.find((s) => s.id === msg.id);
        if (found) setSelectedStation(found);
      }
    } catch {
      // ignore
    }
  };

  return (
    <View style={styles.container}>
      {/* Leaflet map inside WebView — works reliably with New Architecture
          and needs no Google Maps SDK. Tiles come from OpenStreetMap (free).
          NOTE: onLoadStart deliberately doesn't reset mapStatus — only the initial
          'ready' postMessage from Leaflet flips it to 'loaded'. */}
      <WebView
        ref={webViewRef}
        style={styles.map}
        source={{ html: leafletHtml }}
        originWhitelist={['*']}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        cacheEnabled={true}
        onMessage={onWebViewMessage}
        scrollEnabled={false}
        bounces={false}
        allowsBackForwardNavigationGestures={false}
        androidLayerType="hardware"
      />

      {/* Loading Indicator */}
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={Colors.brand.accentGreen} />
          <Text style={[styles.loadingText, { color: colors.text }]}>
            {t.common.loading}
          </Text>
        </View>
      )}

      {/* ── Floating header: row 1 = search + filter, row 2 = network toggle (incl. count) + cheapest chip.
          Everything lives inside ONE SafeAreaView so the notch/status-bar inset is
          applied a single time and the rows stack deterministically. The old layout
          positioned the toggle (top:110) and count badge (top:115) with absolute
          screen-top coordinates that ignored the safe-area inset, so on tall-status-bar
          devices they collided with the search bar. `box-none` lets map gestures pass
          through the empty gaps between controls. */}
      <SafeAreaView edges={['top']} style={styles.headerArea} pointerEvents="box-none">
        <View style={styles.searchRow} pointerEvents="box-none">
          <View style={[styles.searchBar, { backgroundColor: colors.surface }]}>
            <Ionicons name="search" size={20} color={colors.textSecondary} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder={t.map.searchPlaceholder}
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={(text) => { setSearchQuery(text); setShowSuggestions(true); }}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => { setSearchQuery(''); setShowSuggestions(false); }}>
                <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={[styles.filterButton, { backgroundColor: colors.surface }]}
            onPress={() => setShowFilters(true)}
          >
            <Ionicons name="options" size={22} color={hasActiveFilters ? Colors.brand.accentGreen : colors.text} />
            {hasActiveFilters && <View style={styles.filterActiveDot} />}
          </TouchableOpacity>
        </View>

        {/* Suchvorschläge: Tap zentriert Karte + öffnet Stations-Detail */}
        {searchSuggestions.length > 0 && (
          <View style={[styles.suggestionsBox, { backgroundColor: colors.surface }]}>
            {searchSuggestions.map((s) => (
              <TouchableOpacity
                key={String(s.id)}
                style={styles.suggestionRow}
                onPress={() => {
                  setShowSuggestions(false);
                  setSearchQuery(s.name);
                  focusStation(s);
                }}
              >
                <Ionicons name="flash" size={16} color={Colors.brand.accentGreen} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.suggestionName, { color: colors.text }]} numberOfLines={1}>
                    {s.name}
                  </Text>
                  {!!s.address && (
                    <Text style={[styles.suggestionAddress, { color: colors.textSecondary }]} numberOfLines={1}>
                      {s.address}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={styles.controlsRow} pointerEvents="box-none">
          {/* "Jen ZAspot" checkbox (matches web charging-map). Unticked = every
              station nearby incl. Hubject roaming — the default. The count is
              how many ZAspot stations ticking it leaves on the map; it lives
              inside the chip because a separate count badge pushed the
              "Nejlevnější" chip off-screen on ~360dp-wide phones. */}
          <TouchableOpacity
            style={[
              styles.networkToggle,
              styles.onlyZaspotChip,
              { backgroundColor: networkFilter === 'zaspot' ? Colors.brand.accentGreen : colors.surface },
            ]}
            onPress={() => chooseNetwork(networkFilter === 'zaspot' ? 'all' : 'zaspot')}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: networkFilter === 'zaspot' }}
            accessibilityLabel={t.map.onlyZaspot}
          >
            <Ionicons
              name={networkFilter === 'zaspot' ? 'checkbox' : 'square-outline'}
              size={18}
              color={networkFilter === 'zaspot' ? '#fff' : colors.textSecondary}
            />
            <Text
              style={[
                styles.networkToggleText,
                { color: networkFilter === 'zaspot' ? '#fff' : colors.text },
              ]}
              numberOfLines={1}
            >
              {t.map.onlyZaspot} ({networkFilter === 'zaspot' ? filteredStations.length : ocppStations.length})
            </Text>
          </TouchableOpacity>

          {/* Cheapest-nearby list */}
          <TouchableOpacity
            style={[styles.cheapestBtn, { backgroundColor: colors.surface }]}
            onPress={() => setShowCheapest(true)}
            accessibilityRole="button"
            accessibilityLabel={tx.cheapestA11y}
          >
            <Ionicons name="cash-outline" size={16} color={Colors.brand.accentGreen} />
            <Text style={[styles.countText, { color: colors.text }]} numberOfLines={1}>{tx.cheapest}</Text>
          </TouchableOpacity>
        </View>

        {/* Offline Indicator */}
        {isOffline && cacheInfo && (
          <View style={styles.offlineRow} pointerEvents="none">
            <View style={[styles.offlineBadge, { backgroundColor: '#F59E0B' }]}>
              <Ionicons name="cloud-offline" size={14} color="#FFFFFF" />
              <Text style={styles.offlineText}>{cacheInfo}</Text>
            </View>
          </View>
        )}
      </SafeAreaView>

      {/* Loading indicator: map init OR EMP roaming stations being fetched */}
      {(mapStatus !== 'loaded' || empLoading) && (
        <View
          style={{
            position: 'absolute',
            top: insets.top + 120,
            alignSelf: 'center',
            backgroundColor: colors.surface,
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 20,
            elevation: 4,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <ActivityIndicator size="small" color={Colors.brand.accentGreen} />
          <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>
            {mapStatus !== 'loaded' ? tx.loadingMap : tx.loadingRoaming}
          </Text>
        </View>
      )}

      {/* Location + QR scan FABs — hidden while a station card is open so they
          don't sit hidden under the bottom sheet. */}
      {!selectedStation && (
        <>
          {/* Location Button */}
          <TouchableOpacity
            style={[styles.locationButton, { backgroundColor: colors.surface }]}
            onPress={centerOnLocation}
          >
            <Ionicons name="locate" size={24} color={Colors.brand.accentGreen} />
          </TouchableOpacity>

          {/* QR Scan Button — opens the station QR scanner full-screen */}
          <TouchableOpacity
            style={[styles.scanButton, { backgroundColor: Colors.brand.accentGreen }]}
            onPress={() => router.push('/scan')}
            accessibilityLabel="Skenovat QR kód stanice"
          >
            <Ionicons name="qr-code-outline" size={26} color="#fff" />
          </TouchableOpacity>
        </>
      )}

      {/* Station Detail Card */}
      {selectedStation && (
        <View style={[styles.stationCard, { backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
          {/* Handle bar */}
          <View style={styles.handleBar}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
          </View>

          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.stationName, { color: colors.text }]} numberOfLines={2}>
                  {selectedStation.name}
                </Text>
                <Text style={[styles.stationAddress, { color: colors.textSecondary }]} numberOfLines={1}>
                  {selectedStation.address}
                  {selectedStation.city && `, ${selectedStation.city}`}
                </Text>
              </View>
              <FavoriteButton stationId={selectedStation.id} size={26} style={{ marginRight: 8 }} />
              <TouchableOpacity
                style={[styles.closeBtn, { backgroundColor: colors.surfaceSecondary }]}
                onPress={() => setSelectedStation(null)}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.badgeRow}>
              <View style={[
                styles.typeBadge,
                { backgroundColor: selectedStation.type === 'DC' ? '#3B82F620' : '#16A34A20' }
              ]}>
                <Ionicons
                  name={selectedStation.type === 'DC' ? 'flash' : 'battery-charging'}
                  size={14}
                  color={selectedStation.type === 'DC' ? '#3B82F6' : Colors.brand.accentGreen}
                />
                <Text style={[
                  styles.typeBadgeText,
                  { color: selectedStation.type === 'DC' ? '#3B82F6' : Colors.brand.accentGreen }
                ]}>
                  {selectedStation.type} • {selectedStation.power_kw} kW
                </Text>
              </View>

              <View style={[
                styles.statusBadge,
                { backgroundColor: selectedStation.available ? '#16A34A20' : '#F5990B20' }
              ]}>
                <View style={[
                  styles.statusDot,
                  { backgroundColor: selectedStation.available ? Colors.marker.available : Colors.marker.occupied }
                ]} />
                <Text style={[
                  styles.statusText,
                  { color: selectedStation.available ? Colors.marker.available : Colors.marker.occupied }
                ]}>
                  {selectedStation.available ? t.map.available_status : t.map.occupied}
                </Text>
              </View>
            </View>
          </View>

          {/* Stats */}
          <View style={styles.cardStats}>
            <View style={[styles.statBox, { backgroundColor: isDark ? colors.surfaceSecondary : '#F9FAFB' }]}>
              <Ionicons name="flash" size={20} color={Colors.brand.accentGreen} />
              <Text style={[styles.statBoxValue, { color: colors.text }]}>
                {selectedStation.power_kw}
              </Text>
              <Text style={[styles.statBoxLabel, { color: colors.textMuted }]}>kW</Text>
            </View>

            <View style={[styles.statBox, { backgroundColor: isDark ? colors.surfaceSecondary : '#F9FAFB' }]}>
              <Ionicons name="pricetag" size={20} color="#F59E0B" />
              <LiveStationPrice
                chargePointId={selectedStation.external_id}
                isDc={selectedStation.type === 'DC'}
                // Normalized CZK price: Hubject stations store EUR — passing it
                // raw displayed e.g. "0.49" under a "Kč/kWh" label.
                fallbackPriceCzkKwh={
                  priceCtx
                    ? getStationPriceCzk(selectedStation, priceCtx)
                    : selectedStation.price_per_kwh
                }
                textColor={colors.text}
                labelColor={colors.textMuted}
              />
              <Text style={[styles.statBoxLabel, { color: colors.textMuted }]}>{`${symbol}/kWh`}</Text>
            </View>

            <View style={[styles.statBox, { backgroundColor: isDark ? colors.surfaceSecondary : '#F9FAFB' }]}>
              <Ionicons name="git-branch" size={20} color="#8B5CF6" />
              <Text style={[styles.statBoxValue, { color: colors.text }]}>
                {selectedStation.num_connectors}
              </Text>
              <Text style={[styles.statBoxLabel, { color: colors.textMuted }]}>{t.map.connectors}</Text>
            </View>
          </View>

          {/* Roaming: the kWh price above already includes our markup; some
              operators add a per-minute fee on top — say so before the start. */}
          {isEmpStation(selectedStation) && (selectedStation.price_min_czk ?? 0) > 0 && (
            <Text style={[styles.externalNote, { color: colors.textMuted }]}>
              + {selectedStation.price_min_czk!.toFixed(2)} Kč/min
              {(selectedStation.min_fee_after_min ?? 0) > 0 ? tx.fromMinute(selectedStation.min_fee_after_min!) : ''} {tx.operatorFee}
            </Text>
          )}

          {/* Connectors */}
          {selectedStation.connector_types && selectedStation.connector_types.length > 0 && (
            <View style={styles.connectorsRow}>
              {selectedStation.connector_types.map((connector, idx) => (
                <View key={idx} style={[styles.connectorTag, { backgroundColor: isDark ? colors.surfaceSecondary : '#F3F4F6' }]}>
                  <Text style={[styles.connectorText, { color: colors.text }]}>{connector}</Text>
                </View>
              ))}
            </View>
          )}

          {/* External station note — we can't charge here through ZAspot */}
          {!isChargeableHere(selectedStation) && (
            <Text style={[styles.externalNote, { color: colors.textMuted }]}>
              {tx.externalStation}
            </Text>
          )}

          {/* Actions — primary action depends on station type:
              ZAspot OCPP → full detail (start/stop), Hubject → roaming charge,
              foreign public station → navigate only (not chargeable via us). */}
          <View style={styles.cardActions}>
            <TouchableOpacity
              style={[
                styles.actionBtnSecondary,
                { borderColor: Colors.brand.accentGreen },
                !isChargeableHere(selectedStation) && { flex: 1 },
              ]}
              onPress={() => openNavigation(selectedStation)}
            >
              <Ionicons name="navigate" size={20} color={Colors.brand.accentGreen} />
              <Text style={[styles.actionBtnSecondaryText, { color: Colors.brand.accentGreen }]}>
                {t.map.navigate}
              </Text>
            </TouchableOpacity>

            {selectedStation.is_ocpp && (
              <TouchableOpacity
                style={styles.actionBtnPrimary}
                onPress={() => {
                  setSelectedStation(null);
                  router.push(`/station/${selectedStation.id}`);
                }}
              >
                <Ionicons name="flash" size={20} color="#FFFFFF" />
                <Text style={styles.actionBtnPrimaryText}>{t.map.stationDetails}</Text>
              </TouchableOpacity>
            )}

            {isEmpStation(selectedStation) && (
              <TouchableOpacity
                style={styles.actionBtnPrimary}
                onPress={() => handleRoamingStart(selectedStation)}
                disabled={empStarting}
              >
                {empStarting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="flash" size={20} color="#FFFFFF" />
                    <Text style={styles.actionBtnPrimaryText}>{tx.charge}</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Cheapest-nearby bottom sheet */}
      <Modal
        visible={showCheapest}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCheapest(false)}
      >
        <View style={styles.cheapestBackdrop}>
          <View style={[styles.cheapestSheet, { backgroundColor: colors.surface }]}>
            <View style={styles.cheapestHandle} />
            <View style={styles.cheapestHeader}>
              <Ionicons name="cash-outline" size={20} color={Colors.brand.accentGreen} />
              <Text style={[styles.cheapestTitle, { color: colors.text }]}>
                {tx.cheapestTitle(!!location)}
              </Text>
              <TouchableOpacity onPress={() => setShowCheapest(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {!priceCtx ? (
              <ActivityIndicator color={Colors.brand.accentGreen} style={{ padding: 24 }} />
            ) : cheapestNearby.length === 0 ? (
              <Text style={[styles.cheapestEmpty, { color: colors.textMuted }]}>
                {tx.noPricedStations}
                {networkFilter === 'zaspot' ? tx.tryDisable(t.map.onlyZaspot) : tx.inThisArea}
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 420 }}>
                {cheapestNearby.map(({ station, priceCzk, distanceKm }, idx) => (
                  <TouchableOpacity
                    key={station.id}
                    style={[styles.cheapestRow, { borderBottomColor: colors.borderLight }]}
                    onPress={() => focusStation(station)}
                  >
                    <View style={[styles.cheapestRank, idx === 0 && { backgroundColor: Colors.brand.accentGreen }]}>
                      <Text style={[styles.cheapestRankText, idx === 0 && { color: '#fff' }]}>{idx + 1}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cheapestName, { color: colors.text }]} numberOfLines={1}>
                        {station.name}
                      </Text>
                      <Text style={[styles.cheapestMeta, { color: colors.textMuted }]} numberOfLines={1}>
                        {station.is_ocpp ? 'ZAspot' : (String(station.id).startsWith('emp-') ? 'Roaming' : station.operator || '—')}
                        {' · '}{station.power_kw} kW
                        {distanceKm != null ? ` · ${distanceKm.toFixed(1)} km` : ''}
                      </Text>
                    </View>
                    <Text style={styles.cheapestPrice}>
                      {priceCzk!.toFixed(2)} Kč
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Filter Modal */}
      <Modal
        visible={showFilters}
        animationType="slide"
        transparent
        onRequestClose={() => setShowFilters(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.filterModal, { backgroundColor: colors.surface }]}>
            <View style={styles.filterHeader}>
              <Text style={[styles.filterTitle, { color: colors.text }]}>{t.map.filters}</Text>
              <TouchableOpacity onPress={() => setShowFilters(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.filterContent}>
              {/* Favorites Only */}
              <TouchableOpacity
                style={styles.filterOption}
                onPress={() => setFilters({ ...filters, favoritesOnly: !filters.favoritesOnly })}
              >
                <View style={styles.filterOptionLeft}>
                  <Ionicons name="heart" size={22} color="#EF4444" />
                  <Text style={[styles.filterLabel, { color: colors.text }]}>{t.map.favoritesOnly}</Text>
                </View>
                <Ionicons
                  name={filters.favoritesOnly ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={filters.favoritesOnly ? Colors.brand.accentGreen : colors.textSecondary}
                />
              </TouchableOpacity>

              {/* Available Only */}
              <TouchableOpacity
                style={styles.filterOption}
                onPress={() => setFilters({ ...filters, availableOnly: !filters.availableOnly })}
              >
                <View style={styles.filterOptionLeft}>
                  <Ionicons name="checkmark-circle" size={22} color={Colors.brand.accentGreen} />
                  <Text style={[styles.filterLabel, { color: colors.text }]}>{t.map.available}</Text>
                </View>
                <Ionicons
                  name={filters.availableOnly ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={filters.availableOnly ? Colors.brand.accentGreen : colors.textSecondary}
                />
              </TouchableOpacity>

              {/* DC Only */}
              <TouchableOpacity
                style={styles.filterOption}
                onPress={() => setFilters({ ...filters, dcOnly: !filters.dcOnly, acOnly: false })}
              >
                <View style={styles.filterOptionLeft}>
                  <Ionicons name="flash" size={22} color="#3B82F6" />
                  <Text style={[styles.filterLabel, { color: colors.text }]}>{t.map.dcOnly}</Text>
                </View>
                <Ionicons
                  name={filters.dcOnly ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={filters.dcOnly ? Colors.brand.accentGreen : colors.textSecondary}
                />
              </TouchableOpacity>

              {/* AC Only */}
              <TouchableOpacity
                style={styles.filterOption}
                onPress={() => setFilters({ ...filters, acOnly: !filters.acOnly, dcOnly: false })}
              >
                <View style={styles.filterOptionLeft}>
                  <Ionicons name="battery-charging" size={22} color={Colors.brand.accentGreen} />
                  <Text style={[styles.filterLabel, { color: colors.text }]}>{t.map.acOnly}</Text>
                </View>
                <Ionicons
                  name={filters.acOnly ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={filters.acOnly ? Colors.brand.accentGreen : colors.textSecondary}
                />
              </TouchableOpacity>

              {/* Free Parking */}
              <TouchableOpacity
                style={styles.filterOption}
                onPress={() => setFilters({ ...filters, freeParking: !filters.freeParking })}
              >
                <View style={styles.filterOptionLeft}>
                  <Ionicons name="car" size={22} color="#8B5CF6" />
                  <Text style={[styles.filterLabel, { color: colors.text }]}>{t.map.freeParking}</Text>
                </View>
                <Ionicons
                  name={filters.freeParking ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={filters.freeParking ? Colors.brand.accentGreen : colors.textSecondary}
                />
              </TouchableOpacity>

              {/* Connector Type */}
              {availableConnectorTypes.length > 0 && (
                <View style={styles.filterSection}>
                  <Text style={[styles.filterSectionTitle, { color: colors.text }]}>
                    {t.map.connectorType}
                  </Text>
                  <View style={styles.connectorButtons}>
                    <TouchableOpacity
                      style={[
                        styles.connectorButton,
                        { borderColor: colors.border },
                        filters.connectorType === null && {
                          backgroundColor: Colors.brand.accentGreen,
                          borderColor: Colors.brand.accentGreen
                        }
                      ]}
                      onPress={() => setFilters({ ...filters, connectorType: null })}
                    >
                      <Text style={[
                        styles.connectorButtonText,
                        { color: filters.connectorType === null ? '#FFFFFF' : colors.text }
                      ]}>
                        {t.map.allTypes}
                      </Text>
                    </TouchableOpacity>
                    {availableConnectorTypes.map(type => (
                      <TouchableOpacity
                        key={type}
                        style={[
                          styles.connectorButton,
                          { borderColor: colors.border },
                          filters.connectorType === type && {
                            backgroundColor: Colors.brand.accentGreen,
                            borderColor: Colors.brand.accentGreen
                          }
                        ]}
                        onPress={() => setFilters({ ...filters, connectorType: type })}
                      >
                        <Text style={[
                          styles.connectorButtonText,
                          { color: filters.connectorType === type ? '#FFFFFF' : colors.text }
                        ]}>
                          {type}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {/* Min Power */}
              <View style={styles.filterSection}>
                <Text style={[styles.filterSectionTitle, { color: colors.text }]}>
                  {t.map.minPower}: {filters.minPower} kW
                </Text>
                <View style={styles.powerButtons}>
                  {[0, 22, 50, 100, 150].map(power => (
                    <TouchableOpacity
                      key={power}
                      style={[
                        styles.powerButton,
                        { borderColor: colors.border },
                        filters.minPower === power && {
                          backgroundColor: Colors.brand.accentGreen,
                          borderColor: Colors.brand.accentGreen
                        }
                      ]}
                      onPress={() => setFilters({ ...filters, minPower: power })}
                    >
                      <Text style={[
                        styles.powerButtonText,
                        { color: filters.minPower === power ? '#FFFFFF' : colors.text }
                      ]}>
                        {power === 0 ? t.map.allTypes : `${power}+`}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Max Price (CZK/kWh) — stations without a published price are
                  hidden while this is active */}
              <View style={styles.filterSection}>
                <Text style={[styles.filterSectionTitle, { color: colors.text }]}>
                  {tx.maxPrice}: {filters.maxPrice > 0 ? `${filters.maxPrice} Kč/kWh` : '—'}
                </Text>
                <View style={styles.powerButtons}>
                  {[0, 6, 8, 10, 12, 15].map(price => (
                    <TouchableOpacity
                      key={price}
                      style={[
                        styles.powerButton,
                        { borderColor: colors.border },
                        filters.maxPrice === price && {
                          backgroundColor: Colors.brand.accentGreen,
                          borderColor: Colors.brand.accentGreen
                        }
                      ]}
                      onPress={() => setFilters({ ...filters, maxPrice: price })}
                    >
                      <Text style={[
                        styles.powerButtonText,
                        { color: filters.maxPrice === price ? '#FFFFFF' : colors.text }
                      ]}>
                        {price === 0 ? t.map.allTypes : `≤${price}`}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={[styles.filterHint, { color: colors.textMuted }]}>
                  {tx.maxPriceHint}
                </Text>
              </View>
            </ScrollView>

            {hasActiveFilters && (
              <TouchableOpacity
                style={styles.resetButton}
                onPress={resetFilters}
              >
                <Ionicons name="refresh" size={18} color="#EF4444" />
                <Text style={styles.resetButtonText}>{t.map.resetFilters}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.applyButton}
              onPress={() => setShowFilters(false)}
            >
              <Text style={styles.applyButtonText}>{t.common.done}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
  },
  headerArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 10,
  },
  suggestionsBox: {
    marginTop: 6,
    borderRadius: 12,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  suggestionName: {
    fontSize: 14,
    fontWeight: '600',
  },
  suggestionAddress: {
    fontSize: 12,
    marginTop: 1,
  },
  controlsRow: {
    flexDirection: 'row',
    // Safety net: with a large system font scale the chips wrap onto a second
    // line instead of being clipped at the screen edge.
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    columnGap: 8,
    rowGap: 8,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 50,
    borderRadius: 25,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  filterButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  networkToggle: {
    flexDirection: 'row',
    borderRadius: 20,
    padding: 3,
    gap: 2,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  onlyZaspotChip: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  networkToggleText: {
    fontSize: 12,
    fontWeight: '700',
    // Equal-width digits: the count changes while panning in "Vše" mode and
    // would otherwise make the toggle's width jitter.
    fontVariant: ['tabular-nums'],
  },
  countText: {
    fontSize: 13,
    fontWeight: '600',
  },
  offlineRow: {
    alignItems: 'center',
    marginTop: 2,
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  offlineText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  locationButton: {
    position: 'absolute',
    right: 16,
    bottom: 320,
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  scanButton: {
    position: 'absolute',
    right: 16,
    bottom: 380,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  marker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  stationCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  handleBar: {
    alignItems: 'center',
    marginBottom: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  cardHeader: {
    marginBottom: 16,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 10,
  },
  stationName: {
    fontSize: 20,
    fontWeight: 'bold',
    lineHeight: 26,
  },
  stationAddress: {
    fontSize: 14,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  typeBadgeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  cardStats: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    gap: 2,
  },
  statBoxValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  statBoxLabel: {
    fontSize: 11,
  },
  connectorsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  connectorTag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  connectorText: {
    fontSize: 12,
    fontWeight: '500',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 12,
  },
  externalNote: {
    fontSize: 12,
    marginBottom: 10,
    fontStyle: 'italic',
  },
  actionBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    gap: 8,
  },
  actionBtnSecondaryText: {
    fontSize: 15,
    fontWeight: '600',
  },
  actionBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.brand.accentGreen,
    gap: 8,
  },
  actionBtnPrimaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  filterModal: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    maxHeight: '70%',
  },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  filterTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  filterContent: {
    paddingHorizontal: 20,
  },
  filterOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  filterOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  filterLabel: {
    fontSize: 16,
  },
  filterSection: {
    paddingVertical: 16,
  },
  filterSectionTitle: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 12,
  },
  powerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  powerButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  powerButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  connectorButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  connectorButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  connectorButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  filterActiveDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.brand.accentGreen,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginTop: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#EF4444',
    gap: 8,
  },
  resetButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#EF4444',
  },
  applyButton: {
    margin: 20,
    marginBottom: Platform.OS === 'ios' ? 40 : 20,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: Colors.brand.accentGreen,
    alignItems: 'center',
  },
  applyButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  filterHint: {
    fontSize: 12,
    marginTop: 8,
  },
  cheapestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  cheapestBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  cheapestSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: Layout.spacing.lg,
    paddingBottom: 34,
  },
  cheapestHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(128,128,128,0.4)',
    marginBottom: 12,
  },
  cheapestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cheapestTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
  },
  cheapestEmpty: {
    fontSize: 14,
    paddingVertical: 24,
    textAlign: 'center',
  },
  cheapestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cheapestRank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(128,128,128,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cheapestRankText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6B7280',
  },
  cheapestName: {
    fontSize: 14,
    fontWeight: '600',
  },
  cheapestMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  cheapestPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: '#16A34A',
  },
});
