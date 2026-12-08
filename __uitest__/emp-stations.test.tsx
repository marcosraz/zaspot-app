/**
 * Behaviour test of the eRoaming screen (app/emp-stations/index.tsx).
 *
 * The screen under test is the real file; what is replaced are the native
 * pieces (animations, icons, location) and the five API functions, which
 * answer the way the web routes do (shapes taken from the route code and its
 * integration tests). Time is simulated, so "the operator takes 40 seconds"
 * costs nothing.
 */
import React from 'react';
import { Alert } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { push: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) },
}));
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  getLastKnownPositionAsync: jest.fn(async () => null),
  getCurrentPositionAsync: jest.fn(),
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
jest.mock('@expo/vector-icons', () => ({
  // Rendered as text so that icon-only buttons (the notice's ✕) can be pressed.
  Ionicons: ({ name }: any) => {
    const React = require('react');
    const { Text } = require('react-native');
    return React.createElement(Text, null, 'icon:' + name);
  },
}));
jest.mock('../components/ui/PressableScale', () => {
  const { TouchableOpacity } = require('react-native');
  return {
    __esModule: true,
    default: ({ children, onPress, disabled, style }: any) => {
      const React = require('react');
      return React.createElement(TouchableOpacity, { onPress, disabled, style }, children);
    },
  };
});
jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({ colors: new Proxy({}, { get: () => '#111111' }) }),
}));
let mockLanguage = 'cz';
jest.mock('../context/LanguageContext', () => ({
  useLanguage: () => ({ language: mockLanguage }),
}));
jest.mock('../lib/v2Features', () => ({
  fetchEmpStations: jest.fn(),
  empRemoteStart: jest.fn(),
  empRemoteStop: jest.fn(),
  fetchActiveEmpSession: jest.fn(),
  fetchEmpSessions: jest.fn(),
}));

import EmpStationsScreen from '../app/emp-stations/index';
import * as api from '../lib/v2Features';
import { remoteStartErrorMessage } from '../lib/empRoaming';
import { handOverEmpSite, takeHandedOverEmpSite } from '../lib/empHandoff';
import { router } from 'expo-router';
import * as Location from 'expo-location';

const loc = Location as jest.Mocked<typeof Location>;

const mocked = api as jest.Mocked<typeof api>;

const NOW = new Date('2026-12-08T18:00:00Z').getTime();
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();

const STATION: any = {
  evse_id: 'CZ*LDL*E00000290',
  name: 'Lidl Brno',
  operator: 'Lidl',
  latitude: 49.2,
  longitude: 16.6,
  address: 'Ulice 1, Brno',
  max_power_kw: 50,
  connectors: [{ type: 'CCS', power_kw: 50 }],
  status: 'available',
  price_per_kwh: null,
  currency: null,
  price_czk_kwh: 12.5,
  price_min_czk: null,
  min_fee_after_min: null,
  evse_count: 1,
  evses: [],
};

const session = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  evse_id: STATION.evse_id,
  station_name: 'Lidl Brno',
  operator_name: 'Lidl',
  session_status: 'authorizing',
  hubject_session_id: 'hub-1',
  requested_at: iso(-60_000),
  authorized_at: iso(-55_000),
  started_at: null,
  connector_status: 'Occupied',
  connector_status_at: iso(-120_000),
  ...over,
});

const failed = (reason: string, over: Record<string, unknown> = {}) => ({
  id: 'f1',
  evse_id: STATION.evse_id,
  station_name: 'Lidl Brno',
  operator_name: 'Lidl',
  reason,
  error: 'english fallback',
  error_code: 'X',
  requested_at: iso(-30_000),
  ended_at: iso(-1_000),
  ...over,
});

/** What GET /api/emp/session answers right now — tests change it as time passes. */
let sessionState: { session: any; lastFailed?: any; status?: number } = { session: null };
const sessionAnswer = () => {
  if (sessionState.status !== undefined && sessionState.status !== 200) {
    return { ok: false, status: sessionState.status, data: { error: 'x' } as any };
  }
  return {
    ok: true,
    status: 200,
    data: { success: true, session: sessionState.session, lastCompleted: null, lastFailed: sessionState.lastFailed ?? null },
  };
};

const flush = async () => {
  await act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
};
const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
};

const T = {
  pending: /Čekáme na odpověď operátora/,
  // exact: the "accepted but never started" notice begins with the same words
  accepted: 'Operátor start přijal',
  active: /Nabíjení probíhá/,
  acceptedHint: /Průběh nabíjení sledujte na stojanu/,
  notConnected: /Stanice zatím nehlásí připojené vozidlo/,
  failedTitle: /Nabíjení se nespustilo/,
  stop: 'Ukončit nabíjení',
  start: 'Zahájit nabíjení',
  stopPending: /Požadavek na ukončení je odeslán/,
  stopNotConfirmed: /operátor ale zastavení nepotvrdil/,
  stopFailed: /Ukončení se nepodařilo doručit/,
  startStillPending: /Start se ještě zpracovává/,
  alreadyActive: /Máte ještě otevřené roamingové nabíjení/,
  tryAgainNow: /Předchozí relace je už uzavřená/,
};

async function mount() {
  const utils = render(<EmpStationsScreen />);
  await flush();
  return utils;
}

