/**
 * eRoaming Receipt — one Hubject roaming session with the full price split:
 * CPO tariff (converted to CZK) + ZAspot roaming markup, VAT derived from the
 * gross wallet debit. Data: /api/emp/receipt/[sessionId] (owner-only).
 * PDF export mirrors the wallet receipt screen (HTML → expo-print → share sheet).
 */
import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { Colors } from '../../../constants/colors';
import { fetchEmpReceipt, EmpReceipt } from '../../../lib/v2Features';
import { formatDbDate, formatDbTime } from '../../../lib/dates';
import { useLanguage } from '../../../context/LanguageContext';
import { getLocale, Language } from '../../../constants/translations';

const STATUS_COLOR: Record<EmpReceipt['status'], string> = {
  billed: '#16A34A',
  pending: '#F59E0B',
  no_price: '#F59E0B',
  insufficient_credit: '#DC2626',
  active: '#3B82F6',
  failed: '#DC2626',
};

/** Plain-string labels only, so the PDF can render them bilingually (Czech / translation). */
interface ReceiptLabels {
  date: string;
  start: string;
  end: string;
  duration: string;
  energy: string;
  cpoTariff: string;
  operatorPrice: string;
  energyLower: string;
  timeFee: string;
  markup: string;
  taxBase: string;
  vat: string;
  total: string;
  paidFromCredit: string;
  remaining: string;
  totalDeducted: string;
  docTitle: string;
  hubjectNetwork: string;
  intermediary: string;
}

interface ReceiptTexts extends ReceiptLabels {
  status: Record<EmpReceipt['status'], string>;
  shareTitle: string;
  pdfSaved: string;
  error: string;
  pdfFailed: string;
  screenTitleShort: string;
  loadFailed: string;
  screenTitle: string;
  shortfallNote: string;
  noPrice: string;
  insufficientCredit: string;
  stillCharging: string;
  awaitingCdr: string;
  note: string;
  savePdf: string;
}

