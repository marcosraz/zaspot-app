/**
 * "Stations nearby" on the home screen: which stations are listed, in which
 * order, and where a tap leads (lib/stations.ts + app/(tabs)/index.tsx).
 *
 * The code under test is the real one, down to the query string. What is
 * replaced is the far end: a stand-in for the three web routes that answers
 * the way they do — in particular the roaming route, which hands a requested
 * area over complete but ordered by charging power and cut at the limit. That
 * ordering is the reason the list once missed the charger next door.
 */
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';

const mockRouter = { push: jest.fn(), back: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, router: mockRouter }));
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(async () => null),
  Accuracy: { Balanced: 3 },
}));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const chain: any = new Proxy(function () {}, { get: () => chain, apply: () => chain });
  return { __esModule: true, default: { View }, FadeInDown: chain, FadeInUp: chain };
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../components/ui/PressableScale', () => {
  const { TouchableOpacity } = require('react-native');
  return {
    __esModule: true,
    default: ({ children, onPress, style }: any) => {
      const React = require('react');
      return React.createElement(TouchableOpacity, { onPress, style }, children);
    },
  };
});
jest.mock('../components/ui/Skeleton', () => ({ __esModule: true, default: () => null }));
jest.mock('../components/DebtBanner', () => ({ __esModule: true, default: () => null }));
jest.mock('../components/FavoriteButton', () => ({ __esModule: true, default: () => null }));
jest.mock('../components/ActiveChargingWidget', () => ({ __esModule: true, default: () => null }));
jest.mock('../components/PriceSheet', () => ({ __esModule: true, default: () => null }));
jest.mock('../hooks/useFocusedInterval', () => ({ useFocusedInterval: jest.fn() }));
jest.mock('../hooks/useTabBarHeight', () => ({ useTabBarScrollPadding: () => 0 }));
// The contexts hand out the same objects on every render, as the real
// providers do: the screen has effects that depend on them (a fresh
// `favorites` array per render would re-run its effect for ever).
const mockTheme = { colors: new Proxy({}, { get: () => '#111111' }), isDark: false };
jest.mock('../context/ThemeContext', () => ({ useTheme: () => mockTheme }));
let mockLanguage: 'cz' | 'de' = 'cz';
jest.mock('../context/LanguageContext', () => ({
  useLanguage: () => {
    const { translations } = require('../constants/translations');
    return { language: mockLanguage, t: translations[mockLanguage] };
  },
}));
const mockFavorites = { favorites: [] as string[], isLoaded: true };
jest.mock('../context/FavoritesContext', () => ({ useFavorites: () => mockFavorites }));
const mockNotifications = { checkPriceAndNotify: jest.fn() };
jest.mock('../context/NotificationsContext', () => ({ useNotifications: () => mockNotifications }));
const mockCurrency = { format: (n: number) => String(n), symbol: 'Kč' };
jest.mock('../context/CurrencyContext', () => ({ useCurrency: () => mockCurrency }));
jest.mock('../lib/spotPrices', () => ({
  fetchSpotPrices: jest.fn(async () => null),
  getCurrentSlot: () => 40,
  getPriceColor: () => '#000000',
}));
jest.mock('../lib/pricing', () => ({ fetchEffectivePrices: jest.fn(async () => null) }));
jest.mock('../lib/navigation', () => ({ openNavigationTo: jest.fn() }));
// The app's HTTP helper: everything above it (query string, adapter) is real.
jest.mock('../lib/api', () => ({ apiFetch: jest.fn() }));

import HomeScreen from '../app/(tabs)/index';
import { fetchNearbyStationsMixed, nearestStations, boxAround, distanceKm } from '../lib/stations';
import { fetchEmpStations } from '../lib/v2Features';
import { takeHandedOverEmpSite } from '../lib/empHandoff';
import { openNavigationTo } from '../lib/navigation';
import { apiFetch } from '../lib/api';
import * as Location from 'expo-location';

const mockedApiFetch = apiFetch as jest.MockedFunction<any>;
const loc = Location as jest.Mocked<typeof Location>;

// ── Where the customer stands: Brno, city centre ────────────────────────────
const HERE = { lat: 49.1951, lon: 16.6068 };
const KM_LAT = 111.2;
const kmLon = (atLat: number) => 111.2 * Math.cos((atLat * Math.PI) / 180);
/** Coordinates `north` / `east` km away from HERE. */
const at = (north: number, east: number) => ({
  lat: HERE.lat + north / KM_LAT,
  lon: HERE.lon + east / kmLon(HERE.lat),
});