/** Open the start sheet for the one station and press "start". */
async function pressStart() {
  fireEvent.press(screen.getByText('Lidl Brno'));
  await flush();
  fireEvent.press(screen.getByText(T.start));
  await flush();
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
  jest.clearAllMocks();
  mockLanguage = 'cz';
  takeHandedOverEmpSite();
  (router.canGoBack as jest.Mock).mockReturnValue(true);
  sessionState = { session: null };
  mocked.fetchEmpStations.mockResolvedValue({ ok: true, status: 200, data: { success: true, stations: [STATION] } } as any);
  mocked.fetchEmpSessions.mockResolvedValue({ ok: true, status: 200, data: { success: true, sessions: [] } } as any);
  mocked.fetchActiveEmpSession.mockImplementation(async () => sessionAnswer() as any);
  loc.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' } as any);
  loc.getLastKnownPositionAsync.mockResolvedValue(null);
  loc.getCurrentPositionAsync.mockReset();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('what the banner says', () => {
  test('no session: list only, nothing polls', async () => {
    await mount();
    expect(screen.getByText('Lidl Brno')).toBeTruthy();
    expect(screen.queryByText(T.accepted)).toBeNull();
    expect(screen.queryByText(T.stop)).toBeNull();
    const calls = mocked.fetchActiveEmpSession.mock.calls.length;
    await advance(60_000);
    expect(mocked.fetchActiveEmpSession.mock.calls.length).toBe(calls);
  });

  test('accepted start: says "accepted", points to the charger, offers stop, polls every 10 s', async () => {
    sessionState = { session: session() };
    await mount();
    expect(screen.getByText(T.accepted)).toBeTruthy();
    expect(screen.getByText(T.acceptedHint)).toBeTruthy();
    expect(screen.queryByText(T.notConnected)).toBeNull();
    expect(screen.getByText(T.stop)).toBeTruthy();
    const calls = mocked.fetchActiveEmpSession.mock.calls.length;
    await advance(9_000);
    expect(mocked.fetchActiveEmpSession.mock.calls.length).toBe(calls);
    await advance(1_500);
    expect(mocked.fetchActiveEmpSession.mock.calls.length).toBe(calls + 1);
  });

  test('accepted, but the connector reports free minutes later: hint to end and start again', async () => {
    sessionState = { session: session({ requested_at: iso(-5 * 60_000), connector_status: 'Available' }) };
    await mount();
    expect(screen.getByText(T.notConnected)).toBeTruthy();
    expect(screen.queryByText(T.acceptedHint)).toBeNull();
  });

  test('connector free but the start is only a minute old: no alarm yet', async () => {
    sessionState = { session: session({ requested_at: iso(-60_000), connector_status: 'Available' }) };
    await mount();
    expect(screen.getByText(T.acceptedHint)).toBeTruthy();
    expect(screen.queryByText(T.notConnected)).toBeNull();
    // ...and it appears on its own once the three minutes are over
    sessionState = { session: session({ requested_at: iso(-60_000), connector_status: 'Available' }) };
    await advance(2 * 60_000 + 15_000);
    expect(screen.getByText(T.notConnected)).toBeTruthy();
  });

  test('charging reported by the operator: "charging", no hint', async () => {
    sessionState = { session: session({ session_status: 'active', started_at: iso(-30_000) }) };
    await mount();
    expect(screen.getByText(T.active)).toBeTruthy();
    expect(screen.queryByText(T.acceptedHint)).toBeNull();
    expect(screen.getByText(T.stop)).toBeTruthy();
  });

  test('start not yet answered: waiting text, no stop button, polls every 3 s, then switches to accepted', async () => {
    sessionState = { session: session({ session_status: 'pending', hubject_session_id: null, authorized_at: null }) };
    await mount();
    expect(screen.getByText(T.pending)).toBeTruthy();
    expect(screen.queryByText(T.stop)).toBeNull();
    const calls = mocked.fetchActiveEmpSession.mock.calls.length;
    await advance(3_100);
    expect(mocked.fetchActiveEmpSession.mock.calls.length).toBe(calls + 1);
    sessionState = { session: session() };
    await advance(3_100);
    expect(screen.getByText(T.accepted)).toBeTruthy();
    expect(screen.getByText(T.stop)).toBeTruthy();
    // back to the slow rhythm
    const after = mocked.fetchActiveEmpSession.mock.calls.length;
    await advance(6_000);
    expect(mocked.fetchActiveEmpSession.mock.calls.length).toBe(after);
  });

  test('a session that vanishes with a reason is explained once', async () => {
    sessionState = { session: session() };
    await mount();
    sessionState = { session: null, lastFailed: failed('not_started') };
    await advance(10_100);
    expect(screen.queryByText(T.accepted)).toBeNull();
    expect(screen.getByText(/Nabíjení se nespustilo · Lidl Brno/)).toBeTruthy();
    expect(screen.getByText(remoteStartErrorMessage({ reason: 'not_started' }, 'cz'))).toBeTruthy();
    // polling has stopped, and nothing re-announces the same failure
    const calls = mocked.fetchActiveEmpSession.mock.calls.length;
    await advance(60_000);
    expect(mocked.fetchActiveEmpSession.mock.calls.length).toBe(calls);
  });

  test('a failure from before the screen was opened is still shown once', async () => {
    sessionState = { session: null, lastFailed: failed('station_busy', { id: 'f-old' }) };
    await mount();
    expect(screen.getByText(T.failedTitle)).toBeTruthy();
    expect(screen.getByText(remoteStartErrorMessage({ reason: 'station_busy' }, 'cz'))).toBeTruthy();
  });

  test('signed out while the banner is up: banner goes away', async () => {
    sessionState = { session: session() };
    await mount();
    sessionState = { session: null, status: 401 };
    await advance(10_100);
    expect(screen.queryByText(T.accepted)).toBeNull();
  });

  test('a failed poll (no network) keeps the banner', async () => {
    sessionState = { session: session() };
    await mount();
    sessionState = { session: null, status: 0 };
    await advance(10_100);
    expect(screen.getByText(T.accepted)).toBeTruthy();
  });
});

describe('starting', () => {
  test('accepted at once: sheet closes, banner shows "accepted"', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: session({ id: 's2', requested_at: iso(0) }) };
      return { ok: true, status: 200, data: { success: true, sessionId: 'hub-1' } } as any;
    });
    await pressStart();
    expect(mocked.empRemoteStart).toHaveBeenCalledWith(STATION.evse_id, { connectorSelected: false });
    expect(screen.queryByText(T.start)).toBeNull();
    expect(screen.getByText(T.accepted)).toBeTruthy();
  });

  test('operator takes its time (202 pending): waiting banner, then accepted', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: session({ id: 's3', session_status: 'pending', hubject_session_id: null, requested_at: iso(0) }) };
      return { ok: true, status: 202, data: { success: true, pending: true, sessionId: null } } as any;
    });
    await pressStart();
    expect(screen.queryByText(T.start)).toBeNull();
    expect(screen.getByText(T.pending)).toBeTruthy();
    expect(screen.queryByText(T.stop)).toBeNull();
    await advance(30_000);
    expect(screen.getByText(T.pending)).toBeTruthy();
    sessionState = { session: session({ id: 's3' }) };
    await advance(3_100);
    expect(screen.getByText(T.accepted)).toBeTruthy();
  });

  test('202 pending, then the operator refuses: reason appears as a notice', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: session({ id: 's4', session_status: 'pending', hubject_session_id: null }) };
      return { ok: true, status: 202, data: { success: true, pending: true, sessionId: null } } as any;
    });
    await pressStart();
    expect(screen.getByText(T.pending)).toBeTruthy();
    sessionState = { session: null, lastFailed: failed('no_ev_connected', { id: 's4' }) };
    await advance(3_100);
    expect(screen.queryByText(T.pending)).toBeNull();
    expect(screen.getByText(T.failedTitle)).toBeTruthy();
    expect(screen.getByText(remoteStartErrorMessage({ reason: 'no_ev_connected' }, 'cz'))).toBeTruthy();
  });

  test('202 pending and the refusal is already there at the first look', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: null, lastFailed: failed('station_out_of_service', { id: 's5' }) };
      return { ok: true, status: 202, data: { success: true, pending: true, sessionId: null } } as any;
    });
    await pressStart();
    expect(screen.getByText(T.failedTitle)).toBeTruthy();
    expect(screen.getByText(remoteStartErrorMessage({ reason: 'station_out_of_service' }, 'cz'))).toBeTruthy();
    // nothing left to wait for
    const calls = mocked.fetchActiveEmpSession.mock.calls.length;
    await advance(30_000);
    expect(mocked.fetchActiveEmpSession.mock.calls.length).toBe(calls);
  });

  test('202 pending but our server cannot be reached: keeps looking, then says "no connection" (not "did not start")', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: null, status: 0 };
      return { ok: true, status: 202, data: { success: true, pending: true, sessionId: null } } as any;
    });
    await pressStart();
    const calls = mocked.fetchActiveEmpSession.mock.calls.length;
    await advance(9_500);
    expect(mocked.fetchActiveEmpSession.mock.calls.length).toBeGreaterThanOrEqual(calls + 3);
    expect(screen.queryByText(remoteStartErrorMessage(undefined, 'cz', 0))).toBeNull();
    await advance(95_000);
    expect(screen.getByText(remoteStartErrorMessage(undefined, 'cz', 0))).toBeTruthy();
    expect(screen.queryByText(T.failedTitle)).toBeNull();
    const end = mocked.fetchActiveEmpSession.mock.calls.length;
    await advance(30_000);
    expect(mocked.fetchActiveEmpSession.mock.calls.length).toBe(end);
  });

  test('202 pending and the server knows neither a session nor a failure: after 100 s "no answer"', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: null };
      return { ok: true, status: 202, data: { success: true, pending: true, sessionId: null } } as any;
    });
    await pressStart();
    await advance(60_000);
    expect(screen.queryByText(T.failedTitle)).toBeNull();
    await advance(45_000);
    expect(screen.getByText(T.failedTitle)).toBeTruthy();
    expect(screen.getByText(remoteStartErrorMessage({ reason: 'no_answer' }, 'cz'))).toBeTruthy();
  });

  test('202 pending, unreadable at first, then the session shows up', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: null, status: 0 };
      return { ok: true, status: 202, data: { success: true, pending: true, sessionId: null } } as any;
    });
    await pressStart();
    sessionState = { session: session({ id: 's6' }) };
    await advance(3_100);
    expect(screen.getByText(T.accepted)).toBeTruthy();
    expect(screen.queryByText(T.failedTitle)).toBeNull();
    await advance(120_000);
    expect(screen.queryByText(T.failedTitle)).toBeNull();
  });

  test('refused at once: reason in the sheet, sheet stays, not repeated as a notice', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: null, lastFailed: failed('station_busy', { id: 's7' }) };
      return { ok: false, status: 502, data: { success: false, reason: 'station_busy', hubject_code: '602' } } as any;
    });
    await pressStart();
    expect(screen.getByText(T.start)).toBeTruthy();
    expect(screen.getByText(remoteStartErrorMessage({ reason: 'station_busy' }, 'cz'))).toBeTruthy();
    expect(screen.queryByText(T.failedTitle)).toBeNull();
  });

  test('every refusal reason of the server has its own text', async () => {
    const reasons = [
      'emp_not_activated', 'no_ev_connected', 'station_busy', 'station_out_of_service', 'station_unreachable',
      'station_unknown', 'no_answer', 'not_started', 'expired', 'charger_error', 'service_unavailable',
    ];
    for (const language of ['cz', 'en', 'de', 'pl', 'hr'] as const) {
      const generic = remoteStartErrorMessage({ reason: 'operator_rejected' }, language);
      const texts = reasons.map((reason) => remoteStartErrorMessage({ reason }, language));
      for (const text of texts) {
        expect(typeof text).toBe('string');
        expect(text.length).toBeGreaterThan(10);
        expect(text).not.toBe(generic);
      }
      expect(new Set(texts).size).toBe(texts.length);
      expect(remoteStartErrorMessage({ reason: 'hubject_rejected', hubject_code: '999' }, language)).toContain('999');
      expect(remoteStartErrorMessage(undefined, language, 0)).not.toBe(generic);
      expect(remoteStartErrorMessage({}, language, 500)).toBe(remoteStartErrorMessage({ reason: 'service_unavailable' }, language));
    }
  });

  test('our own request got no answer, but the start went through: sheet closes, banner appears', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: session({ id: 's8', session_status: 'pending', hubject_session_id: null }) };
      return { ok: false, status: 0, data: { error: 'Network error' } } as any;
    });
    await pressStart();
    expect(screen.queryByText(T.start)).toBeNull();
    expect(screen.getByText(T.pending)).toBeTruthy();
  });

  test('our own request got no answer and nothing started: "no connection", not "operator rejected"', async () => {
    await mount();
    mocked.empRemoteStart.mockResolvedValue({ ok: false, status: 0, data: { error: 'Network error' } } as any);
    await pressStart();
    expect(screen.getByText(T.start)).toBeTruthy();
    expect(screen.getByText(remoteStartErrorMessage(undefined, 'cz', 0))).toBeTruthy();
    expect(screen.queryByText(remoteStartErrorMessage({ reason: 'operator_rejected' }, 'cz'))).toBeNull();
  });

  test('not signed in: sheet closes and a sign-in prompt appears', async () => {
    await mount();
    mocked.empRemoteStart.mockResolvedValue({ ok: false, status: 401, data: { error: 'Not authenticated' } } as any);
    await pressStart();
    expect(screen.queryByText(T.start)).toBeNull();
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = (Alert.alert as jest.Mock).mock.calls[0];
    expect(title).toBe('Přihlášení');
    expect(message).toMatch(/přihlaste/);
    buttons[1].onPress();
    expect(router.push).toHaveBeenCalledWith('/(auth)/login');
  });

  test('a session is already open (409): sheet closes, banner with stop button and what to do', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: session({ id: 's9' }) };
      return { ok: false, status: 409, data: { error: 'You already have an active roaming session' } } as any;
    });
    await pressStart();
    expect(screen.getByText(T.alreadyActive)).toBeTruthy();
    expect(screen.getByText(T.accepted)).toBeTruthy();
    expect(screen.getByText(T.stop)).toBeTruthy();
    // the sheet is gone, so its start button is too
    expect(screen.queryByText(T.start)).toBeNull();
  });

  test('a charge that already runs blocks a new start (409): same guidance on the active banner', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: session({ id: 's9', session_status: 'active', started_at: iso(-8 * 60_000) }) };
      return { ok: false, status: 409, data: { error: 'You already have an active roaming session' } } as any;
    });
    await pressStart();
    expect(screen.getByText(T.alreadyActive)).toBeTruthy();
    expect(screen.getByText(T.active)).toBeTruthy();
    expect(screen.getByText(T.stop)).toBeTruthy();
    expect(screen.queryByText(T.start)).toBeNull();
  });

  test('an earlier start is still waiting for the operator (409): says to wait, no stop button', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = {
        session: session({ id: 's9', session_status: 'pending', hubject_session_id: null, authorized_at: null, requested_at: iso(0) }),
      };
      return { ok: false, status: 409, data: { error: 'You already have an active roaming session' } } as any;
    });
    await pressStart();
    expect(screen.getByText(T.startStillPending)).toBeTruthy();
    expect(screen.getByText(T.pending)).toBeTruthy();
    expect(screen.queryByText(T.stop)).toBeNull();
    expect(screen.queryByText(T.start)).toBeNull();
    expect(screen.queryByText(T.alreadyActive)).toBeNull();
  });

  test('409 but the blocking session has closed meanwhile: sheet stays and asks for another tap', async () => {
    await mount();
    mocked.empRemoteStart.mockResolvedValue({ ok: false, status: 409, data: { error: 'You already have an active roaming session' } } as any);
    await pressStart();
    expect(screen.getByText(T.tryAgainNow)).toBeTruthy();
    expect(screen.getByText(T.start)).toBeTruthy();
    expect(screen.queryByText(T.alreadyActive)).toBeNull();
  });

  test('409 and the session cannot be read: sheet stays with the explanation', async () => {
    await mount();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: null, status: 0 };
      return { ok: false, status: 409, data: { error: 'You already have an active roaming session' } } as any;
    });
    await pressStart();
    expect(screen.getByText(T.alreadyActive)).toBeTruthy();
    expect(screen.getByText(T.start)).toBeTruthy();
  });

  test('credit too low / unpaid charge (402)', async () => {
    await mount();
    mocked.empRemoteStart.mockResolvedValueOnce({ ok: false, status: 402, data: { success: false, min_balance_czk: 500, balance_czk: 120 } } as any);
    await pressStart();
    expect(screen.getByText(/alespoň 500 Kč \(máte 120 Kč\)/)).toBeTruthy();
    mocked.empRemoteStart.mockResolvedValueOnce({ ok: false, status: 402, data: { success: false, reason: 'outstanding_debt', debt_czk: 37.5 } } as any);
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(screen.getByText(/zbývá doplatit 37,50 Kč/)).toBeTruthy();
  });

  test('double tap sends one start', async () => {
    await mount();
    let release: (v: any) => void = () => {};
    mocked.empRemoteStart.mockImplementation(() => new Promise((resolve) => { release = resolve; }) as any);
    fireEvent.press(screen.getByText('Lidl Brno'));
    await flush();
    const button = screen.getByText(T.start);
    fireEvent.press(button);
    fireEvent.press(button);
    await flush();
    expect(mocked.empRemoteStart).toHaveBeenCalledTimes(1);
    await act(async () => { release({ ok: false, status: 502, data: { success: false, reason: 'station_busy' } }); });
    await flush();
  });
});

