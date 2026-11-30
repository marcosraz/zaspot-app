/**
 * Shop Checkout — Cart review & payment
 */
import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput, Alert, ActivityIndicator, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';
import { useShop } from '../../context/ShopContext';
import { useCredit } from '../../context/CreditContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../constants/colors';
import { Layout } from '../../constants/layout';
import { shopCheckout } from '../../lib/v2Features';
import { useLanguage } from '../../context/LanguageContext';
import type { Language } from '../../constants/translations';

const TEXTS: Record<Language, {
  loginTitle: string; loginMsg: string; addressTitle: string; addressMsg: string;
  lowCreditTitle: string; lowCreditMsg: string; error: string; orderFailed: string;
  finishPaymentTitle: string; finishPaymentMsg: string; done: string; doneMsg: string;
  cart: string; cartEmpty: string; browseShop: string; addressLabel: string; addressPlaceholder: string;
  paymentMethod: string; card: string; cardSub: string; wallet: string; walletSub: (total: string) => string;
  subtotal: string; discount: string; total: string; checkout: string;
}> = {
  cz: {
    loginTitle: 'Přihlášení', loginMsg: 'Pro nákup se musíte přihlásit',
    addressTitle: 'Doručovací adresa', addressMsg: 'Vyplňte adresu doručení',
    lowCreditTitle: 'Nedostatek kreditu', lowCreditMsg: 'Dobijte kredit nebo zvolte platbu kartou',
    error: 'Chyba', orderFailed: 'Objednávku se nepodařilo vytvořit',
    finishPaymentTitle: 'Dokončete platbu',
    finishPaymentMsg: 'Platba pokračuje v prohlížeči. Po úspěšném zaplacení bude objednávka zpracována.',
    done: 'Hotovo', doneMsg: 'Objednávka byla vytvořena a zaplacena z peněženky',
    cart: 'Košík', cartEmpty: 'Košík je prázdný', browseShop: 'Prozkoumat obchod',
    addressLabel: 'Doručovací adresa', addressPlaceholder: 'Ulice, město, PSČ',
    paymentMethod: 'Platební metoda', card: 'Karta (GP webpay)', cardSub: 'Online platba kartou',
    wallet: 'Peněženka', walletSub: (t) => `Sleva 5% · konečně ${t}`,
    subtotal: 'Mezisoučet', discount: 'Sleva (5%)', total: 'Celkem', checkout: 'Dokončit objednávku',
  },
  en: {
    loginTitle: 'Sign in', loginMsg: 'You need to sign in to make a purchase',
    addressTitle: 'Delivery address', addressMsg: 'Please enter a delivery address',
    lowCreditTitle: 'Insufficient credit', lowCreditMsg: 'Top up your credit or choose card payment',
    error: 'Error', orderFailed: 'The order could not be created',
    finishPaymentTitle: 'Complete the payment',
    finishPaymentMsg: 'The payment continues in your browser. Once paid, your order will be processed.',
    done: 'Done', doneMsg: 'The order was created and paid from your wallet',
    cart: 'Cart', cartEmpty: 'Your cart is empty', browseShop: 'Browse the shop',
    addressLabel: 'Delivery address', addressPlaceholder: 'Street, city, postcode',
    paymentMethod: 'Payment method', card: 'Card (GP webpay)', cardSub: 'Online card payment',
    wallet: 'Wallet', walletSub: (t) => `5% discount · total ${t}`,
    subtotal: 'Subtotal', discount: 'Discount (5%)', total: 'Total', checkout: 'Place order',
  },
  de: {
    loginTitle: 'Anmeldung', loginMsg: 'Für einen Kauf müssen Sie sich anmelden',
    addressTitle: 'Lieferadresse', addressMsg: 'Bitte geben Sie eine Lieferadresse ein',
    lowCreditTitle: 'Guthaben nicht ausreichend', lowCreditMsg: 'Laden Sie Guthaben auf oder wählen Sie Kartenzahlung',
    error: 'Fehler', orderFailed: 'Die Bestellung konnte nicht erstellt werden',
    finishPaymentTitle: 'Zahlung abschließen',
    finishPaymentMsg: 'Die Zahlung wird im Browser fortgesetzt. Nach erfolgreicher Zahlung wird Ihre Bestellung bearbeitet.',
    done: 'Fertig', doneMsg: 'Die Bestellung wurde erstellt und mit dem Guthaben bezahlt',
    cart: 'Warenkorb', cartEmpty: 'Ihr Warenkorb ist leer', browseShop: 'Shop entdecken',
    addressLabel: 'Lieferadresse', addressPlaceholder: 'Straße, Ort, PLZ',
    paymentMethod: 'Zahlungsart', card: 'Karte (GP webpay)', cardSub: 'Online-Kartenzahlung',
    wallet: 'Guthaben', walletSub: (t) => `5 % Rabatt · gesamt ${t}`,
    subtotal: 'Zwischensumme', discount: 'Rabatt (5 %)', total: 'Gesamt', checkout: 'Bestellung abschließen',
  },
  pl: {
    loginTitle: 'Logowanie', loginMsg: 'Aby dokonać zakupu, musisz się zalogować',
    addressTitle: 'Adres dostawy', addressMsg: 'Podaj adres dostawy',
    lowCreditTitle: 'Za mało środków', lowCreditMsg: 'Doładuj środki lub wybierz płatność kartą',
    error: 'Błąd', orderFailed: 'Nie udało się utworzyć zamówienia',
    finishPaymentTitle: 'Dokończ płatność',
    finishPaymentMsg: 'Płatność jest kontynuowana w przeglądarce. Po udanej płatności zamówienie zostanie zrealizowane.',
    done: 'Gotowe', doneMsg: 'Zamówienie zostało utworzone i opłacone z portfela',
    cart: 'Koszyk', cartEmpty: 'Koszyk jest pusty', browseShop: 'Przeglądaj sklep',
    addressLabel: 'Adres dostawy', addressPlaceholder: 'Ulica, miasto, kod pocztowy',
    paymentMethod: 'Metoda płatności', card: 'Karta (GP webpay)', cardSub: 'Płatność kartą online',
    wallet: 'Portfel', walletSub: (t) => `Rabat 5% · łącznie ${t}`,
    subtotal: 'Suma częściowa', discount: 'Rabat (5%)', total: 'Razem', checkout: 'Złóż zamówienie',
  },
  hr: {
    loginTitle: 'Prijava', loginMsg: 'Za kupnju se morate prijaviti',
    addressTitle: 'Adresa dostave', addressMsg: 'Unesite adresu dostave',
    lowCreditTitle: 'Nedovoljno kredita', lowCreditMsg: 'Nadoplatite kredit ili odaberite plaćanje karticom',
    error: 'Greška', orderFailed: 'Narudžbu nije bilo moguće izraditi',
    finishPaymentTitle: 'Dovršite plaćanje',
    finishPaymentMsg: 'Plaćanje se nastavlja u pregledniku. Nakon uspješnog plaćanja Vaša će narudžba biti obrađena.',
    done: 'Gotovo', doneMsg: 'Narudžba je izrađena i plaćena iz novčanika',
    cart: 'Košarica', cartEmpty: 'Košarica je prazna', browseShop: 'Pregledajte trgovinu',
    addressLabel: 'Adresa dostave', addressPlaceholder: 'Ulica, grad, poštanski broj',
    paymentMethod: 'Način plaćanja', card: 'Kartica (GP webpay)', cardSub: 'Online plaćanje karticom',
    wallet: 'Novčanik', walletSub: (t) => `Popust 5 % · ukupno ${t}`,
    subtotal: 'Međuzbroj', discount: 'Popust (5 %)', total: 'Ukupno', checkout: 'Dovrši narudžbu',
  },
};