// ── The far end ─────────────────────────────────────────────────────────────
type Point = [id: string, status: string, kw?: number, plugs?: string[]];
/** A roaming site the way GET /api/emp/stations?group=location sends it. */
function site(o: {
  id: string; name: string; north: number; east: number; operator?: string;
  kw?: number; plugs?: string[]; status?: string; points?: Point[]; noPosition?: boolean; oldServer?: boolean;
}) {
  const pos = at(o.north, o.east);
  const kw = o.kw ?? 22;
  const plugs = o.plugs ?? (kw >= 50 ? ['CCS Combo 2 Plug (Cable Attached)'] : ['Type 2 Outlet']);
  const points: Point[] = o.points ?? [[o.id, o.status ?? 'Available', kw, plugs]];
  return {
    id: 'row-' + o.id,
    evse_id: o.id,
    station_name: o.name,
    station_id: null,
    operator_name: o.operator ?? 'ChargeUp Services CZ s.r.o.',
    operator_id: 'CZ*CUP',
    address: `${o.name.trim()}, Brno`,
    city: 'Brno',
    country: 'CZE',
    geo_lat: o.noPosition ? null : pos.lat,
    geo_lon: o.noPosition ? null : pos.lon,
    plugs,
    power_kw: kw,
    power_type: kw >= 50 ? 'DC' : 'AC_3_PHASE',
    // The row's own status is that of ONE charge point: the strongest.
    current_status: o.status ?? points[0][1],
    is_open_24h: true,
    hotline_phone: null,
    accessibility: 'Free publicly accessible',
    price_per_kwh: null,
    currency: null,
    price_czk_kwh: 9.5,
    cpo_price_czk_kwh: 9.0,
    roaming_markup_czk_kwh: 0.5,
    price_min_czk: null,
    min_fee_after_min: null,
    roaming_status: 'active',
    evse_count: points.length,
    ...(o.oldServer
      ? {}
      : {
          evses: points.map(([evseId, status, pointKw, pointPlugs]) => ({
            evse_id: evseId,
            power_kw: pointKw ?? kw,
            power_type: (pointKw ?? kw) >= 50 ? 'DC' : 'AC_3_PHASE',
            plugs: pointPlugs ?? plugs,
            current_status: status,
          })),
        }),
    is_roaming: true,
    data_source: 'hubject',
  };
}

/** One of our own charge points the way GET /api/ocpp/charge-points sends it. */
function ownPoint(o: {
  id: string; name: string; north: number; east: number;
  online?: boolean; isPublic?: boolean; dc?: boolean; connectors?: string[];
}) {
  const pos = at(o.north, o.east);
  return {
    id: o.id,
    chargePointId: 'CZ-ZAS-' + o.id,
    name: o.name,
    locationAddress: `${o.name} 1, Brno`,
    locationLat: String(pos.lat),
    locationLng: String(pos.lon),
    isPublic: o.isPublic ?? true,
    isOnline: o.online ?? true,
    maxPowerKw: o.dc ? 60 : 11,
    parkingFee: null,
    connectors: [
      { connectorId: 0, connectorType: null, status: 'Available' },
      ...(o.connectors ?? ['Available']).map((status, i) => ({
        connectorId: i + 1,
        connectorType: o.dc ? 'CCS2' : 'Type2',
        status,
        maxPowerKw: o.dc ? 60 : 11,
      })),
    ],
  };
}

/** A directory entry the way GET /api/charging-stations sends it. */
function directoryEntry(o: { id: string; name: string; north: number; east: number; status?: string }) {
  const pos = at(o.north, o.east);
  return {
    id: o.id,
    external_id: null,
    name: o.name,
    address: `${o.name}, Brno`,
    city: 'Brno',
    postal_code: null,
    country: 'CZ',
    latitude: pos.lat,
    longitude: pos.lon,
    type: 'AC',
    power_kw: 11,
    price_per_kwh: null,
    available: true,
    status: o.status ?? 'operational',
    operator: '(Unknown Operator)',
    operator_phone: null,
    connector_types: ['Type 2'],
    num_connectors: 1,
    access_hours: '24/7',
    parking_fee: null,
    description: null,
  };
}

let roamingSites: ReturnType<typeof site>[] = [];
let ownPoints: ReturnType<typeof ownPoint>[] = [];
let directory: ReturnType<typeof directoryEntry>[] = [];
let roamingAnswer: 'ok' | 'busy' | 'throws' = 'ok';
let roamingRequests: URLSearchParams[] = [];
let fetched: string[] = [];