describe('stopping', () => {
  async function mountWithSession(over: Record<string, unknown> = {}) {
    sessionState = { session: session(over) };
    await mount();
    expect(screen.getByText(T.stop)).toBeTruthy();
  }
  async function pressStop() {
    fireEvent.press(screen.getByText(T.stop));
    await flush();
  }

  test('confirmed: banner gone, nothing else to say, history reloads', async () => {
    await mountWithSession();
    mocked.empRemoteStop.mockImplementation(async () => {
      sessionState = { session: null };
      return { ok: true, status: 200, data: { success: true, stop_confirmed: true, hubject_code: null } } as any;
    });
    const history = mocked.fetchEmpSessions.mock.calls.length;
    await pressStop();
    expect(mocked.empRemoteStop).toHaveBeenCalledWith('hub-1');
    expect(screen.queryByText(T.accepted)).toBeNull();
    expect(screen.queryByText(T.stopNotConfirmed)).toBeNull();
    expect(screen.queryByText(T.stopFailed)).toBeNull();
    await advance(4_100);
    expect(mocked.fetchEmpSessions.mock.calls.length).toBeGreaterThan(history);
  });

  test('closed, but the operator no longer knows the session: says to check the car', async () => {
    await mountWithSession();
    mocked.empRemoteStop.mockImplementation(async () => {
      sessionState = { session: null };
      return { ok: true, status: 200, data: { success: true, stop_confirmed: false, hubject_code: '400' } } as any;
    });
    await pressStop();
    expect(screen.queryByText(T.accepted)).toBeNull();
    expect(screen.getByText(T.stopNotConfirmed)).toBeTruthy();
  });

  test('sent, answer outstanding (202): banner stays with a note, disappears when the stop went through', async () => {
    await mountWithSession();
    mocked.empRemoteStop.mockResolvedValue({ ok: true, status: 202, data: { success: true, pending: true } } as any);
    await pressStop();
    expect(screen.getByText(T.accepted)).toBeTruthy();
    expect(screen.getByText(T.stopPending)).toBeTruthy();
    sessionState = { session: null };
    await advance(10_100);
    expect(screen.queryByText(T.accepted)).toBeNull();
  });

  test('did not reach the station (502): error, banner stays, can be tried again', async () => {
    await mountWithSession();
    mocked.empRemoteStop.mockResolvedValue({ ok: false, status: 502, data: { success: false, reason: 'stop_not_delivered', hubject_code: '310' } } as any);
    await pressStop();
    expect(screen.getByText(T.stopFailed)).toBeTruthy();
    expect(screen.getByText(T.accepted)).toBeTruthy();
    expect(screen.getByText(T.stop)).toBeTruthy();
  });

  test('our own request got no answer: error, banner stays', async () => {
    await mountWithSession();
    mocked.empRemoteStop.mockResolvedValue({ ok: false, status: 0, data: { error: 'Network error' } } as any);
    await pressStop();
    expect(screen.getByText(T.stopFailed)).toBeTruthy();
    expect(screen.getByText(T.accepted)).toBeTruthy();
  });

  test('start still being processed (409): says so, banner stays', async () => {
    await mountWithSession();
    mocked.empRemoteStop.mockResolvedValue({ ok: false, status: 409, data: { success: false, reason: 'start_pending' } } as any);
    await pressStop();
    expect(screen.getByText(T.startStillPending)).toBeTruthy();
    expect(screen.getByText(T.accepted)).toBeTruthy();
  });

  test('already over on the server (404): banner goes away quietly', async () => {
    await mountWithSession();
    mocked.empRemoteStop.mockImplementation(async () => {
      sessionState = { session: null };
      return { ok: false, status: 404, data: { error: 'No active roaming session' } } as any;
    });
    await pressStop();
    expect(screen.queryByText(T.accepted)).toBeNull();
    expect(screen.queryByText(T.stopFailed)).toBeNull();
  });

  test('login expired (401): sign-in prompt', async () => {
    await mountWithSession();
    mocked.empRemoteStop.mockResolvedValue({ ok: false, status: 401, data: { error: 'Not authenticated' } } as any);
    await pressStop();
    expect(Alert.alert).toHaveBeenCalledTimes(1);
  });

  test('double tap sends one stop', async () => {
    await mountWithSession();
    let release: (v: any) => void = () => {};
    mocked.empRemoteStop.mockImplementation(() => new Promise((resolve) => { release = resolve; }) as any);
    fireEvent.press(screen.getByText(T.stop));
    await flush();
    // while the request runs the button shows a spinner instead of its label
    expect(screen.queryByText(T.stop)).toBeNull();
    expect(mocked.empRemoteStop).toHaveBeenCalledTimes(1);
    await act(async () => { release({ ok: true, status: 200, data: { success: true, stop_confirmed: true } }); });
    await flush();
  });

  test('a notice can be closed with its ✕', async () => {
    await mountWithSession();
    mocked.empRemoteStop.mockResolvedValue({ ok: false, status: 502, data: { success: false, reason: 'stop_not_delivered' } } as any);
    await pressStop();
    expect(screen.getByText(T.stopFailed)).toBeTruthy();
    fireEvent.press(screen.getByText('icon:close'));
    await flush();
    expect(screen.queryByText(T.stopFailed)).toBeNull();
    expect(screen.getByText(T.accepted)).toBeTruthy();
  });

  test('a notice can be dismissed and a new start clears it', async () => {
    await mountWithSession();
    mocked.empRemoteStop.mockImplementation(async () => {
      sessionState = { session: null };
      return { ok: true, status: 200, data: { success: true, stop_confirmed: false, hubject_code: '400' } } as any;
    });
    await pressStop();
    expect(screen.getByText(T.stopNotConfirmed)).toBeTruthy();
    mocked.empRemoteStart.mockImplementation(async () => {
      sessionState = { session: session({ id: 's10' }) };
      return { ok: true, status: 200, data: { success: true, sessionId: 'hub-2' } } as any;
    });
    await pressStart();
    expect(screen.queryByText(T.stopNotConfirmed)).toBeNull();
    expect(screen.getByText(T.accepted)).toBeTruthy();
  });
});

