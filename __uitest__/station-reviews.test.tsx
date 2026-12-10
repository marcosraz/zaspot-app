/**
 * Reporting a review (app/station-reviews/[chargePointId].tsx).
 *
 * The screen is the real file. Replaced are the native pieces, the storage
 * (kept in memory here) and the API functions, which answer the way the web
 * routes do. The last block checks the request itself: the path, and that a
 * session token goes along only when there is one.
 */
import React from 'react';
import { Alert } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';

const mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => (k in mockStore ? mockStore[k] : null)),
    setItem: jest.fn(async (k: string, v: string) => {
      mockStore[k] = v;
    }),
  },
}));
const mockStationId = '6f0c1b7e-1111-4222-8333-444455556666';
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ chargePointId: mockStationId }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({ colors: new Proxy({}, { get: () => '#111111' }) }),
}));
let mockLanguage = 'cz';
jest.mock('../context/LanguageContext', () => ({
  useLanguage: () => ({ language: mockLanguage }),
}));
jest.mock('../lib/api', () => ({ apiFetch: jest.fn(), getStoredAuth: jest.fn() }));
jest.mock('../lib/v2Features', () => ({
  fetchStationReviews: jest.fn(),
  fetchStationPhotos: jest.fn(),
  submitReview: jest.fn(),
  reportReview: jest.fn(),
}));

import StationReviewsScreen from '../app/station-reviews/[chargePointId]';
import * as v2 from '../lib/v2Features';
import * as api from '../lib/api';

const mocked = v2 as jest.Mocked<typeof v2>;
const mockedApi = api as jest.Mocked<typeof api>;

const GOOD = 'Rychlé nabíjení, vše fungovalo';
const BAD = 'Text, který sem nepatří';
const REVIEWS = [
  { id: 'r-1', user_name: 'Jana', rating: 5, comment: GOOD, created_at: '2026-11-02T10:00:00Z', status: 'approved' },
  { id: 'r-2', user_name: 'Petr', rating: 1, comment: BAD, created_at: '2026-11-03T10:00:00Z', status: 'approved' },
];

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of Object.keys(mockStore)) delete mockStore[k];
  mockLanguage = 'cz';
  mocked.fetchStationReviews.mockResolvedValue({ ok: true, status: 200, data: { reviews: REVIEWS } } as any);
  mocked.fetchStationPhotos.mockResolvedValue({ ok: true, status: 200, data: { photos: [] } } as any);
  mocked.reportReview.mockResolvedValue({ ok: true, status: 200, data: { success: true, hidden: false } } as any);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

async function openScreen() {
  render(<StationReviewsScreen />);
  await screen.findByText(GOOD);
}

/** Presses "report" on the n-th review and hands back the dialog that came up. */
function pressReport(n: number, label = 'Nahlásit') {
  fireEvent.press(screen.getAllByLabelText(label)[n]);
  const [title, message, buttons] = (Alert.alert as jest.Mock).mock.calls.at(-1) as [string, string, any[]];
  return { title, message, buttons };
}

describe('reporting a review', () => {
  it('offers it on every review, and asks before anything is sent', async () => {
    await openScreen();
    expect(screen.getAllByLabelText('Nahlásit')).toHaveLength(2);

    const dialog = pressReport(1);
    expect(dialog.title).toBe('Nahlásit recenzi?');
    expect(dialog.message).toBe('Recenzi pro vás skryjeme a zkontrolujeme ji.');
    // Android shows at most three buttons; two are needed.
    expect(dialog.buttons.map((b) => b.text)).toEqual(['Zrušit', 'Nahlásit']);
    expect(mocked.reportReview).not.toHaveBeenCalled();
    expect(screen.getByText(BAD)).toBeTruthy();
  });

  it('sends the report for that review of that station, hides it and says so', async () => {
    await openScreen();
    expect(screen.getByText('2 recenzí')).toBeTruthy();
    expect(screen.getByText('3.0')).toBeTruthy();

    const dialog = pressReport(1);
    await act(async () => {
      await dialog.buttons[1].onPress();
    });

    expect(mocked.reportReview).toHaveBeenCalledTimes(1);
    expect(mocked.reportReview).toHaveBeenCalledWith(mockStationId, 'r-2');
    expect(screen.queryByText(BAD)).toBeNull();
    expect(screen.getByText(GOOD)).toBeTruthy();
    // Count and average follow what is shown.
    expect(screen.getByText('1 recenzí')).toBeTruthy();
    expect(screen.getByText('5.0')).toBeTruthy();
    expect((Alert.alert as jest.Mock).mock.calls.at(-1)).toEqual(['Děkujeme', 'Recenzi zkontrolujeme.']);
  });

  it('keeps a reported review hidden when the screen is opened again', async () => {
    await openScreen();
    const dialog = pressReport(1);
    await act(async () => {
      await dialog.buttons[1].onPress();
    });
    screen.unmount();

    // The server still hands the review out: one report does not take it down.
    await openScreen();
    expect(screen.queryByText(BAD)).toBeNull();
    expect(screen.getAllByLabelText('Nahlásit')).toHaveLength(1);
  });

  it('leaves the review in place and says so when the report cannot be sent', async () => {
    mocked.reportReview.mockResolvedValue({ ok: false, status: 0, data: { error: 'Network request failed' } } as any);
    await openScreen();
    const dialog = pressReport(1);
    await act(async () => {
      await dialog.buttons[1].onPress();
    });

    expect(screen.getByText(BAD)).toBeTruthy();
    expect((Alert.alert as jest.Mock).mock.calls.at(-1)).toEqual(['Chyba', 'Nahlášení se nepodařilo odeslat.']);
    expect(mockStore.reportedReviewIds).toBeUndefined();
  });

  it.each([
    ['en', 'Report'],
    ['de', 'Melden'],
    ['pl', 'Zgłoś'],
    ['hr', 'Prijavi'],
  ])('has its texts in %s', async (lang, label) => {
    mockLanguage = lang;
    await openScreen();
    const dialog = pressReport(0, label);
    expect(dialog.title.length).toBeGreaterThan(5);
    expect(dialog.message.length).toBeGreaterThan(10);
    expect(dialog.buttons).toHaveLength(2);
    expect(dialog.buttons[1].text).toBe(label);
  });
});

describe('the report request', () => {
  const { reportReview } = jest.requireActual('../lib/v2Features') as typeof v2;
  const PATH = `/stations/${mockStationId}/reviews/r-2/report`;

  it('goes out without a session too', async () => {
    mockedApi.getStoredAuth.mockResolvedValue(null as any);
    mockedApi.apiFetch.mockResolvedValue({ ok: true, status: 200, data: { success: true } });
    await reportReview(mockStationId, 'r-2');
    expect(mockedApi.apiFetch).toHaveBeenCalledWith(PATH, { method: 'POST', headers: undefined });
  });

  it('carries the session token when there is one', async () => {
    mockedApi.getStoredAuth.mockResolvedValue({ token: 'tok-123' } as any);
    mockedApi.apiFetch.mockResolvedValue({ ok: true, status: 200, data: { success: true } });
    await reportReview(mockStationId, 'r-2');
    expect(mockedApi.apiFetch).toHaveBeenCalledWith(PATH, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-123' },
    });
  });
});