beforeEach(() => {
  roamingSites = [];
  ownPoints = [];
  directory = [];
  roamingAnswer = 'ok';
  roamingRequests = [];
  fetched = [];
  mockLanguage = 'cz';
  mockRouter.push.mockClear();
  (openNavigationTo as jest.Mock).mockClear();
  takeHandedOverEmpSite();
  loc.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as any);
  loc.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: HERE.lat, longitude: HERE.lon } } as any);

  // GET /api/emp/stations: the rows inside the area, strongest first, cut at
  // the limit — "bounds" wins, else the square the route builds from
  // lat/lon/radius (a constant 111 km per degree in both directions).
  mockedApiFetch.mockImplementation(async (path: string) => {
    const qs = new URLSearchParams(path.split('?')[1] ?? '');
    roamingRequests.push(qs);
    if (roamingAnswer === 'throws') throw new Error('Network request failed');
    if (roamingAnswer === 'busy') {
      return { ok: false, status: 503, data: { error: 'Station list is busy, please retry' } };
    }
    let box: { west: number; south: number; east: number; north: number } | null = null;
    if (qs.get('bounds')) {
      const [west, south, east, north] = qs.get('bounds')!.split(',').map(Number);
      box = { west, south, east, north };
    } else if (qs.get('lat') && qs.get('lon') && qs.get('radius')) {
      const delta = Number(qs.get('radius')) / 111.0;
      const lat = Number(qs.get('lat'));
      const lon = Number(qs.get('lon'));
      box = { west: lon - delta, south: lat - delta, east: lon + delta, north: lat + delta };
    }
    const grouped = qs.get('group') === 'location';
    const limit = Math.min(Math.max(Number(qs.get('limit') ?? 200), 1), grouped ? 2500 : 1000);
    const rows = roamingSites
      .filter((r) => {
        if (!box) return true;
        if (r.geo_lat == null || r.geo_lon == null) return false;
        return r.geo_lat >= box.south && r.geo_lat <= box.north && r.geo_lon >= box.west && r.geo_lon <= box.east;
      })
      .sort((a, b) => b.power_kw - a.power_kw)
      .slice(0, limit);
    return { ok: true, status: 200, data: { success: true, count: rows.length, stations: rows } };
  });

  (global as any).fetch = jest.fn(async (url: string) => {
    fetched.push(String(url));
    if (String(url).endsWith('/ocpp/charge-points')) {
      return { ok: true, status: 200, json: async () => ({ chargePoints: ownPoints }) };
    }
    if (String(url).endsWith('/charging-stations')) {
      return { ok: true, status: 200, json: async () => ({ stations: directory }) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });
});

const nearby = (limit?: number) =>
  limit == null
    ? fetchNearbyStationsMixed(HERE.lat, HERE.lon)
    : fetchNearbyStationsMixed(HERE.lat, HERE.lon, 20, limit);
const names = (list: { name: string }[]) => list.map((s) => s.name.trim());
const directoryWasAsked = () => fetched.some((u) => u.endsWith('/charging-stations'));

/** Brno, city centre — taken from what the live system lists there. */
function brnoCentre() {
  ownPoints = [
    ownPoint({ id: 'continental', name: 'Continental Hotel', north: 0.6, east: 0.2 }),
    ownPoint({ id: 'franzova', name: 'Hemapuls Franzova', north: 1.5, east: 3.7, dc: true }),
    ownPoint({ id: 'popuvky', name: 'Popůvky', north: -1.8, east: -8.4 }),
  ];
  roamingSites = [
    // One car park published as three sites, one per post, 5 m apart.
    site({ id: 'CZ*CUP*E1*1', name: 'Husova 712/14a', north: 0.1, east: 0.045 }),
    site({ id: 'CZ*CUP*E2*1', name: ' Husova 712/14a', north: 0.1, east: 0.05 }),
    site({ id: 'CZ*CUP*E3*1', name: ' Husova 712/14a', north: 0.1, east: 0.055 }),
    site({ id: 'CZ*CEZ*EN131*1', name: 'N131', operator: 'CEZ, a. s.', north: -0.4, east: 0.22 }),
    site({
      id: 'CZ*CUP*E4*1', name: 'Moravské náměstí', north: 0.5, east: -0.2,
      points: [['CZ*CUP*E4*1', 'Occupied'], ['CZ*CUP*E4*2', 'Occupied']],
    }),
    site({ id: 'CZ*CUP*E5*1', name: 'Benešova 52', north: 0.1, east: 0.57 }),
    site({ id: 'CZ*CUP*E6*1', name: 'Pellicova 473', north: -0.2, east: -0.68 }),
    // The fast chargers of the region: sixty sites, all of them farther away
    // and every one stronger than the posts in the street next door.
    ...Array.from({ length: 60 }, (_, i) =>
      site({
        id: `CZ*EON*E9${String(i).padStart(2, '0')}*1`,
        name: `Rychlonabíječka ${i + 1}`,
        operator: 'E.ON Energie, a.s.',
        kw: 150,
        north: 3 + (i % 10),
        east: -6 + Math.floor(i / 10) * 2.3,
      })
    ),
  ];
  directory = [directoryEntry({ id: 'dir-1', name: 'Soukromá wallbox', north: 0.02, east: 0.02 })];
}