describe('housekeeping', () => {
  test('all five languages render the banner states and hints', async () => {
    for (const language of ['cz', 'en', 'de', 'pl', 'hr']) {
      mockLanguage = language;
      for (const state of [
        session({ session_status: 'pending', hubject_session_id: null }),
        session(),
        session({ requested_at: iso(-5 * 60_000), connector_status: 'Available' }),
        session({ session_status: 'active' }),
      ]) {
        sessionState = { session: state };
        const utils = await mount();
        // station card + banner title
        expect(screen.getAllByText('Lidl Brno').length).toBe(2);
        expect(JSON.stringify(utils.toJSON())).not.toMatch(/undefined|\[object Object\]/);
        utils.unmount();
      }
    }
  });

  test('leaving the screen stops the polling', async () => {
    sessionState = { session: session() };
    const utils = await mount();
    utils.unmount();
    const calls = mocked.fetchActiveEmpSession.mock.calls.length;
    await advance(60_000);
    expect(mocked.fetchActiveEmpSession.mock.calls.length).toBe(calls);
  });
});

describe('the station list and the position', () => {
  const NEARBY: any = { ...STATION, evse_id: 'CZ*PRE*E1R5082*2', name: 'EuroOil Brno' };
  const granted = () => loc.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as any);
  /** A position request that stays open until the test settles it. */
  const openFix = () => {
    let settle!: (v: any) => void;
    let refuse!: (e: any) => void;
    loc.getCurrentPositionAsync.mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          settle = resolve;
          refuse = reject;
        }) as any
    );
    return {
      arrive: async (latitude: number, longitude: number) => {
        await act(async () => {
          settle({ coords: { latitude, longitude } });
        });
        await flush();
      },
      fail: async () => {
        await act(async () => {
          refuse(new Error('Current location is unavailable'));
        });
        await flush();
      },
    };
  };
  /** Nearby station if a position was sent, the general list otherwise. */
  const byPosition = () =>
    mocked.fetchEmpStations.mockImplementation(
      async (p: any) => ({ ok: true, status: 200, data: { success: true, stations: [p?.lat != null ? NEARBY : STATION] } }) as any
    );
  const NEAR_BRNO = { lat: 49.23, lng: 16.62, radius_km: 50, groupByLocation: true };

  test('no fix: the running session and its stop button are there at once, the list follows after 5 s', async () => {
    granted();
    openFix();
    byPosition();
    sessionState = { session: session({ station_name: 'EuroOil Brno Lesná' }) };
    await mount();
    expect(screen.getByText('EuroOil Brno Lesná')).toBeTruthy();
    expect(screen.getByText(T.accepted)).toBeTruthy();
    expect(screen.getByText(T.stop)).toBeTruthy();
    expect(mocked.fetchEmpStations).not.toHaveBeenCalled();
    expect(screen.queryByText('Lidl Brno')).toBeNull();
    await advance(4_900);
    expect(mocked.fetchEmpStations).not.toHaveBeenCalled();
    await advance(200);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(1);
    expect(mocked.fetchEmpStations.mock.calls[0][0]).toEqual({ groupByLocation: true });
    expect(screen.getByText('Lidl Brno')).toBeTruthy();
    expect(screen.getByText(T.stop)).toBeTruthy();
  });

  test('no fix: the stop button works while the list is still waiting', async () => {
    granted();
    openFix();
    sessionState = { session: session() };
    mocked.empRemoteStop.mockImplementation(async () => {
      sessionState = { session: null };
      return { ok: true, status: 200, data: { success: true, stop_confirmed: true } } as any;
    });
    await mount();
    expect(mocked.fetchEmpStations).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText(T.stop));
    await flush();
    // the screen asks before it stops — confirm the way the customer would
    const buttons = ((Alert.alert as jest.Mock).mock.calls.at(-1)?.[2] ?? []) as any[];
    const confirm = buttons.find((b) => b.style === 'destructive') ?? buttons.at(-1);
    if (confirm?.onPress) {
      await act(async () => {
        await confirm.onPress();
      });
      await flush();
    }
    expect(mocked.empRemoteStop).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(T.stop)).toBeNull();
    expect(mocked.fetchEmpStations).not.toHaveBeenCalled();
  });

  test('a position the phone already has is used without asking for a new one', async () => {
    granted();
    byPosition();
    loc.getLastKnownPositionAsync.mockResolvedValue({ coords: { latitude: 49.23, longitude: 16.62 } } as any);
    await mount();
    expect(loc.getLastKnownPositionAsync).toHaveBeenCalledWith({ maxAge: 15 * 60_000 });
    expect(loc.getCurrentPositionAsync).not.toHaveBeenCalled();
    expect(mocked.fetchEmpStations.mock.calls[0][0]).toEqual(NEAR_BRNO);
    expect(screen.getByText('EuroOil Brno')).toBeTruthy();
  });

  test('a fix that comes within 5 s is waited for, and the list is loaded once', async () => {
    granted();
    const fix = openFix();
    byPosition();
    await mount();
    await advance(2_000);
    expect(mocked.fetchEmpStations).not.toHaveBeenCalled();
    await fix.arrive(49.23, 16.62);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(1);
    expect(mocked.fetchEmpStations.mock.calls[0][0]).toEqual(NEAR_BRNO);
    expect(screen.getByText('EuroOil Brno')).toBeTruthy();
    await advance(20_000);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(1);
  });

  test('a late fix replaces the general list with the nearby one', async () => {
    granted();
    const fix = openFix();
    byPosition();
    await mount();
    await advance(5_100);
    expect(screen.getByText('Lidl Brno')).toBeTruthy();
    await fix.arrive(49.23, 16.62);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(2);
    expect(mocked.fetchEmpStations.mock.calls[1][0]).toEqual(NEAR_BRNO);
    expect(screen.getByText('EuroOil Brno')).toBeTruthy();
    expect(screen.queryByText('Lidl Brno')).toBeNull();
  });

  test('a late fix whose reload fails keeps the list and shows no error', async () => {
    granted();
    const fix = openFix();
    await mount();
    await advance(5_100);
    expect(screen.getByText('Lidl Brno')).toBeTruthy();
    mocked.fetchEmpStations.mockResolvedValue({ ok: false, status: 0, data: {} } as any);
    await fix.arrive(49.23, 16.62);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Lidl Brno')).toBeTruthy();
    expect(screen.queryByText(/Nepodařilo se načíst/)).toBeNull();
  });

  test('no fix in time, but the phone knows where it last was: stations around there, corrected by the late fix', async () => {
    granted();
    const fix = openFix();
    const FAR: any = { ...STATION, evse_id: 'CZ*XXX*E1', name: 'Praha Chodov' };
    mocked.fetchEmpStations.mockImplementation(
      async (p: any) => ({ ok: true, status: 200, data: { success: true, stations: [p?.lat === 50.03 ? FAR : p?.lat != null ? NEARBY : STATION] } }) as any
    );
    // nothing recent enough, but an old position exists
    loc.getLastKnownPositionAsync.mockImplementation(
      async (options?: any) => (options?.maxAge ? null : ({ coords: { latitude: 50.03, longitude: 14.49 } } as any))
    );
    await mount();
    await advance(5_100);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(1);
    expect(mocked.fetchEmpStations.mock.calls[0][0]).toEqual({ lat: 50.03, lng: 14.49, radius_km: 50, groupByLocation: true });
    expect(screen.getByText('Praha Chodov')).toBeTruthy();
    await fix.arrive(49.23, 16.62);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(2);
    expect(mocked.fetchEmpStations.mock.calls[1][0]).toEqual(NEAR_BRNO);
    expect(screen.getByText('EuroOil Brno')).toBeTruthy();
    expect(screen.queryByText('Praha Chodov')).toBeNull();
  });

  test('no fix at all and an old position: the list around the old position stays', async () => {
    granted();
    const fix = openFix();
    loc.getLastKnownPositionAsync.mockImplementation(
      async (options?: any) => (options?.maxAge ? null : ({ coords: { latitude: 50.03, longitude: 14.49 } } as any))
    );
    await mount();
    await advance(5_100);
    await fix.fail();
    await advance(60_000);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(1);
    expect(mocked.fetchEmpStations.mock.calls[0][0]).toEqual({ lat: 50.03, lng: 14.49, radius_km: 50, groupByLocation: true });
    expect(screen.getByText('Lidl Brno')).toBeTruthy();
  });

  test('the phone cannot give a position: general list at once', async () => {
    granted();
    const fix = openFix();
    await mount();
    await fix.fail();
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(1);
    expect(mocked.fetchEmpStations.mock.calls[0][0]).toEqual({ groupByLocation: true });
    expect(screen.getByText('Lidl Brno')).toBeTruthy();
    await advance(20_000);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(1);
  });

  test('the permission question itself fails: general list', async () => {
    loc.requestForegroundPermissionsAsync.mockRejectedValue(new Error('no activity'));
    await mount();
    expect(mocked.fetchEmpStations.mock.calls[0][0]).toEqual({ groupByLocation: true });
    expect(screen.getByText('Lidl Brno')).toBeTruthy();
  });

  test('no answer for the list: one more try, then says so; the session banner is there all along', async () => {
    mocked.fetchEmpStations.mockResolvedValue({ ok: false, status: 0, data: {} } as any);
    sessionState = { session: session() };
    await mount();
    expect(screen.getByText(T.stop)).toBeTruthy();
    expect(screen.queryByText(/Nepodařilo se načíst/)).toBeNull();
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(1);
    await advance(5_100);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/Nepodařilo se načíst/)).toBeTruthy();
    expect(screen.queryByText(/Načteno 0 stanic/)).toBeNull();
    expect(screen.getByText(T.stop)).toBeTruthy();
    await advance(60_000);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(2);
  });

  test('the list is busy (503): asked again after 5 s and shown, nothing is said about it', async () => {
    mocked.fetchEmpStations
      .mockResolvedValueOnce({ ok: false, status: 503, data: { error: 'busy' } } as any)
      .mockResolvedValue({ ok: true, status: 200, data: { success: true, stations: [STATION] } } as any);
    await mount();
    expect(screen.queryByText('Lidl Brno')).toBeNull();
    expect(screen.queryByText(/Nepodařilo se načíst/)).toBeNull();
    await advance(4_900);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(1);
    await advance(200);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Lidl Brno')).toBeTruthy();
    expect(screen.queryByText(/Nepodařilo se načíst/)).toBeNull();
  });

  test('too many requests (429), then busy, then fine: third try shows the list', async () => {
    mocked.fetchEmpStations
      .mockResolvedValueOnce({ ok: false, status: 429, data: {} } as any)
      .mockResolvedValueOnce({ ok: false, status: 503, data: {} } as any)
      .mockResolvedValue({ ok: true, status: 200, data: { success: true, stations: [STATION] } } as any);
    await mount();
    await advance(5_100);
    await advance(5_100);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(3);
    expect(screen.getByText('Lidl Brno')).toBeTruthy();
  });

  test('busy three times: says so and stops asking', async () => {
    mocked.fetchEmpStations.mockResolvedValue({ ok: false, status: 503, data: {} } as any);
    await mount();
    await advance(5_100);
    expect(screen.queryByText(/Nepodařilo se načíst/)).toBeNull();
    await advance(5_100);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(3);
    expect(screen.getByText(/Nepodařilo se načíst/)).toBeTruthy();
    await advance(60_000);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(3);
  });

  test('a refusal that asking again will not change (400): said at once', async () => {
    mocked.fetchEmpStations.mockResolvedValue({ ok: false, status: 400, data: { error: 'bad filter' } } as any);
    await mount();
    expect(screen.getByText(/Nepodařilo se načíst/)).toBeTruthy();
    await advance(60_000);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(1);
  });

  test('leaving the screen while the list waits for its next try: no further request', async () => {
    mocked.fetchEmpStations.mockResolvedValue({ ok: false, status: 503, data: {} } as any);
    const utils = await mount();
    utils.unmount();
    await advance(30_000);
    expect(mocked.fetchEmpStations).toHaveBeenCalledTimes(1);
  });

  test('leaving the screen while the position is outstanding: nothing is loaded afterwards', async () => {
    granted();
    const fix = openFix();
    const utils = await mount();
    utils.unmount();
    await advance(6_000);
    await fix.arrive(49.23, 16.62);
    expect(mocked.fetchEmpStations).not.toHaveBeenCalled();
  });
});