const TEXTS: Record<Language, ReceiptTexts> = {
  cz: {
    date: 'Datum',
    start: 'Začátek',
    end: 'Konec',
    duration: 'Doba nabíjení',
    energy: 'Energie',
    cpoTariff: 'Tarif operátora',
    operatorPrice: 'Cena operátora',
    energyLower: 'energie',
    timeFee: 'Poplatek za čas (operátor)',
    markup: 'Roamingová přirážka ZAspot',
    taxBase: 'Základ daně',
    vat: 'DPH 21 %',
    total: 'Celkem',
    paidFromCredit: 'Uhrazeno z kreditu',
    remaining: 'Zbývá doplatit',
    totalDeducted: 'Celkem odečteno z kreditu',
    docTitle: 'Doklad o roamingovém nabíjení',
    hubjectNetwork: 'síť Hubject',
    intermediary: 'Zprostředkovatel roamingu',
    status: {
      billed: 'Zaúčtováno',
      pending: 'Čeká na vyúčtování',
      no_price: 'Čeká na cenu operátora',
      insufficient_credit: 'Čeká na dobití kreditu',
      active: 'Probíhá',
      failed: 'Nezdařilo se',
    },
    shareTitle: 'Doklad o nabíjení',
    pdfSaved: 'PDF uloženo',
    error: 'Chyba',
    pdfFailed: 'PDF se nepodařilo vytvořit.',
    screenTitleShort: 'Doklad',
    loadFailed: 'Doklad se nepodařilo načíst.',
    screenTitle: 'Doklad o roamingu',
    shortfallNote: 'Nedoplatek se strhne automaticky při příštím dobití kreditu. Do té doby nelze zahájit další nabíjení.',
    noPrice: 'Operátor zatím nezveřejnil cenu pro tuto stanici. Částka bude odečtena z kreditu, jakmile bude cena doplněna; poté zde uvidíte kompletní rozpis.',
    insufficientCredit: 'Na kreditu není dostatek prostředků. Po dobití se částka odečte automaticky.',
    stillCharging: 'Nabíjení stále probíhá.',
    awaitingCdr: 'Vyúčtování proběhne po přijetí záznamu (CDR) od operátora, obvykle do několika minut po ukončení.',
    note: 'Cena operátora je jeho veřejný tarif přepočtený na Kč (někteří operátoři účtují navíc poplatek za minutu nabíjení). Roamingová přirážka pokrývá zprostředkování přes síť Hubject. Částky jsou včetně DPH.',
    savePdf: 'Uložit / sdílet PDF',
  },
  en: {
    date: 'Date',
    start: 'Start',
    end: 'End',
    duration: 'Charging duration',
    energy: 'Energy',
    cpoTariff: 'Operator tariff',
    operatorPrice: 'Operator price',
    energyLower: 'energy',
    timeFee: 'Time fee (operator)',
    markup: 'ZAspot roaming surcharge',
    taxBase: 'Tax base',
    vat: 'VAT 21%',
    total: 'Total',
    paidFromCredit: 'Paid from credit',
    remaining: 'Outstanding',
    totalDeducted: 'Total deducted from credit',
    docTitle: 'Roaming charging receipt',
    hubjectNetwork: 'Hubject network',
    intermediary: 'Roaming intermediary',
    status: {
      billed: 'Billed',
      pending: 'Awaiting billing',
      no_price: 'Awaiting operator price',
      insufficient_credit: 'Awaiting credit top-up',
      active: 'In progress',
      failed: 'Failed',
    },
    shareTitle: 'Charging receipt',
    pdfSaved: 'PDF saved',
    error: 'Error',
    pdfFailed: 'The PDF could not be created.',
    screenTitleShort: 'Receipt',
    loadFailed: 'The receipt could not be loaded.',
    screenTitle: 'Roaming receipt',
    shortfallNote: 'The outstanding amount is deducted automatically with your next credit top-up. Until then, no new charging can be started.',
    noPrice: 'The operator has not yet published a price for this station. The amount will be deducted from your credit once the price is available; you will then see the full breakdown here.',
    insufficientCredit: 'There is not enough credit. The amount is deducted automatically after you top up.',
    stillCharging: 'Charging is still in progress.',
    awaitingCdr: 'Billing takes place once the charge detail record (CDR) is received from the operator, usually within a few minutes after charging ends.',
    note: 'The operator price is its public tariff converted to CZK (some operators also charge a per-minute fee). The roaming surcharge covers the service via the Hubject network. Amounts include VAT.',
    savePdf: 'Save / share PDF',
  },
  de: {
    date: 'Datum',
    start: 'Beginn',
    end: 'Ende',
    duration: 'Ladedauer',
    energy: 'Energie',
    cpoTariff: 'Tarif des Betreibers',
    operatorPrice: 'Preis des Betreibers',
    energyLower: 'Energie',
    timeFee: 'Zeitgebühr (Betreiber)',
    markup: 'ZAspot-Roaming-Aufschlag',
    taxBase: 'Bemessungsgrundlage',
    vat: 'MwSt. 21 %',
    total: 'Gesamt',
    paidFromCredit: 'Vom Guthaben bezahlt',
    remaining: 'Offener Betrag',
    totalDeducted: 'Insgesamt vom Guthaben abgezogen',
    docTitle: 'Beleg über Roaming-Ladevorgang',
    hubjectNetwork: 'Hubject-Netz',
    intermediary: 'Roaming-Vermittler',
    status: {
      billed: 'Abgerechnet',
      pending: 'Abrechnung ausstehend',
      no_price: 'Preis des Betreibers ausstehend',
      insufficient_credit: 'Guthabenaufladung ausstehend',
      active: 'Läuft',
      failed: 'Fehlgeschlagen',
    },
    shareTitle: 'Ladebeleg',
    pdfSaved: 'PDF gespeichert',
    error: 'Fehler',
    pdfFailed: 'Das PDF konnte nicht erstellt werden.',
    screenTitleShort: 'Beleg',
    loadFailed: 'Der Beleg konnte nicht geladen werden.',
    screenTitle: 'Roaming-Beleg',
    shortfallNote: 'Der offene Betrag wird bei der nächsten Guthabenaufladung automatisch abgezogen. Bis dahin kann kein weiterer Ladevorgang gestartet werden.',
    noPrice: 'Der Betreiber hat für diese Ladestation noch keinen Preis veröffentlicht. Der Betrag wird von Ihrem Guthaben abgezogen, sobald der Preis vorliegt; danach sehen Sie hier die vollständige Aufschlüsselung.',
    insufficientCredit: 'Ihr Guthaben reicht nicht aus. Nach dem Aufladen wird der Betrag automatisch abgezogen.',
    stillCharging: 'Der Ladevorgang läuft noch.',
    awaitingCdr: 'Die Abrechnung erfolgt nach Eingang des Ladedatensatzes (CDR) vom Betreiber, in der Regel wenige Minuten nach Ende des Ladevorgangs.',
    note: 'Der Preis des Betreibers ist sein öffentlicher Tarif, umgerechnet in Kč (einige Betreiber berechnen zusätzlich eine Gebühr pro Lademinute). Der Roaming-Aufschlag deckt die Vermittlung über das Hubject-Netz ab. Beträge inkl. MwSt.',
    savePdf: 'PDF speichern / teilen',
  },
  pl: {
    date: 'Data',
    start: 'Początek',
    end: 'Koniec',
    duration: 'Czas ładowania',
    energy: 'Energia',
    cpoTariff: 'Taryfa operatora',
    operatorPrice: 'Cena operatora',
    energyLower: 'energia',
    timeFee: 'Opłata za czas (operator)',
    markup: 'Dopłata roamingowa ZAspot',
    taxBase: 'Podstawa opodatkowania',
    vat: 'VAT 21%',
    total: 'Razem',
    paidFromCredit: 'Zapłacono ze środków',
    remaining: 'Pozostało do zapłaty',
    totalDeducted: 'Łącznie pobrano ze środków',
    docTitle: 'Dokument ładowania w roamingu',
    hubjectNetwork: 'sieć Hubject',
    intermediary: 'Pośrednik roamingu',
    status: {
      billed: 'Rozliczono',
      pending: 'Oczekuje na rozliczenie',
      no_price: 'Oczekuje na cenę operatora',
      insufficient_credit: 'Oczekuje na doładowanie środków',
      active: 'W toku',
      failed: 'Nie powiodło się',
    },
    shareTitle: 'Dokument ładowania',
    pdfSaved: 'Zapisano PDF',
    error: 'Błąd',
    pdfFailed: 'Nie udało się utworzyć pliku PDF.',
    screenTitleShort: 'Dokument',
    loadFailed: 'Nie udało się wczytać dokumentu.',
    screenTitle: 'Dokument roamingu',
    shortfallNote: 'Zaległość zostanie potrącona automatycznie przy następnym doładowaniu środków. Do tego czasu nie można rozpocząć kolejnego ładowania.',
    noPrice: 'Operator nie opublikował jeszcze ceny dla tej stacji. Kwota zostanie pobrana ze środków, gdy cena zostanie uzupełniona; wtedy zobaczysz tu pełne zestawienie.',
    insufficientCredit: 'Brak wystarczających środków. Po doładowaniu kwota zostanie pobrana automatycznie.',
    stillCharging: 'Ładowanie nadal trwa.',
    awaitingCdr: 'Rozliczenie nastąpi po otrzymaniu rekordu ładowania (CDR) od operatora, zwykle w ciągu kilku minut po zakończeniu.',
    note: 'Cena operatora to jego publiczna taryfa przeliczona na Kč (niektórzy operatorzy pobierają dodatkowo opłatę za minutę ładowania). Dopłata roamingowa pokrywa pośrednictwo w sieci Hubject. Kwoty zawierają VAT.',
    savePdf: 'Zapisz / udostępnij PDF',
  },
  hr: {
    date: 'Datum',
    start: 'Početak',
    end: 'Kraj',
    duration: 'Trajanje punjenja',
    energy: 'Energija',
    cpoTariff: 'Tarifa operatera',
    operatorPrice: 'Cijena operatera',
    energyLower: 'energija',
    timeFee: 'Naknada za vrijeme (operater)',
    markup: 'ZAspot roaming naknada',
    taxBase: 'Porezna osnovica',
    vat: 'PDV 21 %',
    total: 'Ukupno',
    paidFromCredit: 'Plaćeno iz kredita',
    remaining: 'Preostaje za platiti',
    totalDeducted: 'Ukupno oduzeto od kredita',
    docTitle: 'Potvrda o roaming punjenju',
    hubjectNetwork: 'mreža Hubject',
    intermediary: 'Posrednik roaminga',
    status: {
      billed: 'Obračunato',
      pending: 'Čeka obračun',
      no_price: 'Čeka cijenu operatera',
      insufficient_credit: 'Čeka nadoplatu kredita',
      active: 'U tijeku',
      failed: 'Nije uspjelo',
    },
    shareTitle: 'Potvrda o punjenju',
    pdfSaved: 'PDF je spremljen',
    error: 'Pogreška',
    pdfFailed: 'PDF nije bilo moguće izraditi.',
    screenTitleShort: 'Potvrda',
    loadFailed: 'Potvrdu nije bilo moguće učitati.',
    screenTitle: 'Potvrda o roamingu',
    shortfallNote: 'Dugovanje će se automatski naplatiti pri sljedećoj nadoplati kredita. Do tada nije moguće pokrenuti novo punjenje.',
    noPrice: 'Operater još nije objavio cijenu za ovu punionicu. Iznos će se oduzeti od kredita čim cijena bude dostupna; tada ćete ovdje vidjeti potpuni pregled.',
    insufficientCredit: 'Na kreditu nema dovoljno sredstava. Nakon nadoplate iznos će se oduzeti automatski.',
    stillCharging: 'Punjenje je još u tijeku.',
    awaitingCdr: 'Obračun se provodi nakon primitka zapisa o punjenju (CDR) od operatera, obično unutar nekoliko minuta nakon završetka.',
    note: 'Cijena operatera njegova je javna tarifa preračunata u Kč (neki operateri dodatno naplaćuju naknadu po minuti punjenja). Roaming naknada pokriva posredovanje putem mreže Hubject. Iznosi uključuju PDV.',
    savePdf: 'Spremi / podijeli PDF',
  },
};

