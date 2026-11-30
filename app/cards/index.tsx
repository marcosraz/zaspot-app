/**
 * Saved Cards — Tokenization for Pre-Auth & Quick Pay
 */
import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useFocusEffect } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';
import { Colors } from '../../constants/colors';
import { Layout } from '../../constants/layout';
import { fetchMyCards, deleteCard, SavedCard } from '../../lib/v2Features';
import { useLanguage } from '../../context/LanguageContext';
import type { Language } from '../../constants/translations';

const TEXTS: Record<Language, {
  saveCardTitle: string; saveCardMessage: string; cancel: string; topUp: string;
  deleteTitle: string; delete: string; screenTitle: string; empty: string; emptyDesc: string;
  active: string; default: string; addCard: string; savedCard: string;
}> = {
  cz: {
    saveCardTitle: 'Uložení karty',
    saveCardMessage: 'Karta se uloží automaticky při prvním dobití kreditu. Přejít na dobití kreditu?',
    cancel: 'Zrušit',
    topUp: 'Dobít kredit',
    deleteTitle: 'Smazat kartu?',
    delete: 'Smazat',
    screenTitle: 'Moje karty',
    empty: 'Žádné uložené karty',
    emptyDesc: 'Uložte si kartu pro rychlé placení a pre-autorizace na terminálech.',
    active: 'Aktivní',
    default: 'Výchozí',
    addCard: 'Přidat kartu',
    savedCard: 'Uložená karta',
  },
  en: {
    saveCardTitle: 'Save card',
    saveCardMessage: 'Your card is saved automatically with your first credit top-up. Go to top-up?',
    cancel: 'Cancel',
    topUp: 'Top up credit',
    deleteTitle: 'Delete card?',
    delete: 'Delete',
    screenTitle: 'My cards',
    empty: 'No saved cards',
    emptyDesc: 'Save a card for quick payments and pre-authorizations at terminals.',
    active: 'Active',
    default: 'Default',
    addCard: 'Add card',
    savedCard: 'Saved card',
  },
  de: {
    saveCardTitle: 'Karte speichern',
    saveCardMessage: 'Die Karte wird bei der ersten Guthabenaufladung automatisch gespeichert. Zur Aufladung wechseln?',
    cancel: 'Abbrechen',
    topUp: 'Guthaben aufladen',
    deleteTitle: 'Karte löschen?',
    delete: 'Löschen',
    screenTitle: 'Meine Karten',
    empty: 'Keine gespeicherten Karten',
    emptyDesc: 'Speichern Sie eine Karte für schnelles Bezahlen und Vorautorisierungen an Terminals.',
    active: 'Aktiv',
    default: 'Standard',
    addCard: 'Karte hinzufügen',
    savedCard: 'Gespeicherte Karte',
  },
  pl: {
    saveCardTitle: 'Zapisywanie karty',
    saveCardMessage: 'Karta zostanie zapisana automatycznie przy pierwszym doładowaniu środków. Przejść do doładowania?',
    cancel: 'Anuluj',
    topUp: 'Doładuj środki',
    deleteTitle: 'Usunąć kartę?',
    delete: 'Usuń',
    screenTitle: 'Moje karty',
    empty: 'Brak zapisanych kart',
    emptyDesc: 'Zapisz kartę, aby szybko płacić i korzystać z preautoryzacji na terminalach.',
    active: 'Aktywna',
    default: 'Domyślna',
    addCard: 'Dodaj kartę',
    savedCard: 'Zapisana karta',
  },
  hr: {
    saveCardTitle: 'Spremanje kartice',
    saveCardMessage: 'Kartica se automatski sprema pri prvoj nadoplati kredita. Prijeći na nadoplatu kredita?',
    cancel: 'Odustani',
    topUp: 'Nadoplati kredit',
    deleteTitle: 'Izbrisati karticu?',
    delete: 'Izbriši',
    screenTitle: 'Moje kartice',
    empty: 'Nema spremljenih kartica',
    emptyDesc: 'Spremite karticu za brzo plaćanje i predautorizacije na terminalima.',
    active: 'Aktivna',
    default: 'Zadana',
    addCard: 'Dodaj karticu',
    savedCard: 'Spremljena kartica',
  },
};

export default function CardsScreen() {
  const { colors } = useTheme();
  const { language } = useLanguage();
  const tx = TEXTS[language];
  const [cards, setCards] = useState<SavedCard[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const res = await fetchMyCards();
    if (res.ok && res.data?.success) setCards(res.data.cards);
    setLoading(false);
  };

  // Reload on every focus so a card saved during a top-up (the user navigates here
  // after topping up) shows up without leaving and re-entering the screen.
  useFocusEffect(
    React.useCallback(() => {
      load();
    }, [])
  );

  const onAddCard = () => {
    // GP's standalone CARD_VERIFICATION never returns a callback (verified live), so a
    // card cannot be registered without a payment. Cards are saved automatically on the
    // first credit top-up (USERPARAM1=T). Send the user there instead of the dead flow.
    Alert.alert(
      tx.saveCardTitle,
      tx.saveCardMessage,
      [
        { text: tx.cancel, style: 'cancel' },
        { text: tx.topUp, onPress: () => router.push('/top-up') },
      ]
    );
  };

  const onDelete = (card: SavedCard) => {
    Alert.alert(tx.deleteTitle, card.masked_pan || tx.savedCard, [
      { text: tx.cancel, style: 'cancel' },
      {
        text: tx.delete,
        style: 'destructive',
        onPress: async () => {
          await deleteCard(card.id);
          load();
        },
      },
    ]);
  };

  if (loading) return <ActivityIndicator style={{ flex: 1 }} color={Colors.brand.accentGreen} />;

  return (
    <>
      <Stack.Screen options={{ title: tx.screenTitle, headerShown: true }} />
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          {cards.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="card-outline" size={56} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{tx.empty}</Text>
              <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
                {tx.emptyDesc}
              </Text>
            </View>
          ) : (
            cards.map((c) => (
              <View key={c.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <Ionicons name="card" size={24} color={Colors.brand.accentGreen} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardPan, { color: colors.text }]}>{c.masked_pan || tx.savedCard}</Text>
                  <Text style={[styles.cardMeta, { color: colors.textMuted }]}>
                    {[c.card_brand, c.expiry].filter(Boolean).join(' · ') || tx.active}
                  </Text>
                </View>
                {c.is_default && (
                  <View style={[styles.defaultBadge, { backgroundColor: Colors.brand.accentGreen + '20' }]}>
                    <Text style={[styles.defaultBadgeText, { color: Colors.brand.accentGreen }]}>{tx.default}</Text>
                  </View>
                )}
                <TouchableOpacity onPress={() => onDelete(c)}>
                  <Ionicons name="trash" size={20} color={colors.error} />
                </TouchableOpacity>
              </View>
            ))
          )}

          <TouchableOpacity
            onPress={onAddCard}
            style={[styles.addBtn, { backgroundColor: Colors.brand.accentGreen }]}
          >
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={styles.addBtnText}>{tx.addCard}</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Layout.spacing.lg, gap: 10, paddingBottom: 40 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1 },
  cardPan: { fontSize: 15, fontWeight: '600' },
  cardMeta: { fontSize: 12, marginTop: 2 },
  defaultBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  defaultBadgeText: { fontSize: 11, fontWeight: '600' },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 12, marginTop: 10 },
  addBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  empty: { alignItems: 'center', padding: 40, gap: 8 },
  emptyText: { fontSize: 16, fontWeight: '600' },
  emptyDesc: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
});