describe('choosing the charge point at a site with several', () => {
  const evse = (id: string, plug: string, status = 'Available') => ({
    evse_id: id, plugs: [plug], power_kw: 50, power_type: 'DC', current_status: status,
  });
  const SITE_A: any = {
    ...STATION, evse_id: 'CZ*AAA*E1', name: 'Site A', evse_count: 2,
    evses: [evse('CZ*AAA*E1', 'CHAdeMO'), evse('CZ*AAA*E2', 'CCS')],
  };
  const SITE_B: any = {
    ...STATION, evse_id: 'CZ*BBB*E1', name: 'Site B', evse_count: 2,
    evses: [evse('CZ*BBB*E1', 'CHAdeMO'), evse('CZ*BBB*E2', 'CCS')],
  };
  const twoSites = () =>
    mocked.fetchEmpStations.mockResolvedValue({ ok: true, status: 200, data: { success: true, stations: [SITE_A, SITE_B] } } as any);
  const open = async (name: string) => {
    fireEvent.press(screen.getByText(name));
    await flush();
  };
  const closeWithBackButton = async () => {
    const { Modal } = require('react-native');
    const sheet = screen.UNSAFE_getAllByType(Modal).find((m: any) => m.props.visible);
    await act(async () => { sheet!.props.onRequestClose(); });
    await flush();
  };

  test('start without a choice asks for one and sends nothing', async () => {
    twoSites();
    await mount();
    await open('Site A');
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(mocked.empRemoteStart).not.toHaveBeenCalled();
    expect(screen.getByText(/Vyberte konektor/)).toBeTruthy();
  });

  test('the chosen charge point is the one that is started', async () => {
    twoSites();
    mocked.empRemoteStart.mockResolvedValue({ ok: true, status: 200, data: { success: true } } as any);
    await mount();
    await open('Site A');
    fireEvent.press(screen.getByText('#E2'));
    await flush();
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(mocked.empRemoteStart).toHaveBeenCalledTimes(1);
    expect(mocked.empRemoteStart).toHaveBeenCalledWith('CZ*AAA*E2', { connectorSelected: true });
  });

  test('a choice does not carry over to the next site: sheet closed with the back button', async () => {
    twoSites();
    await mount();
    await open('Site A');
    fireEvent.press(screen.getByText('#E2'));
    await flush();
    await closeWithBackButton();
    await open('Site B');
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(mocked.empRemoteStart).not.toHaveBeenCalled();
    expect(screen.getByText(/Vyberte konektor/)).toBeTruthy();
  });

  test('a choice does not carry over to the next site: after a start', async () => {
    twoSites();
    mocked.empRemoteStart.mockResolvedValue({ ok: true, status: 200, data: { success: true } } as any);
    await mount();
    await open('Site A');
    fireEvent.press(screen.getByText('#E2'));
    await flush();
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(mocked.empRemoteStart).toHaveBeenCalledWith('CZ*AAA*E2', { connectorSelected: true });
    mocked.empRemoteStart.mockClear();
    // that session is over (or never showed up); the next site is opened
    await open('Site B');
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(mocked.empRemoteStart).not.toHaveBeenCalled();
    expect(screen.getByText(/Vyberte konektor/)).toBeTruthy();
  });

  test('a choice does not carry over to the next site: start refused because not signed in', async () => {
    twoSites();
    mocked.empRemoteStart.mockResolvedValue({ ok: false, status: 401, data: { error: 'Unauthorized' } } as any);
    await mount();
    await open('Site A');
    fireEvent.press(screen.getByText('#E2'));
    await flush();
    fireEvent.press(screen.getByText(T.start));
    await flush();
    mocked.empRemoteStart.mockClear();
    await open('Site B');
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(mocked.empRemoteStart).not.toHaveBeenCalled();
  });

  test('cancel clears the choice as well', async () => {
    twoSites();
    await mount();
    await open('Site A');
    fireEvent.press(screen.getByText('#E2'));
    await flush();
    fireEvent.press(screen.getByText('Zrušit'));
    await flush();
    expect(router.back).not.toHaveBeenCalled();
    await open('Site A');
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(mocked.empRemoteStart).not.toHaveBeenCalled();
    expect(screen.getByText(/Vyberte konektor/)).toBeTruthy();
  });
});