describe('which stations are listed', () => {
  test('the nearest ones, whoever runs them — not our own first', async () => {
    brnoCentre();
    const list = await nearby();
    expect(names(list)).toEqual(['Husova 712/14a', 'N131', 'Moravské náměstí', 'Benešova 52', 'Continental Hotel']);
    expect(list.map((s) => s.kind)).toEqual(['roaming', 'roaming', 'roaming', 'roaming', 'ocpp']);
    // In distance order.
    const distances = list.map((s) => s.distance_km);
    expect([...distances].sort((a, b) => a - b)).toEqual(distances);
    expect(distances[0]).toBeCloseTo(0.11, 1);
    expect(distances[4]).toBeCloseTo(0.63, 1);
  });

  test('one of ours stands first where it is the nearest', async () => {
    brnoCentre();
    ownPoints.push(ownPoint({ id: 'here', name: 'ZAspot u dveří', north: 0.03, east: 0 }));
    const list = await nearby();
    expect(names(list)[0]).toBe('ZAspot u dveří');
    expect(list[0].kind).toBe('ocpp');
  });

  test('five rows unless asked otherwise', async () => {
    brnoCentre();
    expect(await nearby()).toHaveLength(5);
    expect(await nearby(3)).toHaveLength(3);
    expect(names(await nearby(3))).toEqual(['Husova 712/14a', 'N131', 'Moravské náměstí']);
  });

  test('the post next door is found although sixty stronger sites are in range', async () => {
    brnoCentre();
    // What the list asked until December 2026: 20 km around, the fifty
    // strongest. The 22 kW posts in the next street are not among them.
    const old = await fetchEmpStations({ lat: HERE.lat, lng: HERE.lon, radius_km: 20, limit: 50, groupByLocation: true });
    expect(old.data.stations.some((s) => s.name.includes('Husova'))).toBe(false);
    expect(old.data.stations).toHaveLength(50);

    roamingRequests = [];
    const list = await nearby();
    expect(names(list)).toContain('Husova 712/14a');
    // One small area, handed over complete.
    expect(roamingRequests).toHaveLength(1);
    expect(roamingRequests[0].get('group')).toBe('location');
    expect(roamingRequests[0].get('limit')).toBe('2500');
    expect(roamingRequests[0].get('bounds')).toBe(boxAround(HERE.lat, HERE.lon, 2));
    expect(roamingRequests[0].get('radius')).toBeNull();
  });

  test('nothing beyond the radius, nothing without a position', async () => {
    roamingSites = [
      site({ id: 'CZ*A*E1*1', name: 'Blízko', north: 1, east: 0 }),
      site({ id: 'CZ*A*E2*1', name: 'Na kraji', north: 19.5, east: 0 }),
      site({ id: 'CZ*A*E3*1', name: 'Za hranicí', north: 20.5, east: 0 }),
      site({ id: 'CZ*A*E4*1', name: 'Bez polohy', north: 0, east: 0, noPosition: true }),
    ];
    ownPoints = [ownPoint({ id: 'far', name: 'Daleko', north: 0, east: 31 })];
    expect(names(await nearby())).toEqual(['Blízko', 'Na kraji']);
  });
});