export default function CheckoutScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { cart, total, updateQuantity, removeFromCart, clearCart } = useShop();
  const { balance, refreshBalance } = useCredit();
  const { isAuthenticated } = useAuth();
  const { format } = useCurrency();
  const [address, setAddress] = useState('');
  const [method, setMethod] = useState<'card' | 'wallet'>('card');
  const [submitting, setSubmitting] = useState(false);
  const { language } = useLanguage();
  const tx = TEXTS[language];

  const walletDiscount = method === 'wallet' ? Math.round(total * 0.05) : 0;
  const finalTotal = total - walletDiscount;
  const walletInsufficient = method === 'wallet' && finalTotal > balance;

  const onCheckout = async () => {
    if (!isAuthenticated) {
      Alert.alert(tx.loginTitle, tx.loginMsg);
      return;
    }
    if (!address.trim()) {
      Alert.alert(tx.addressTitle, tx.addressMsg);
      return;
    }
    if (walletInsufficient) {
      Alert.alert(tx.lowCreditTitle, tx.lowCreditMsg);
      return;
    }

    setSubmitting(true);
    const res = await shopCheckout({
      items: cart.map((c) => ({ product_id: c.product.id, quantity: c.quantity })),
      payment_method: method,
      shipping_address: address.trim(),
    });
    setSubmitting(false);

    if (!res.ok || !res.data.success) {
      Alert.alert(tx.error, res.data.error ?? tx.orderFailed);
      return;
    }

    if (res.data.paymentUrl) {
      // Real external browser — NOT an in-app Custom Tab. A 3DS challenge that hops
      // to another app (e.g. Revolut) destroys an in-app tab and orphans the GP
      // session (payment never finalizes). The external browser survives the
      // app-switch, exactly like the credit top-up flow (see CreditContext).
      await Linking.openURL(res.data.paymentUrl);
      // Payment is NOT confirmed yet — keep the cart so an aborted/failed 3DS
      // doesn't wipe it, and don't claim success we can't verify.
      Alert.alert(
        tx.finishPaymentTitle,
        tx.finishPaymentMsg,
        [{ text: 'OK', onPress: () => router.replace('/shop') }]
      );
      return;
    }

    // Wallet path: the server already debited the credit — reflect it immediately.
    clearCart();
    refreshBalance();
    Alert.alert(tx.done, tx.doneMsg, [
      { text: 'OK', onPress: () => router.replace('/shop') },
    ]);
  };

  if (cart.length === 0) {
    return (
      <>
        <Stack.Screen options={{ title: tx.cart, headerShown: true }} />
        <SafeAreaView style={[styles.empty, { backgroundColor: colors.background }]}>
          <Ionicons name="cart-outline" size={64} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{tx.cartEmpty}</Text>
          <TouchableOpacity onPress={() => router.replace('/shop')} style={[styles.emptyBtn, { backgroundColor: Colors.brand.accentGreen }]}>
            <Text style={{ color: '#fff', fontWeight: '600' }}>{tx.browseShop}</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: tx.cart, headerShown: true }} />
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          {cart.map((item) => (
            <View key={item.product.id} style={[styles.cartItem, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={2}>{item.product.name}</Text>
                <Text style={[styles.itemPrice, { color: Colors.brand.accentGreen }]}>{format(item.product.price_czk, { decimals: 0 })}</Text>
              </View>
              <View style={styles.qtyControls}>
                <TouchableOpacity onPress={() => updateQuantity(item.product.id, item.quantity - 1)} style={[styles.qtyBtn, { borderColor: colors.border }]}>
                  <Ionicons name="remove" size={16} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.qtyValue, { color: colors.text }]}>{item.quantity}</Text>
                <TouchableOpacity onPress={() => updateQuantity(item.product.id, item.quantity + 1)} style={[styles.qtyBtn, { borderColor: colors.border }]}>
                  <Ionicons name="add" size={16} color={colors.text} />
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={() => removeFromCart(item.product.id)} style={{ marginLeft: 8 }}>
                <Ionicons name="trash" size={20} color={colors.error} />
              </TouchableOpacity>
            </View>
          ))}

          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{tx.addressLabel}</Text>
          <TextInput
            value={address}
            onChangeText={setAddress}
            placeholder={tx.addressPlaceholder}
            placeholderTextColor={colors.textMuted}
            multiline
            style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
          />

          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{tx.paymentMethod}</Text>
          <PaymentOption
            icon="card"
            label={tx.card}
            sub={tx.cardSub}
            selected={method === 'card'}
            onPress={() => setMethod('card')}
            colors={colors}
          />
          <PaymentOption
            icon="wallet"
            label={`${tx.wallet} · ${format(balance, { decimals: 2 })}`}
            sub={tx.walletSub(format(finalTotal, { decimals: 0 }))}
            selected={method === 'wallet'}
            onPress={() => setMethod('wallet')}
            colors={colors}
            disabled={total > balance && method !== 'wallet'}
          />

          <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Row label={tx.subtotal} value={format(total, { decimals: 0 })} colors={colors} />
            {walletDiscount > 0 && (
              <Row label={tx.discount} value={`-${format(walletDiscount, { decimals: 0 })}`} colors={colors} highlight />
            )}
            <Row label={tx.total} value={format(finalTotal, { decimals: 0 })} colors={colors} bold />
          </View>

          <TouchableOpacity
            disabled={submitting || walletInsufficient}
            onPress={onCheckout}
            style={[
              styles.checkoutBtn,
              { backgroundColor: walletInsufficient ? colors.textMuted : Colors.brand.accentGreen },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.checkoutText}>{tx.checkout} · {format(finalTotal, { decimals: 0 })}</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

function PaymentOption({
  icon, label, sub, selected, onPress, colors, disabled,
}: {
  icon: keyof typeof Ionicons.glyphMap; label: string; sub: string; selected: boolean; onPress: () => void; colors: any; disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.payOpt,
        { backgroundColor: colors.surface, borderColor: selected ? Colors.brand.accentGreen : colors.borderLight, opacity: disabled ? 0.5 : 1 },
      ]}
    >
      <Ionicons name={icon} size={22} color={selected ? Colors.brand.accentGreen : colors.text} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={[styles.payLabel, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.paySub, { color: colors.textMuted }]}>{sub}</Text>
      </View>
      {selected && <Ionicons name="checkmark-circle" size={22} color={Colors.brand.accentGreen} />}
    </TouchableOpacity>
  );
}