describe('sites that are not reported as free', () => {
  const busy = (status: string): any => ({ ...STATION, status });

  test.each(['occupied', 'unknown'])('a site reported as %s can be opened and started', async (status) => {
    mocked.fetchEmpStations.mockResolvedValue({ ok: true, status: 200, data: { success: true, stations: [busy(status)] } } as any);
    mocked.empRemoteStart.mockResolvedValue({ ok: true, status: 200, data: { success: true } } as any);
    await mount();
    expect(screen.getByText(/Není hlášena jako volná/)).toBeTruthy();
    expect(screen.queryByText('Klepněte pro nabíjení')).toBeNull();
    await pressStart();
    expect(mocked.empRemoteStart).toHaveBeenCalledWith(STATION.evse_id, { connectorSelected: false });
  });

  test('a free site keeps its hint', async () => {
    await mount();
    expect(screen.getByText('Klepněte pro nabíjení')).toBeTruthy();
    expect(screen.queryByText(/Není hlášena jako volná/)).toBeNull();
  });

  test('while a session of ours is open no site can be opened, free or not', async () => {
    mocked.fetchEmpStations.mockResolvedValue({ ok: true, status: 200, data: { success: true, stations: [busy('occupied')] } } as any);
    sessionState = { session: session({ evse_id: 'CZ*XXX*E9', station_name: 'Elsewhere' }) };
    await mount();
    expect(screen.queryByText(/Není hlášena jako volná/)).toBeNull();
    fireEvent.press(screen.getByText('Lidl Brno'));
    await flush();
    expect(screen.queryByText(T.start)).toBeNull();
  });
});