describe('how far it looks', () => {
  test('in town: one request, the directory is not fetched, ours are fetched once', async () => {
    brnoCentre();
    await nearby();
    expect(roamingRequests).toHaveLength(1);
    expect(directoryWasAsked()).toBe(false);
    expect(fetched.filter((u) => u.endsWith('/ocpp/charge-points'))).toHaveLength(1);
  });

  test('in the country: the area grows until it holds enough', async () => {
    roamingSites = [
      site({ id: 'CZ*A*E1*1', name: 'Náves', north: 1.2, east: 0.4 }),
      site({ id: 'CZ*A*E2*1', name: 'Sousední obec', north: -3.5, east: 2 }),
      site({ id: 'CZ*A*E3*1', name: 'Město 1', north: 8, east: 3, kw: 50 }),
      site({ id: 'CZ*A*E4*1', name: 'Město 2', north: 9, east: -4 }),
      site({ id: 'CZ*A*E5*1', name: 'Dálnice', north: -12, east: 6, kw: 150 }),
      site({ id: 'CZ*A*E6*1', name: 'Daleko', north: 17, east: 5 }),
    ];
    const list = await nearby();
    expect(names(list)).toEqual(['Náves', 'Sousední obec', 'Město 1', 'Město 2', 'Dálnice']);
    expect(roamingRequests.map((q) => q.get('bounds'))).toEqual([
      boxAround(HERE.lat, HERE.lon, 2),
      boxAround(HERE.lat, HERE.lon, 6),
      boxAround(HERE.lat, HERE.lon, 20),
    ]);
    expect(fetched.filter((u) => u.endsWith('/ocpp/charge-points'))).toHaveLength(1);
    expect(directoryWasAsked()).toBe(false);
  });

  test('a station due east at 1.9 km is inside the 2 km area', async () => {
    // A degree of longitude is 72 km here, not 111: a box of "2 km / 111" each
    // way would end 1.3 km to the east.
    roamingSites = [1, 2, 3, 4, 5].map((n) =>
      site({ id: `CZ*A*E${n}*1`, name: `Východ ${n}`, north: 0, east: 1.5 + n * 0.08 })
    );
    const list = await nearby();
    expect(list).toHaveLength(5);
    expect(roamingRequests).toHaveLength(1);
    expect(list[4].distance_km).toBeCloseTo(1.9, 1);
  });

  test('the box holds the whole circle, here and far north', () => {
    for (const [lat, lon] of [[HERE.lat, HERE.lon], [60.17, 24.94], [36.72, -4.42]]) {
      for (const radius of [2, 6, 20]) {
        const [west, south, east, north] = boxAround(lat, lon, radius).split(',').map(Number);
        expect(distanceKm(lat, lon, lat, east)).toBeGreaterThanOrEqual(radius);
        expect(distanceKm(lat, lon, lat, west)).toBeGreaterThanOrEqual(radius);
        expect(distanceKm(lat, lon, north, lon)).toBeGreaterThanOrEqual(radius);
        expect(distanceKm(lat, lon, south, lon)).toBeGreaterThanOrEqual(radius);
        // … without being much larger than it has to be.
        expect(distanceKm(lat, lon, lat, east)).toBeLessThan(radius * 1.03);
        expect(distanceKm(lat, lon, north, lon)).toBeLessThan(radius * 1.03);
      }
    }
  });
});

describe('the directory only fills a short list', () => {
  test('it never takes the place of a station the app can start', async () => {
    brnoCentre(); // has a directory entry 30 m away
    const list = await nearby();
    expect(list.some((s) => s.kind === 'directory')).toBe(false);
  });

  test('handed a directory together with enough stations to start, the list leaves it out', async () => {
    brnoCentre();
    const loaded = await fetchEmpStations({ bounds: boxAround(HERE.lat, HERE.lon, 2), limit: 2500, groupByLocation: true });
    const list = nearestStations({
      latitude: HERE.lat, longitude: HERE.lon, radiusKm: 20, limit: 5,
      own: [], roaming: loaded.data.stations,
      // 30 m away and 300 m away: nearer than most of what is listed.
      directory: [
        directoryEntry({ id: 'd1', name: 'Soukromá wallbox', north: 0.02, east: 0.02 }),
        directoryEntry({ id: 'd2', name: 'Tesla (jen Tesla)', north: 0.3, east: 0 }),
      ] as any,
    });
    expect(list).toHaveLength(5);
    expect(list.every((s) => s.kind === 'roaming')).toBe(true);
  });

  test('too few to start: directory entries join in, the list stays in distance order', async () => {
    roamingSites = [
      site({ id: 'CZ*A*E1*1', name: 'Roaming 12', north: 12, east: 0 }),
      site({ id: 'CZ*A*E2*1', name: 'Roaming 18', north: 0, east: 18 }),
    ];
    directory = [
      directoryEntry({ id: 'd3', name: 'Adresář 3', north: 3, east: 0 }),
      directoryEntry({ id: 'd9', name: 'Adresář 9', north: -9, east: 0 }),
      directoryEntry({ id: 'd15', name: 'Adresář 15', north: 0, east: -15 }),
      directoryEntry({ id: 'd1', name: 'Mimo provoz', north: 1, east: 0, status: 'offline' }),
      directoryEntry({ id: 'd30', name: 'Příliš daleko', north: 30, east: 0 }),
      // The roaming site again, as the directory knows it: 20 m from it.
      directoryEntry({ id: 'dup', name: 'Roaming 12 (duplicitní)', north: 12.02, east: 0 }),
    ];
    const list = await nearby();
    expect(names(list)).toEqual(['Adresář 3', 'Adresář 9', 'Roaming 12', 'Adresář 15', 'Roaming 18']);
    expect(list.map((s) => s.kind)).toEqual(['directory', 'directory', 'roaming', 'directory', 'roaming']);
    expect(directoryWasAsked()).toBe(true);
  });
});