function Row({ label, value, colors, bold, highlight }: { label: string; value: string; colors: any; bold?: boolean; highlight?: boolean }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, { color: highlight ? Colors.brand.accentGreen : colors.textSecondary, fontWeight: bold ? '700' : '500' }]}>{label}</Text>
      <Text style={[styles.summaryValue, { color: highlight ? Colors.brand.accentGreen : colors.text, fontWeight: bold ? '700' : '600' }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Layout.spacing.lg, gap: 12, paddingBottom: 40 },
  cartItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1, gap: 10 },
  itemName: { fontSize: 14, fontWeight: '600' },
  itemPrice: { fontSize: 14, fontWeight: '700', marginTop: 2 },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  qtyValue: { fontSize: 14, fontWeight: '600', minWidth: 20, textAlign: 'center' },
  sectionLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16, marginBottom: 4 },
  input: { borderRadius: 12, borderWidth: 1, padding: 14, fontSize: 15, minHeight: 80, textAlignVertical: 'top' },
  payOpt: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1 },
  payLabel: { fontSize: 14, fontWeight: '600' },
  paySub: { fontSize: 12, marginTop: 2 },
  summary: { padding: 14, borderRadius: 12, borderWidth: 1, marginTop: 16, gap: 6 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 14 },
  summaryValue: { fontSize: 14 },
  checkoutBtn: { padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 16 },
  checkoutText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  emptyText: { fontSize: 16 },
  emptyBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 8 },
});