describe('a site handed over by the map', () => {
  const evse = (id: string, plug: string, status = 'Available') => ({
    evse_id: id, plugs: [plug], power_kw: 150, power_type: 'DC', current_status: status,
  });
  const HUB: any = {
    ...STATION, evse_id: 'CZ*HUB*E1', name: 'Big Hub', operator: 'Hub Operator', status: 'occupied', evse_count: 4,
    evses: [evse('CZ*HUB*E1', 'CCS', 'Occupied'), evse('CZ*HUB*E2', 'CCS'), evse('CZ*HUB*E3', 'CCS'), evse('CZ*HUB*E4', 'CHAdeMO')],
  };

  test('its start sheet is open at once — before the list has loaded and although the site is not in it', async () => {
    mocked.fetchEmpStations.mockReturnValue(new Promise(() => {}) as any);
    handOverEmpSite(HUB);
    await mount();
    expect(screen.getByText('Big Hub')).toBeTruthy();
    expect(screen.getByText('Hub Operator')).toBeTruthy();
    for (const n of ['#E1', '#E2', '#E3', '#E4']) expect(screen.getByText(n)).toBeTruthy();
    expect(screen.getByText(T.start)).toBeTruthy();
  });

  test('start needs a choice; the chosen charge point is started', async () => {
    mocked.empRemoteStart.mockResolvedValue({ ok: true, status: 200, data: { success: true } } as any);
    handOverEmpSite(HUB);
    await mount();
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(mocked.empRemoteStart).not.toHaveBeenCalled();
    expect(screen.getByText(/Vyberte konektor/)).toBeTruthy();
    fireEvent.press(screen.getByText('#E3'));
    await flush();
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(mocked.empRemoteStart).toHaveBeenCalledWith('CZ*HUB*E3', { connectorSelected: true });
    // started: the user stays here, with the banner
    expect(router.back).not.toHaveBeenCalled();
    expect(screen.queryByText('Big Hub')).toBeNull();
  });

  test('cancel leads back to the map', async () => {
    handOverEmpSite(HUB);
    await mount();
    fireEvent.press(screen.getByText('Zrušit'));
    await flush();
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Big Hub')).toBeNull();
  });

  test('the back button leads back to the map', async () => {
    const { Modal } = require('react-native');
    handOverEmpSite(HUB);
    await mount();
    const sheet = screen.UNSAFE_getAllByType(Modal).find((m: any) => m.props.visible);
    await act(async () => { sheet!.props.onRequestClose(); });
    await flush();
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  test('nowhere to go back to: the sheet just closes', async () => {
    (router.canGoBack as jest.Mock).mockReturnValue(false);
    handOverEmpSite(HUB);
    await mount();
    fireEvent.press(screen.getByText('Zrušit'));
    await flush();
    expect(router.back).not.toHaveBeenCalled();
    expect(screen.queryByText('Big Hub')).toBeNull();
  });

  test('after backing out, a sheet opened from the list does not lead back to the map', async () => {
    (router.canGoBack as jest.Mock).mockReturnValue(false);
    handOverEmpSite(HUB);
    await mount();
    fireEvent.press(screen.getByText('Zrušit'));
    await flush();
    (router.canGoBack as jest.Mock).mockReturnValue(true);
    fireEvent.press(screen.getByText('Lidl Brno'));
    await flush();
    fireEvent.press(screen.getByText('Zrušit'));
    await flush();
    expect(router.back).not.toHaveBeenCalled();
  });

  test('not signed in: the sheet closes and the sign-in question comes, no way back is taken', async () => {
    mocked.empRemoteStart.mockResolvedValue({ ok: false, status: 401, data: { error: 'Unauthorized' } } as any);
    handOverEmpSite(HUB);
    await mount();
    fireEvent.press(screen.getByText('#E2'));
    await flush();
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(Alert.alert).toHaveBeenCalled();
    expect(router.back).not.toHaveBeenCalled();
    expect(screen.queryByText('Big Hub')).toBeNull();
  });

  test('a session of ours is already open: the start is refused and the banner with the stop button is shown', async () => {
    mocked.empRemoteStart.mockResolvedValue({ ok: false, status: 409, data: { error: 'Active session exists' } } as any);
    sessionState = { session: session() };
    handOverEmpSite(HUB);
    await mount();
    fireEvent.press(screen.getByText('#E2'));
    await flush();
    fireEvent.press(screen.getByText(T.start));
    await flush();
    expect(screen.queryByText('Big Hub')).toBeNull();
    expect(screen.getByText(T.stop)).toBeTruthy();
    expect(screen.getByText(T.alreadyActive)).toBeTruthy();
  });

  test('it is taken once: opening the screen again shows no sheet', async () => {
    handOverEmpSite(HUB);
    const first = await mount();
    first.unmount();
    await mount();
    expect(screen.queryByText('Big Hub')).toBeNull();
    expect(screen.queryByText(T.start)).toBeNull();
  });

  test('a hand-over nobody took within 10 s is void', async () => {
    handOverEmpSite(HUB);
    jest.setSystemTime(NOW + 10_500);
    await mount();
    expect(screen.queryByText('Big Hub')).toBeNull();
  });
});

describe('what a site row says about its plugs', () => {
  test('all plug types of the site are named, the representative first, none twice', async () => {
    const site: any = {
      ...STATION,
      connectors: [{ type: 'CHAdeMO', power_kw: 50 }],
      evse_count: 3,
      evses: [
        { evse_id: 'CZ*LDL*E68', plugs: ['CHAdeMO'], power_kw: 50, power_type: 'DC', current_status: 'Available' },
        { evse_id: 'CZ*LDL*E69', plugs: ['CCS'], power_kw: 50, power_type: 'DC', current_status: 'Available' },
        { evse_id: 'CZ*LDL*E67', plugs: ['Type2'], power_kw: 22, power_type: 'AC', current_status: 'Available' },
      ],
    };
    mocked.fetchEmpStations.mockResolvedValue({ ok: true, status: 200, data: { success: true, stations: [site] } } as any);
    await mount();
    expect(screen.getByText('CHAdeMO, CCS, Type2')).toBeTruthy();
  });

  test('a row without a list of charge points keeps its own plugs', async () => {
    await mount();
    expect(screen.getByText('CCS')).toBeTruthy();
  });
});

describe('the banner names the charge point that was started', () => {
  test('number, plug and power from the site in the list', async () => {
    const site: any = {
      ...STATION, evse_id: 'CZ*LDL*E00000068', evse_count: 3,
      connectors: [{ type: 'CHAdeMO', power_kw: 50 }],
      evses: [
        { evse_id: 'CZ*LDL*E00000068', plugs: ['CHAdeMO'], power_kw: 50, power_type: 'DC', current_status: 'Available' },
        { evse_id: 'CZ*LDL*E00000069', plugs: ['CCS'], power_kw: 50, power_type: 'DC', current_status: 'Occupied' },
        { evse_id: 'CZ*LDL*E00000067', plugs: ['Type2'], power_kw: 22, power_type: 'AC', current_status: 'Available' },
      ],
    };
    mocked.fetchEmpStations.mockResolvedValue({ ok: true, status: 200, data: { success: true, stations: [site] } } as any);
    sessionState = { session: session({ evse_id: 'CZ*LDL*E00000068' }) };
    await mount();
    expect(screen.getByText('#E00000068 · CHAdeMO · 50 kW')).toBeTruthy();
  });

  test('another charge point of the same site', async () => {
    const site: any = {
      ...STATION, evse_id: 'CZ*LDL*E00000068', evse_count: 2,
      evses: [
        { evse_id: 'CZ*LDL*E00000068', plugs: ['CHAdeMO'], power_kw: 50, power_type: 'DC', current_status: 'Available' },
        { evse_id: 'CZ*LDL*E00000067', plugs: ['Type2'], power_kw: 22, power_type: 'AC', current_status: 'Occupied' },
      ],
    };
    mocked.fetchEmpStations.mockResolvedValue({ ok: true, status: 200, data: { success: true, stations: [site] } } as any);
    sessionState = { session: session({ evse_id: 'CZ*LDL*E00000067' }) };
    await mount();
    expect(screen.getByText('#E00000067 · Type 2 · 22 kW')).toBeTruthy();
  });

  test('a site row without a list of charge points: its own plug and power', async () => {
    sessionState = { session: session() };
    await mount();
    expect(screen.getByText('#E00000290 · CCS · 50 kW')).toBeTruthy();
  });

  test('a charge point that is not in the list: the number alone', async () => {
    sessionState = { session: session({ evse_id: 'CZ*PRE*E1R5082*2', station_name: 'EuroOil Brno Lesná' }) };
    await mount();
    expect(screen.getByText('#2')).toBeTruthy();
  });

  test('before the list has loaded: the number alone, the stop button is there', async () => {
    mocked.fetchEmpStations.mockReturnValue(new Promise(() => {}) as any);
    sessionState = { session: session() };
    await mount();
    expect(screen.getByText('#E00000290')).toBeTruthy();
    expect(screen.getByText(T.stop)).toBeTruthy();
  });
});

describe('what the customer is told when an accepted start never began', () => {
  test.each([
    ['cz', /zvolili konektor, do kterého je auto připojené/],
    ['en', /chose the connector your car is on/],
    ['de', /den Anschluss gewählt haben, an dem Ihr Fahrzeug hängt/],
    ['pl', /wybrano złącze, do którego podłączony jest pojazd/],
    ['hr', /odabrali priključak na koji je vozilo spojeno/],
  ])('%s: the hint names the connector choice', (language, expected) => {
    const text = remoteStartErrorMessage({ reason: 'not_started' } as any, language as any, 502);
    expect(text).toMatch(expected as RegExp);
  });
});