describe('when roaming cannot be reached', () => {
  test.each(['busy', 'throws'] as const)('%s: our own and the directory, no error, no further tries', async (mode) => {
    brnoCentre();
    roamingAnswer = mode;
    const list = await nearby();
    expect(names(list)).toEqual(['Soukromá wallbox', 'Continental Hotel', 'Hemapuls Franzova', 'Popůvky']);
    expect(roamingRequests).toHaveLength(1);
  });
});

describe('what a station reports', () => {
  test('a roaming site is read from all its charge points, not from the strongest', async () => {
    roamingSites = [
      site({
        id: 'CZ*A*E1*1', name: 'Rychlý obsazen, pomalé volné', north: 0.2, east: 0, kw: 150,
        points: [['CZ*A*E1*1', 'Occupied', 150], ['CZ*A*E1*2', 'Available', 22, ['Type 2 Outlet']]],
      }),
      site({
        id: 'CZ*A*E2*1', name: 'Vše obsazeno', north: 0.4, east: 0,
        points: [['CZ*A*E2*1', 'Occupied'], ['CZ*A*E2*2', 'Reserved'], ['CZ*A*E2*3', 'OutOfService']],
      }),
      site({
        id: 'CZ*A*E3*1', name: 'Bez hlášení', north: 0.6, east: 0,
        points: [['CZ*A*E3*1', 'Unknown'], ['CZ*A*E3*2', 'Occupied']],
      }),
      site({
        id: 'CZ*A*E4*1', name: 'Mimo provoz', north: 0.8, east: 0,
        points: [['CZ*A*E4*1', 'OutOfService'], ['CZ*A*E4*2', 'OutOfService']],
      }),
      site({
        id: 'CZ*A*E5*1', name: 'Jeden v opravě', north: 1.0, east: 0,
        points: [['CZ*A*E5*1', 'OutOfService'], ['CZ*A*E5*2', 'Available']],
      }),
      site({ id: 'CZ*A*E6*1', name: 'Volno', north: 1.2, east: 0 }),
    ];
    const list = await nearby();
    expect(list.map((s) => [s.name, s.occupancy, s.available])).toEqual([
      ['Rychlý obsazen, pomalé volné', 'free', true],
      ['Vše obsazeno', 'occupied', false],
      ['Bez hlášení', 'unknown', false],
      // 'Mimo provoz' is not listed: nothing there can charge a car.
      ['Jeden v opravě', 'free', true],
      ['Volno', 'free', true],
    ]);
  });

  test('a server that sends no charge points: the row\'s own status counts', async () => {
    roamingSites = [
      site({ id: 'CZ*A*E1*1', name: 'Volno', north: 0.2, east: 0, status: 'Available', oldServer: true }),
      site({ id: 'CZ*A*E2*1', name: 'Obsazeno', north: 0.4, east: 0, status: 'Occupied', oldServer: true }),
      site({ id: 'CZ*A*E3*1', name: 'Nic', north: 0.6, east: 0, status: 'Unknown', oldServer: true }),
      site({ id: 'CZ*A*E4*1', name: 'Volno 2', north: 0.8, east: 0, oldServer: true }),
      site({ id: 'CZ*A*E5*1', name: 'Volno 3', north: 1.0, east: 0, oldServer: true }),
    ];
    const list = await nearby();
    expect(list.map((s) => s.occupancy)).toEqual(['free', 'occupied', 'unknown', 'free', 'free']);
  });

  test('our own: offline and private ones are left out, busy ones are marked', async () => {
    ownPoints = [
      ownPoint({ id: 'a', name: 'Volná', north: 0.1, east: 0 }),
      ownPoint({ id: 'b', name: 'Nabíjí se', north: 0.2, east: 0, dc: true, connectors: ['Charging', 'Preparing'] }),
      ownPoint({ id: 'c', name: 'Jeden volný', north: 0.3, east: 0, connectors: ['Charging', 'Available'] }),
      ownPoint({ id: 'd', name: 'Porucha', north: 0.4, east: 0, connectors: ['Faulted'] }),
      ownPoint({ id: 'e', name: 'Offline', north: 0.5, east: 0, online: false }),
      ownPoint({ id: 'f', name: 'Soukromá', north: 0.6, east: 0, isPublic: false }),
    ];
    const list = await nearby();
    expect(list.map((s) => [s.name, s.occupancy])).toEqual([
      ['Volná', 'free'],
      ['Nabíjí se', 'occupied'],
      ['Jeden volný', 'free'],
      ['Porucha', 'unknown'],
    ]);
    expect(list.every((s) => s.kind === 'ocpp')).toBe(true);
    expect(list[1].type).toBe('DC');
  });
});