/**
 * PDF labels: the receipt stays legally Czech, so for other languages every
 * label is printed bilingually ("Základ daně / Tax base").
 */
function pdfLabels(language: Language): ReceiptLabels {
  const cz = TEXTS.cz;
  const tl = TEXTS[language];
  if (language === 'cz') return cz;
  const out = {} as ReceiptLabels;
  (Object.keys(cz) as Array<keyof ReceiptLabels>).forEach((k) => {
    if (typeof cz[k] !== 'string') return;
    const a = cz[k] as string;
    const b = tl[k] as string;
    (out as unknown as Record<string, string>)[k] = a === b ? a : `${a} / ${b}`;
  });
  return out;
}

export default function EmpReceiptScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { colors } = useTheme();
  const { language } = useLanguage();
  const tx = TEXTS[language];
  const locale = getLocale(language);
  const dec = (n: number, d: number) => (language === 'en' ? n.toFixed(d) : n.toFixed(d).replace('.', ','));
  const czk = (n: number | null | undefined, d = 2) => (n == null ? '–' : `${dec(n, d)} Kč`);
  const perKwh = (n: number | null | undefined) => (n == null ? '–' : `${dec(n, 2)} Kč/kWh`);
  const fmtDate = (s: string | null) => (s ? formatDbDate(s, locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '–');
  const fmtTime = (s: string | null) => (s ? formatDbTime(s, locale, { hour: '2-digit', minute: '2-digit' }) : '–');
  const [receipt, setReceipt] = useState<EmpReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPdf, setSavingPdf] = useState(false);

  useEffect(() => {
    (async () => {
      if (!sessionId) return;
      const res = await fetchEmpReceipt(sessionId);
      if (res.ok && res.data?.receipt) setReceipt(res.data.receipt);
      setLoading(false);
    })();
  }, [sessionId]);

  const rows = (r: EmpReceipt, L: ReceiptLabels = tx): Array<[string, string, boolean?]> => {
    const out: Array<[string, string, boolean?]> = [
      [L.date, fmtDate(r.startedAt)],
      [L.start, fmtTime(r.startedAt)],
      [L.end, fmtTime(r.endedAt)],
      [L.duration, r.durationMinutes != null ? `${r.durationMinutes} min` : '–'],
      [L.energy, r.energyKwh != null ? `${dec(r.energyKwh, 3)} kWh` : '–'],
    ];
    if (r.cpoPriceOriginal != null && r.cpoCurrencyOriginal && r.cpoCurrencyOriginal !== 'CZK') {
      out.push([L.cpoTariff, `${dec(r.cpoPriceOriginal, 2)} ${r.cpoCurrencyOriginal}/kWh`]);
    }
    return out;
  };

  const priceRows = (r: EmpReceipt, L: ReceiptLabels = tx): Array<[string, string, boolean?]> => [
    [`${L.operatorPrice} (${r.operatorName || r.operatorId || 'CPO'})`, perKwh(r.cpoPriceCzkKwh)],
    [`   × ${L.energyLower}`, czk(r.cpoCostCzk)],
    ...((r.cpoTimeCostCzk ?? 0) > 0
      ? ([
          [L.timeFee, `${dec(r.cpoPriceCzkMin ?? 0, 2)} Kč/min`],
          [`   × ${r.chargingMinutes ?? 0} min`, czk(r.cpoTimeCostCzk)],
        ] as Array<[string, string, boolean?]>)
      : []),
    [L.markup, perKwh(r.markupCzkKwh)],
    // Trailing space keeps the React key unique vs. the CPO "× energy" row.
    [`   × ${L.energyLower} `, czk(r.markupCostCzk)],
    [L.taxBase, czk(r.totalNetCzk)],
    [L.vat, czk(r.vatCzk)],
    ...((r.shortfallCzk ?? 0) > 0
      ? ([
          [L.total, czk(r.totalCzk), true],
          [L.paidFromCredit, czk((r.totalCzk ?? 0) - (r.shortfallCzk ?? 0))],
          [L.remaining, czk(r.shortfallCzk ?? 0), true],
        ] as Array<[string, string, boolean?]>)
      : ([[L.totalDeducted, czk(r.totalCzk), true]] as Array<[string, string, boolean?]>)),
  ];

  const buildHtml = (r: EmpReceipt) => {
    const L = pdfLabels(language);
    const stColor = STATUS_COLOR[r.status];
    const stLabel = language === 'cz' ? TEXTS.cz.status[r.status] : `${TEXTS.cz.status[r.status]} / ${tx.status[r.status]}`;
    const line = ([k, v, bold]: [string, string, boolean?]) =>
      `<div class="row"><span class="label">${k}</span><span class="val${bold ? ' total' : ''}">${v}</span></div>`;
    return `<!DOCTYPE html><html lang="${language === 'cz' ? 'cs' : language}"><head><meta charset="utf-8"/><title>ZAspot eRoaming ${r.receiptNumber}</title>
<style>
 @page{size:A4;margin:16mm} body{font-family:-apple-system,"Segoe UI",Roboto,sans-serif;color:#111;line-height:1.4}
 h1{color:#16A34A;margin:0 0 4px;font-size:26px} .brand{display:flex;align-items:center;gap:12px;margin-bottom:4px}
 .brand img{width:44px;height:44px;border-radius:10px} .sub{color:#6B7280;font-size:13px;margin-bottom:24px}
 .card{border:1px solid #E5E7EB;border-radius:12px;padding:20px;margin-bottom:16px}
 .row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #F3F4F6} .row:last-child{border-bottom:none}
 .label{color:#6B7280;font-size:13px;white-space:pre} .val{color:#111827;font-weight:600;font-size:14px}
 .total{font-size:20px;color:#16A34A;font-weight:700} .station{font-size:18px;font-weight:700;margin-bottom:4px}
 .station-id{color:#6B7280;font-size:12px;margin-bottom:16px}
 .badge{display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:600;background:${stColor}22;color:${stColor}}
 .footer{text-align:center;color:#9CA3AF;font-size:11px;margin-top:24px}
</style></head><body>
<div class="brand"><img src="https://www.zaspot.cz/images/LogoZ.png" alt="ZAspot"/><h1>ZAspot</h1></div>
<div class="sub">${L.docTitle} ${r.receiptNumber} · <span class="badge">${stLabel}</span></div>
<div class="card"><div class="station">${r.stationName || r.evseId}</div>
<div class="station-id">${r.operatorName || r.operatorId || ''} · ${r.evseId} · ${L.hubjectNetwork}</div>
${rows(r, L).map(line).join('')}</div>
<div class="card">${priceRows(r, L).map(line).join('')}</div>
<div class="footer">${L.intermediary}: ${r.zaspotInvoiceName ?? 'ZAspot.eu - S.B.A.'} · IČO 09873236 · DIČ CZ09873236<br/>
Štefánikova 605/46b, 612 00 Brno · zaspot.cz · Hubject session ${r.hubjectSessionId ?? ''}</div>
</body></html>`;
  };

  const handleSavePdf = async () => {
    if (!receipt) return;
    setSavingPdf(true);
    try {
      const { uri } = await Print.printToFileAsync({ html: buildHtml(receipt), base64: false });
      let finalUri = uri;
      try {
        const dest = new File(Paths.cache, `ZAspot-eRoaming-${receipt.receiptNumber}.pdf`);
        if (dest.exists) dest.delete();
        new File(uri).move(dest);
        finalUri = dest.uri;
      } catch { /* keep original uri */ }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(finalUri, { UTI: 'com.adobe.pdf', mimeType: 'application/pdf', dialogTitle: tx.shareTitle });
      } else {
        Alert.alert(tx.pdfSaved, finalUri);
      }
    } catch (e) {
      Alert.alert(tx.error, tx.pdfFailed);
    } finally {
      setSavingPdf(false);
    }
  };

  if (loading) return <ActivityIndicator style={{ flex: 1 }} color={Colors.brand.accentGreen} />;
  if (!receipt) {
    return (
      <>
        <Stack.Screen options={{ title: tx.screenTitleShort, headerShown: true }} />
        <View style={[styles.center, { backgroundColor: colors.background }]}>
          <Ionicons name="receipt-outline" size={44} color={colors.textMuted} />
          <Text style={{ color: colors.textMuted, marginTop: 10 }}>{tx.loadFailed}</Text>
        </View>
      </>
    );
  }

  const st = { color: STATUS_COLOR[receipt.status], label: tx.status[receipt.status] };
  const Row = ({ k, v, bold }: { k: string; v: string; bold?: boolean }) => (
    <View style={[styles.row, { borderBottomColor: colors.borderLight }]}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{k}</Text>
      <Text style={[styles.val, { color: bold ? Colors.brand.accentGreen : colors.text }, bold && styles.valTotal]}>{v}</Text>
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: tx.screenTitle, headerShown: true }} />
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={styles.headRow}>
              <Text style={[styles.number, { color: colors.textMuted }]}>{receipt.receiptNumber}</Text>
              <View style={[styles.badge, { backgroundColor: st.color + '22' }]}>
                <Text style={{ color: st.color, fontSize: 11, fontWeight: '700' }}>{st.label}</Text>
              </View>
            </View>
            <Text style={[styles.station, { color: colors.text }]}>{receipt.stationName || receipt.evseId}</Text>
            <Text style={[styles.stationId, { color: colors.textMuted }]}>
              {receipt.operatorName || receipt.operatorId} · {receipt.evseId} · {tx.hubjectNetwork}
            </Text>
            {rows(receipt).map(([k, v]) => <Row key={k} k={k} v={v} />)}
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            {receipt.status === 'billed' || (receipt.status === 'insufficient_credit' && receipt.totalCzk != null) ? (
              <>
                {priceRows(receipt).map(([k, v, bold]) => <Row key={k} k={k} v={v} bold={bold} />)}
                {(receipt.shortfallCzk ?? 0) > 0 && (
                  <Text style={{ color: '#DC2626', fontSize: 13, lineHeight: 18, marginTop: 8 }}>
                    {tx.shortfallNote}
                  </Text>
                )}
              </>
            ) : (
              <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18 }}>
                {receipt.status === 'no_price'
                  ? tx.noPrice
                  : receipt.status === 'insufficient_credit'
                  ? tx.insufficientCredit
                  : receipt.status === 'active'
                  ? tx.stillCharging
                  : tx.awaitingCdr}
              </Text>
            )}
          </View>

          <Text style={[styles.note, { color: colors.textMuted }]}>
            {tx.note}
          </Text>

          <TouchableOpacity
            style={[styles.pdfButton, { backgroundColor: Colors.brand.accentGreen, opacity: savingPdf ? 0.7 : 1 }]}
            onPress={handleSavePdf}
            disabled={savingPdf}
          >
            {savingPdf ? <ActivityIndicator color="#fff" /> : (
              <>
                <Ionicons name="document-text-outline" size={18} color="#fff" />
                <Text style={styles.pdfButtonText}>{tx.savePdf}</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 40 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, marginBottom: 14 },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  number: { fontSize: 12, fontWeight: '600', letterSpacing: 0.5 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  station: { fontSize: 18, fontWeight: '700' },
  stationId: { fontSize: 12, marginTop: 2, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { fontSize: 13, flex: 1, paddingRight: 8 },
  val: { fontSize: 14, fontWeight: '600' },
  valTotal: { fontSize: 18, fontWeight: '800' },
  note: { fontSize: 12, lineHeight: 17, marginBottom: 16, marginHorizontal: 4 },
  pdfButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, paddingVertical: 14 },
  pdfButtonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
