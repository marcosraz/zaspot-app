/**
 * Reviews this person has reported. From then on they stay hidden on this
 * device, whatever the team decides about them.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'reportedReviewIds';
const MAX = 200;

export async function loadReportedReviewIds(): Promise<string[]> {
  try {
    const stored = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    return Array.isArray(stored) ? stored.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Adds one review to the list and hands back the whole list. */
export async function rememberReportedReview(id: string): Promise<string[]> {
  const ids = [...(await loadReportedReviewIds()).filter((x) => x !== id), id].slice(-MAX);
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Not saved: the review is hidden until the app restarts, the report itself went out.
  }
  return ids;
}