describe('one place, one row', () => {
  test('posts of one car park take one row — a free one speaks for it', async () => {
    roamingSites = [
      site({ id: 'CZ*CUP*E1*1', name: 'Nové sady 25', north: 0.78, east: 0, status: 'Occupied' }),
      site({ id: 'CZ*CUP*E2*1', name: ' Nové sady 25', north: 0.79, east: 0, status: 'Available' }),
      site({ id: 'CZ*CUP*E3*1', name: 'Nové  sady 25 ', north: 0.8, east: 0, status: 'Available' }),
      site({ id: 'CZ*CUP*E4*1', name: 'NOVÉ SADY 25', north: 0.8, east: 0.01, status: 'Occupied' }),
    ];
    const list = await nearby();
    expect(list).toHaveLength(1);
    expect(list[0].external_id).toBe('CZ*CUP*E2*1');
    expect(list[0].occupancy).toBe('free');
    // The stray blank the operator published is not shown.
    expect(list[0].name).toBe('Nové sady 25');
    // The site handed to the start sheet is untouched.
    expect(list[0].emp_site?.name).toBe(' Nové sady 25');
  });

  test('all posts busy: the nearest one stands for the place', async () => {
    roamingSites = [
      site({ id: 'CZ*CUP*E1*1', name: 'Nové sady 25', north: 0.78, east: 0, status: 'Occupied' }),
      site({ id: 'CZ*CUP*E2*1', name: 'Nové sady 25', north: 0.79, east: 0, status: 'Occupied' }),
    ];
    const list = await nearby();
    expect(list.map((s) => [s.external_id, s.occupancy])).toEqual([['CZ*CUP*E1*1', 'occupied']]);
  });

  test('the same name at another operator, or 400 m away, is another place', async () => {
    roamingSites = [
      site({ id: 'CZ*CUP*E1*1', name: 'Lidl', north: 0.5, east: 0 }),
      site({ id: 'CZ*LDL*E1*1', name: 'Lidl', operator: 'ChargePoint Austria GmbH', north: 0.5, east: 0.01 }),
      site({ id: 'CZ*CUP*E2*1', name: 'Lidl', north: 0.9, east: 0 }),
    ];
    expect(await nearby()).toHaveLength(3);
  });

  test('our station and a roaming site side by side both stay', async () => {
    ownPoints = [ownPoint({ id: 'a', name: 'Parkoviště', north: 0.5, east: 0 })];
    roamingSites = [site({ id: 'CZ*A*E1*1', name: 'Parkoviště', operator: 'ZAspot', north: 0.5, east: 0.005 })];
    expect((await nearby()).map((s) => s.kind)).toEqual(['ocpp', 'roaming']);
  });
});

describe('what a roaming row carries', () => {
  test('the site with all its charge points and plug types, for the start sheet', async () => {
    roamingSites = [
      site({
        id: 'CZ*LDL*E00000068', name: 'Lidl Brno, Pod Nemocnicí', operator: 'ChargePoint Austria GmbH',
        north: 0.3, east: 0, kw: 50, plugs: ['CHAdeMO'],
        points: [
          ['CZ*LDL*E00000068', 'Available', 50, ['CHAdeMO']],
          ['CZ*LDL*E00000069', 'Available', 50, ['CCS Combo 2 Plug (Cable Attached)']],
          ['CZ*LDL*E00000070', 'Occupied', 22, ['Type 2 Outlet']],
        ],
      }),
    ];
    const [row] = await nearby();
    expect(row.id).toBe('emp-CZ*LDL*E00000068');
    expect(row.kind).toBe('roaming');
    expect(row.type).toBe('DC');
    expect(row.num_connectors).toBe(3);
    expect(row.connector_types).toEqual(['CHAdeMO', 'CCS Combo 2 Plug (Cable Attached)', 'Type 2 Outlet']);
    expect(row.price_czk_kwh).toBe(9.5);
    expect(row.emp_site?.evse_id).toBe('CZ*LDL*E00000068');
    expect(row.emp_site?.evses.map((e) => e.evse_id)).toEqual(['CZ*LDL*E00000068', 'CZ*LDL*E00000069', 'CZ*LDL*E00000070']);
    expect(row.emp_evses).toBe(row.emp_site?.evses);
  });

  test('nearestStations is a plain function of what it is given', async () => {
    brnoCentre();
    const loaded = await fetchEmpStations({ bounds: boxAround(HERE.lat, HERE.lon, 2), limit: 2500, groupByLocation: true });
    const input = { latitude: HERE.lat, longitude: HERE.lon, radiusKm: 2, limit: 3, own: [], roaming: loaded.data.stations, directory: [] };
    const before = JSON.stringify(input);
    const first = nearestStations(input);
    expect(names(first)).toEqual(['Husova 712/14a', 'N131', 'Moravské náměstí']);
    expect(JSON.stringify(input)).toBe(before);
    expect(names(nearestStations(input))).toEqual(names(first));
  });
});

