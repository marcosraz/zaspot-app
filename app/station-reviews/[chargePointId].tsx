/**
 * Station Reviews — Read & write reviews + photos
 */
import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';
import { Colors } from '../../constants/colors';
import { Layout } from '../../constants/layout';
import {
  fetchStationReviews,
  fetchStationPhotos,
  submitReview,
  reportReview,
  StationReview,
  StationPhoto,
} from '../../lib/v2Features';
import { loadReportedReviewIds, rememberReportedReview } from '../../lib/reportedReviews';
import { formatDbDate } from '../../lib/dates';
import { useLanguage } from '../../context/LanguageContext';
import { getLocale } from '../../constants/translations';
import type { Language } from '../../constants/translations';

// Slavic plural helper: 1 / 2–4 (not 12–14) / other
const slavic = (n: number, one: string, few: string, many: string) =>
  n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;

const TEXTS: Record<Language, {
  thanks: string; added: string; error: string; sendFailed: string; title: string;
  count: (n: number) => string; write: string; commentPlaceholder: string; send: string;
  report: string; reportTitle: string; reportBody: string; cancel: string; reportThanks: string; reportFailed: string;
}> = {
  cz: {
    thanks: 'Děkujeme', added: 'Vaše recenze byla přidána.', error: 'Chyba', sendFailed: 'Recenzi se nepodařilo odeslat',
    title: 'Recenze stanice', count: (n) => `${n} recenzí`, write: 'Napsat recenzi',
    commentPlaceholder: 'Volitelný komentář', send: 'Odeslat',
    report: 'Nahlásit', reportTitle: 'Nahlásit recenzi?', reportBody: 'Recenzi pro vás skryjeme a zkontrolujeme ji.', cancel: 'Zrušit',
    reportThanks: 'Recenzi zkontrolujeme.', reportFailed: 'Nahlášení se nepodařilo odeslat.',
  },
  en: {
    thanks: 'Thank you', added: 'Your review has been added.', error: 'Error', sendFailed: 'Failed to submit the review',
    title: 'Station reviews', count: (n) => `${n} ${n === 1 ? 'review' : 'reviews'}`, write: 'Write a review',
    commentPlaceholder: 'Optional comment', send: 'Submit',
    report: 'Report', reportTitle: 'Report this review?', reportBody: 'We will hide it for you and check it.', cancel: 'Cancel',
    reportThanks: 'We will check the review.', reportFailed: 'The report could not be sent.',
  },
  de: {
    thanks: 'Vielen Dank', added: 'Ihre Bewertung wurde hinzugefügt.', error: 'Fehler', sendFailed: 'Die Bewertung konnte nicht gesendet werden',
    title: 'Bewertungen der Ladestation', count: (n) => `${n} ${n === 1 ? 'Bewertung' : 'Bewertungen'}`, write: 'Bewertung schreiben',
    commentPlaceholder: 'Optionaler Kommentar', send: 'Senden',
    report: 'Melden', reportTitle: 'Bewertung melden?', reportBody: 'Wir blenden sie für Sie aus und prüfen sie.', cancel: 'Abbrechen',
    reportThanks: 'Wir prüfen die Bewertung.', reportFailed: 'Die Meldung konnte nicht gesendet werden.',
  },
  pl: {
    thanks: 'Dziękujemy', added: 'Twoja opinia została dodana.', error: 'Błąd', sendFailed: 'Nie udało się wysłać opinii',
    title: 'Opinie o stacji', count: (n) => `${n} ${slavic(n, 'opinia', 'opinie', 'opinii')}`, write: 'Napisz opinię',
    commentPlaceholder: 'Komentarz (opcjonalnie)', send: 'Wyślij',
    report: 'Zgłoś', reportTitle: 'Zgłosić tę opinię?', reportBody: 'Ukryjemy ją dla Ciebie i sprawdzimy.', cancel: 'Anuluj',
    reportThanks: 'Sprawdzimy tę opinię.', reportFailed: 'Nie udało się wysłać zgłoszenia.',
  },
  hr: {
    thanks: 'Hvala', added: 'Vaša recenzija je dodana.', error: 'Greška', sendFailed: 'Recenziju nije bilo moguće poslati',
    title: 'Recenzije punionice',
    count: (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'recenzija' : slavic(n, 'recenzija', 'recenzije', 'recenzija')}`,
    write: 'Napišite recenziju', commentPlaceholder: 'Neobavezni komentar', send: 'Pošalji',
    report: 'Prijavi', reportTitle: 'Prijaviti ovu recenziju?', reportBody: 'Sakrit ćemo je za vas i provjeriti.', cancel: 'Odustani',
    reportThanks: 'Provjerit ćemo recenziju.', reportFailed: 'Prijavu nije bilo moguće poslati.',
  },
};

export default function StationReviewsScreen() {
  const { chargePointId } = useLocalSearchParams<{ chargePointId: string }>();
  const { colors } = useTheme();
  const { language } = useLanguage();
  const tx = TEXTS[language];
  const [reviews, setReviews] = useState<StationReview[]>([]);
  const [photos, setPhotos] = useState<StationPhoto[]>([]);
  // Reviews this person has reported stay hidden for them (lib/reportedReviews).
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const [rRes, pRes, hidden] = await Promise.all([
      fetchStationReviews(chargePointId),
      fetchStationPhotos(chargePointId),
      loadReportedReviewIds(),
    ]);
    setHiddenIds(hidden);
    // The per-station GET routes return { reviews } / { photos } (no `success`,
    // no average) — the average is computed below, over what is shown.
    if (rRes.ok && Array.isArray(rRes.data?.reviews)) setReviews(rRes.data.reviews);
    if (pRes.ok && Array.isArray(pRes.data?.photos)) setPhotos(pRes.data.photos);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [chargePointId]);

  const onSubmit = async () => {
    if (rating < 1) return;
    setSubmitting(true);
    const res = await submitReview(chargePointId, rating, comment.trim() || undefined);
    setSubmitting(false);
    if (res.ok && res.data?.success) {
      Alert.alert(tx.thanks, tx.added);
      setComment('');
      setRating(5);
      load();
    } else {
      Alert.alert(tx.error, tx.sendFailed);
    }
  };

  // Asks first: a report goes to the team and takes the review off this screen.
  const onReport = (reviewId: string) => {
    Alert.alert(tx.reportTitle, tx.reportBody, [
      { text: tx.cancel, style: 'cancel' },
      {
        text: tx.report,
        style: 'destructive',
        onPress: async () => {
          const res = await reportReview(chargePointId, reviewId);
          if (res.ok) {
            setHiddenIds(await rememberReportedReview(reviewId));
            Alert.alert(tx.thanks, tx.reportThanks);
          } else {
            Alert.alert(tx.error, tx.reportFailed);
          }
        },
      },
    ]);
  };

  if (loading) return <ActivityIndicator style={{ flex: 1 }} color={Colors.brand.accentGreen} />;

  const shown = reviews.filter((r) => !hiddenIds.includes(r.id));
  const average = shown.length ? shown.reduce((s, r) => s + (r.rating || 0), 0) / shown.length : 0;

  return (
    <>
      <Stack.Screen options={{ title: tx.title, headerShown: true }} />
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.avgValue, { color: Colors.brand.accentGreen }]}>{average.toFixed(1)}</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Ionicons
                  key={n}
                  name={n <= Math.round(average) ? 'star' : 'star-outline'}
                  size={20}
                  color="#F59E0B"
                />
              ))}
            </View>
            <Text style={[styles.summaryMeta, { color: colors.textMuted }]}>{tx.count(shown.length)}</Text>
          </View>

          {photos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 4 }}>
              {photos.map((p) => (
                <Image
                  key={p.id}
                  source={{ uri: p.thumbnail_url ?? p.url }}
                  style={styles.photo}
                  resizeMode="cover"
                />
              ))}
            </ScrollView>
          )}

          <View style={[styles.writeCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.writeTitle, { color: colors.text }]}>{tx.write}</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <TouchableOpacity key={n} onPress={() => setRating(n)} style={{ padding: 4 }}>
                  <Ionicons name={n <= rating ? 'star' : 'star-outline'} size={32} color="#F59E0B" />
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={comment}
              onChangeText={setComment}
              placeholder={tx.commentPlaceholder}
              placeholderTextColor={colors.textMuted}
              multiline
              style={[styles.input, { color: colors.text, borderColor: colors.border }]}
            />
            <TouchableOpacity
              onPress={onSubmit}
              disabled={submitting}
              style={[styles.btn, { backgroundColor: Colors.brand.accentGreen, opacity: submitting ? 0.6 : 1 }]}
            >
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>{tx.send}</Text>}
            </TouchableOpacity>
          </View>

          {shown.map((r) => (
            <View key={r.id} style={[styles.reviewCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <View style={styles.reviewHeader}>
                <Text style={[styles.reviewer, { color: colors.text }]}>{r.user_name ?? 'Anonym'}</Text>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Ionicons key={n} name={n <= r.rating ? 'star' : 'star-outline'} size={12} color="#F59E0B" />
                  ))}
                </View>
              </View>
              {r.comment && <Text style={[styles.reviewText, { color: colors.text }]}>{r.comment}</Text>}
              <View style={styles.reviewFooter}>
                <Text style={[styles.reviewDate, { color: colors.textMuted }]}>
                  {formatDbDate(r.created_at, getLocale(language), { day: 'numeric', month: 'numeric', year: 'numeric' })}
                </Text>
                <TouchableOpacity
                  onPress={() => onReport(r.id)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={tx.report}
                  style={styles.reportBtn}
                >
                  <Ionicons name="flag-outline" size={13} color={colors.textMuted} />
                  <Text style={[styles.reportText, { color: colors.textMuted }]}>{tx.report}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Layout.spacing.lg, gap: 10, paddingBottom: 40 },
  summary: { padding: 20, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  avgValue: { fontSize: 48, fontWeight: '700' },
  starsRow: { flexDirection: 'row', gap: 2 },
  summaryMeta: { fontSize: 12, marginTop: 6 },
  photo: { width: 100, height: 100, borderRadius: 10, marginRight: 8 },
  writeCard: { padding: 16, borderRadius: 12, borderWidth: 1, gap: 10 },
  writeTitle: { fontSize: 16, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 14, minHeight: 80, textAlignVertical: 'top' },
  btn: { padding: 12, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  reviewCard: { padding: 14, borderRadius: 12, borderWidth: 1, gap: 6 },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewer: { fontSize: 14, fontWeight: '600' },
  reviewText: { fontSize: 13, lineHeight: 18 },
  reviewFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  reviewDate: { fontSize: 11 },
  reportBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  reportText: { fontSize: 12 },
});