// ── The home screen ─────────────────────────────────────────────────────────
describe('home screen', () => {
  // The screen waits at most 4 s for a GPS fix; simulated time keeps that
  // timer from outliving the test.
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });
  /** Render and let position, requests and state updates run their course. */
  const open = async () => {
    render(<HomeScreen />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(200);
    });
  };

  const rowNames = () =>
    screen
      .getAllByText(/^(Husova 712\/14a|N131|Moravské náměstí|Benešova 52|Continental Hotel|Pellicova 473|Hemapuls Franzova|Soukromá wallbox|Popůvky)$/)
      .map((node) => String(node.props.children).trim());

  test('lists the five nearest in distance order, ours among them', async () => {
    brnoCentre();
    await open();
    expect(rowNames()).toEqual(['Husova 712/14a', 'N131', 'Moravské náměstí', 'Benešova 52', 'Continental Hotel']);
    expect(screen.getByText('Stanice v okolí')).toBeTruthy();
    // Distance, then the address.
    expect(screen.getByText(/^0\.1 km · Husova 712\/14a, Brno$/)).toBeTruthy();
    expect(screen.getByText('AC 11 kW')).toBeTruthy();
  });

  test('powers published to the watt are shown rounded', async () => {
    roamingSites = [
      site({ id: 'AT*WEN*E1*1', name: 'Wipark Weihburggasse', operator: 'Wien Energie', north: 0.3, east: 0, kw: 11.09 }),
      site({ id: 'AT*WEN*E2*1', name: 'Wallbox', operator: 'Wien Energie', north: 0.5, east: 0, kw: 3.68 }),
      site({ id: 'AT*WEN*E3*1', name: 'Schnelllader', operator: 'Wien Energie', north: 0.7, east: 0, kw: 149.5 }),
    ];
    await open();
    expect(screen.getByText('AC 11 kW')).toBeTruthy();
    expect(screen.getByText('AC 3.7 kW')).toBeTruthy();
    expect(screen.getByText('DC 150 kW')).toBeTruthy();
  });

  test('says so where every charge point is reported in use — and only there', async () => {
    brnoCentre();
    await open();
    expect(screen.getByText(/^0\.5 km · Obsazená · Moravské náměstí, Brno$/)).toBeTruthy();
    // The other four rows: distance and address, nothing in between.
    expect(screen.getAllByText(/^\d+\.\d km · /)).toHaveLength(5);
    expect(screen.getAllByText(/^\d+\.\d km · Obsazená · /)).toHaveLength(1);
    expect(screen.getByText(/^0\.5 km · N131, Brno$/)).toBeTruthy();
  });

  test('the word follows the language', async () => {
    brnoCentre();
    mockLanguage = 'de';
    await open();
    expect(screen.getByText(/^0\.5 km · Belegt · Moravské náměstí, Brno$/)).toBeTruthy();
    expect(screen.getByText('Stationen in der Nähe')).toBeTruthy();
  });

  test('a tap on a roaming row opens the eRoaming screen with that very site', async () => {
    brnoCentre();
    await open();
    fireEvent.press(screen.getByText('N131'));
    expect(mockRouter.push).toHaveBeenCalledWith('/emp-stations');
    const handed = takeHandedOverEmpSite();
    expect(handed?.evse_id).toBe('CZ*CEZ*EN131*1');
    expect(handed?.name).toBe('N131');
    expect(handed?.evses).toHaveLength(1);
  });

  test('a tap on one of ours opens its detail page', async () => {
    brnoCentre();
    await open();
    fireEvent.press(screen.getByText('Continental Hotel'));
    expect(mockRouter.push).toHaveBeenCalledWith('/station/continental');
    expect(takeHandedOverEmpSite()).toBeNull();
  });

  test('a tap on a directory entry starts the navigation', async () => {
    directory = [directoryEntry({ id: 'd3', name: 'Soukromá wallbox', north: 3, east: 0 })];
    await open();
    fireEvent.press(screen.getByText('Soukromá wallbox'));
    expect(openNavigationTo).toHaveBeenCalledWith(at(3, 0).lat, at(3, 0).lon, 'Soukromá wallbox');
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  test('without the position there is no list and nothing is asked', async () => {
    brnoCentre();
    loc.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' } as any);
    await open();
    expect(screen.getByText('Přístup k poloze není povolen')).toBeTruthy();
    expect(screen.queryByText('Husova 712/14a')).toBeNull();
    expect(roamingRequests).toHaveLength(0);
    expect(fetched).toHaveLength(0);
  });
});
