/**
 * EMP roaming helpers shared by the map card and the emp-stations screen.
 *
 *  - pickEvseForStart(): a grouped Hubject site carries several EVSEs (e.g. 1× AC
 *    22 kW + 2× DC 150 kW). Starting blindly on the representative EVSE fails when
 *    that connector is occupied, so prefer a free one (highest power first).
 *  - remoteStartErrorMessage(): Hubject can reject before the CPO is even asked
 *    (code 210 "set up your EMSP account first" while our account is being
 *    activated). Don't blame the operator for that.
 */
import type { EmpEvse, EmpStation } from './v2Features';
import type { Language } from '../constants/translations';

const TEXTS: Record<Language, {
  connector: string; free: string; occupied: string; outOfService: string;
  notActivated: string; noEv: string; hubjectRejected: (code: string) => string; operatorRejected: string;
  stationBusy: string; stationOutOfService: string; stationUnreachable: string; stationUnknown: string;
  noAnswer: string; notStarted: string; expired: string; chargerError: string;
  serviceUnavailable: string; noConnection: string;
}> = {
  cz: {
    connector: 'Konektor',
    free: 'volný',
    occupied: 'obsazený',
    outOfService: 'mimo provoz',
    notActivated: 'Tento operátor zatím nemá ZAspot ve svém systému aktivovaný (nové partnerství, aktivace probíhá). Zkuste jinou stanici nebo to zopakujte za pár dní.',
    noEv: 'Stanice nevidí připojené vozidlo. Nejdřív zapojte kabel do auta a potom spusťte nabíjení znovu.',
    hubjectRejected: (c) => `Roamingová platforma požadavek odmítla (kód ${c}). Zkuste to znovu nebo vyberte jinou stanici.`,
    operatorRejected: 'Operátor stanice požadavek odmítl. Zkuste to znovu nebo vyberte jinou stanici.',
    stationBusy: 'Konektor je právě obsazený nebo rezervovaný. Vyberte jiný konektor nebo to zkuste později.',
    stationOutOfService: 'Stanice hlásí, že je mimo provoz. Vyberte prosím jinou stanici.',
    stationUnreachable: 'Operátor se se stanicí nedokázal spojit. Zkuste to za chvíli znovu nebo vyberte jinou stanici.',
    stationUnknown: 'Tuto stanici teď nelze přes roaming spustit. Vyberte prosím jinou stanici.',
    noAnswer: 'Operátor stanice neodpověděl. Pokud stanice přesto začne nabíjet, nabíjení se vyúčtuje jako obvykle. Jinak to prosím zkuste znovu.',
    notStarted: 'Operátor start přijal, ale nabíjení nezačalo. Zkontrolujte, že je kabel zapojený v autě a že jste zvolili konektor, do kterého je auto připojené, a spusťte nabíjení znovu.',
    expired: 'Relace byla uzavřena, protože operátor žádné nabíjení nenahlásil.',
    chargerError: 'Stanice nahlásila chybu a nabíjení nespustila. Zkontrolujte kabel nebo vyberte jinou stanici.',
    serviceUnavailable: 'Roaming je dočasně nedostupný. Zkuste to prosím za chvíli znovu.',
    noConnection: 'Server neodpověděl (slabé připojení?). Než to zkusíte znovu, zkontrolujte na obrazovce eRoaming, zda se nabíjení nespustilo.',
  },
  en: {
    connector: 'Connector',
    free: 'available',
    occupied: 'occupied',
    outOfService: 'out of service',
    notActivated: 'This operator has not yet activated ZAspot in its system (new partnership, activation in progress). Try another station or try again in a few days.',
    noEv: 'The station does not detect a connected vehicle. Plug the cable into the car first, then start charging again.',
    hubjectRejected: (c) => `The roaming platform rejected the request (code ${c}). Try again or choose another station.`,
    operatorRejected: 'The station operator rejected the request. Try again or choose another station.',
    stationBusy: 'This connector is in use or reserved. Choose another connector or try again later.',
    stationOutOfService: 'The station reports that it is out of service. Please choose another station.',
    stationUnreachable: 'The operator could not reach the station. Try again in a moment or choose another station.',
    stationUnknown: 'This station cannot be started through roaming at the moment. Please choose another station.',
    noAnswer: 'The station operator did not answer. If the station starts charging anyway, the charge is billed as usual. Otherwise please try again.',
    notStarted: 'The operator accepted the start, but charging did not begin. Check that the cable is plugged into the car and that you chose the connector your car is on, then start again.',
    expired: 'The session was closed because the operator never reported a charge.',
    chargerError: 'The station reported an error and did not start charging. Check the cable or choose another station.',
    serviceUnavailable: 'Roaming is temporarily unavailable. Please try again in a moment.',
    noConnection: 'No answer from the server (weak connection?). Before you try again, check on the eRoaming screen whether the charge has started.',
  },
  de: {
    connector: 'Anschluss',
    free: 'frei',
    occupied: 'belegt',
    outOfService: 'außer Betrieb',
    notActivated: 'Dieser Betreiber hat ZAspot in seinem System noch nicht freigeschaltet (neue Partnerschaft, Aktivierung läuft). Versuchen Sie eine andere Ladestation oder versuchen Sie es in ein paar Tagen erneut.',
    noEv: 'Die Ladestation erkennt kein angeschlossenes Fahrzeug. Stecken Sie zuerst das Kabel ins Auto und starten Sie den Ladevorgang dann erneut.',
    hubjectRejected: (c) => `Die Roaming-Plattform hat die Anfrage abgelehnt (Code ${c}). Versuchen Sie es erneut oder wählen Sie eine andere Ladestation.`,
    operatorRejected: 'Der Betreiber der Ladestation hat die Anfrage abgelehnt. Versuchen Sie es erneut oder wählen Sie eine andere Ladestation.',
    stationBusy: 'Dieser Anschluss ist belegt oder reserviert. Wählen Sie einen anderen Anschluss oder versuchen Sie es später erneut.',
    stationOutOfService: 'Die Ladestation meldet, dass sie außer Betrieb ist. Bitte wählen Sie eine andere Ladestation.',
    stationUnreachable: 'Der Betreiber konnte die Ladestation nicht erreichen. Versuchen Sie es gleich noch einmal oder wählen Sie eine andere Ladestation.',
    stationUnknown: 'Diese Ladestation lässt sich derzeit nicht über Roaming starten. Bitte wählen Sie eine andere Ladestation.',
    noAnswer: 'Der Betreiber der Ladestation hat nicht geantwortet. Startet die Ladestation trotzdem, wird der Ladevorgang wie gewohnt abgerechnet. Andernfalls versuchen Sie es bitte erneut.',
    notStarted: 'Der Betreiber hat den Start angenommen, aber der Ladevorgang hat nicht begonnen. Prüfen Sie, ob das Kabel im Auto steckt und ob Sie den Anschluss gewählt haben, an dem Ihr Fahrzeug hängt, und starten Sie erneut.',
    expired: 'Die Sitzung wurde geschlossen, weil der Betreiber keinen Ladevorgang gemeldet hat.',
    chargerError: 'Die Ladestation hat einen Fehler gemeldet und den Ladevorgang nicht gestartet. Prüfen Sie das Kabel oder wählen Sie eine andere Ladestation.',
    serviceUnavailable: 'Roaming ist vorübergehend nicht verfügbar. Bitte versuchen Sie es gleich noch einmal.',
    noConnection: 'Keine Antwort vom Server (schwache Verbindung?). Prüfen Sie im Bereich eRoaming, ob der Ladevorgang gestartet wurde, bevor Sie es erneut versuchen.',
  },
  pl: {
    connector: 'Złącze',
    free: 'wolne',
    occupied: 'zajęte',
    outOfService: 'nieczynne',
    notActivated: 'Ten operator nie aktywował jeszcze ZAspot w swoim systemie (nowe partnerstwo, aktywacja w toku). Wybierz inną stację lub spróbuj ponownie za kilka dni.',
    noEv: 'Stacja nie wykrywa podłączonego pojazdu. Najpierw podłącz kabel do samochodu, a następnie ponownie rozpocznij ładowanie.',
    hubjectRejected: (c) => `Platforma roamingowa odrzuciła żądanie (kod ${c}). Spróbuj ponownie lub wybierz inną stację.`,
    operatorRejected: 'Operator stacji odrzucił żądanie. Spróbuj ponownie lub wybierz inną stację.',
    stationBusy: 'To złącze jest zajęte lub zarezerwowane. Wybierz inne złącze lub spróbuj ponownie później.',
    stationOutOfService: 'Stacja zgłasza, że jest nieczynna. Wybierz inną stację.',
    stationUnreachable: 'Operator nie mógł połączyć się ze stacją. Spróbuj ponownie za chwilę lub wybierz inną stację.',
    stationUnknown: 'Tej stacji nie można obecnie uruchomić przez roaming. Wybierz inną stację.',
    noAnswer: 'Operator stacji nie odpowiedział. Jeśli stacja mimo to rozpocznie ładowanie, zostanie ono rozliczone jak zwykle. W przeciwnym razie spróbuj ponownie.',
    notStarted: 'Operator przyjął start, ale ładowanie się nie rozpoczęło. Sprawdź, czy kabel jest podłączony do samochodu i czy wybrano złącze, do którego podłączony jest pojazd, a następnie uruchom ładowanie ponownie.',
    expired: 'Sesja została zamknięta, ponieważ operator nie zgłosił ładowania.',
    chargerError: 'Stacja zgłosiła błąd i nie rozpoczęła ładowania. Sprawdź kabel lub wybierz inną stację.',
    serviceUnavailable: 'Roaming jest chwilowo niedostępny. Spróbuj ponownie za chwilę.',
    noConnection: 'Brak odpowiedzi serwera (słabe połączenie?). Zanim spróbujesz ponownie, sprawdź na ekranie eRoaming, czy ładowanie się rozpoczęło.',
  },
  hr: {
    connector: 'Konektor',
    free: 'slobodan',
    occupied: 'zauzet',
    outOfService: 'izvan funkcije',
    notActivated: 'Ovaj operater još nije aktivirao ZAspot u svom sustavu (novo partnerstvo, aktivacija je u tijeku). Pokušajte s drugom punionicom ili ponovno za nekoliko dana.',
    noEv: 'Punionica ne prepoznaje priključeno vozilo. Najprije priključite kabel u automobil, a zatim ponovno pokrenite punjenje.',
    hubjectRejected: (c) => `Roaming platforma odbila je zahtjev (kod ${c}). Pokušajte ponovno ili odaberite drugu punionicu.`,
    operatorRejected: 'Operater punionice odbio je zahtjev. Pokušajte ponovno ili odaberite drugu punionicu.',
    stationBusy: 'Ovaj je konektor zauzet ili rezerviran. Odaberite drugi konektor ili pokušajte ponovno kasnije.',
    stationOutOfService: 'Punionica javlja da je izvan funkcije. Odaberite drugu punionicu.',
    stationUnreachable: 'Operater nije uspio uspostaviti vezu s punionicom. Pokušajte ponovno za trenutak ili odaberite drugu punionicu.',
    stationUnknown: 'Ovu punionicu trenutačno nije moguće pokrenuti putem roaminga. Odaberite drugu punionicu.',
    noAnswer: 'Operater punionice nije odgovorio. Ako punionica ipak počne puniti, punjenje će se obračunati kao i obično. U suprotnom pokušajte ponovno.',
    notStarted: 'Operater je prihvatio pokretanje, ali punjenje nije započelo. Provjerite je li kabel priključen u automobil i jeste li odabrali priključak na koji je vozilo spojeno, pa pokrenite ponovno.',
    expired: 'Sesija je zatvorena jer operater nije prijavio punjenje.',
    chargerError: 'Punionica je prijavila pogrešku i nije pokrenula punjenje. Provjerite kabel ili odaberite drugu punionicu.',
    serviceUnavailable: 'Roaming je privremeno nedostupan. Pokušajte ponovno za trenutak.',
    noConnection: 'Poslužitelj nije odgovorio (slaba veza?). Prije ponovnog pokušaja provjerite na zaslonu eRoaming je li punjenje pokrenuto.',
  },
};

const STATUS_RANK: Record<string, number> = { available: 0, unknown: 1, reserved: 2, occupied: 3, charging: 3, outofservice: 4 };

function rank(e: EmpEvse): number {
  return STATUS_RANK[String(e.current_status ?? 'unknown').toLowerCase()] ?? 1;
}

/** Pick the EVSE to start on: free first, then highest power, then stable id order. */
export function pickEvseForStart(station: Pick<EmpStation, 'evse_id' | 'evses'>): EmpEvse | null {
  if (!station.evses || station.evses.length === 0) return null;
  const sorted = [...station.evses].sort(
    (a, b) => rank(a) - rank(b) || (b.power_kw ?? 0) - (a.power_kw ?? 0) || a.evse_id.localeCompare(b.evse_id)
  );
  return sorted[0];
}

/**
 * Every plug type found at a site, the representative's first. A site row
 * stands for all its charge points, but carries only the plug list of one (the
 * strongest): a site with CCS, CHAdeMO and Type 2 would read "CHAdeMO".
 */
export function sitePlugTypes(site: Pick<EmpStation, 'connectors' | 'evses'>): string[] {
  return Array.from(
    new Set([...site.connectors.map((c) => c.type), ...(site.evses ?? []).flatMap((e) => e.plugs)])
  );
}

/** Human label for the confirm dialog, e.g. "CCS · 150 kW · free". */
export function describeEvse(e: EmpEvse, language: Language): string {
  const tx = TEXTS[language];
  const plug = e.plugs[0] ? shortPlug(e.plugs[0]) : (e.power_type ?? tx.connector);
  const power = e.power_kw != null ? `${Math.round(e.power_kw)} kW` : '';
  const st = String(e.current_status ?? '').toLowerCase();
  const status = st === 'available' ? tx.free : (st === 'occupied' || st === 'charging') ? tx.occupied : st === 'outofservice' ? tx.outOfService : '';
  return [plug, power, status].filter(Boolean).join(' · ');
}

/**
 * Which charge point a session runs on, e.g. "#E00000068 · CHAdeMO · 50 kW".
 * The number is the last part of the EVSE id — what the start sheet shows and
 * what most chargers carry on a sticker. Plug and power are added when known.
 */
export function describeChargePoint(
  evseId: string,
  evse?: Pick<EmpEvse, 'plugs' | 'power_kw' | 'power_type'> | null
): string {
  const number = `#${evseId.split('*').pop()}`;
  if (!evse) return number;
  const plug = evse.plugs[0] ? shortPlug(evse.plugs[0]) : (evse.power_type ?? '');
  const power = evse.power_kw != null && evse.power_kw > 0 ? `${Math.round(evse.power_kw)} kW` : '';
  return [number, plug, power].filter(Boolean).join(' · ');
}

function shortPlug(p: string): string {
  const s = p.toLowerCase();
  if (s.includes('ccs')) return 'CCS';
  if (s.includes('chademo')) return 'CHAdeMO';
  if (s.includes('type 2') || s.includes('type2')) return 'Type 2';
  if (s.includes('type 1') || s.includes('type1')) return 'Type 1';
  if (s.includes('schuko') || s.includes('type f')) return 'Schuko';
  return p;
}

/**
 * Localized text for a roaming start that did not lead to a charge: a failed
 * empRemoteStart() (non-402/409 case) or a `lastFailed` from the session
 * endpoint. `status` is the HTTP status of the request; 0 = our own request
 * got no answer (no network), which says nothing about the operator.
 */
export function remoteStartErrorMessage(
  data: { reason?: string; hubject_code?: string | null } | undefined,
  language: Language,
  status?: number,
): string {
  const tx = TEXTS[language];
  if (status === 0) return tx.noConnection;
  // A server error without a reason is ours, not the operator's refusal.
  if (!data?.reason && status != null && status >= 500) return tx.serviceUnavailable;
  switch (data?.reason) {
    case 'emp_not_activated':
      // Hubject code 210 is returned by the CPO's backend: our EMP subscription
      // exists, but the operator has not yet created CZ-ZAS in their system.
      return tx.notActivated;
    case 'no_ev_connected':
      // OICP 510: this operator only accepts a start once the cable is in the car.
      return tx.noEv;
    case 'station_busy':
      return tx.stationBusy;
    case 'station_out_of_service':
      return tx.stationOutOfService;
    case 'station_unreachable':
      return tx.stationUnreachable;
    case 'station_unknown':
      return tx.stationUnknown;
    case 'no_answer':
      return tx.noAnswer;
    case 'not_started':
      return tx.notStarted;
    case 'expired':
      return tx.expired;
    case 'charger_error':
      return tx.chargerError;
    case 'service_unavailable':
      return tx.serviceUnavailable;
    case 'hubject_rejected':
      return tx.hubjectRejected(data.hubject_code ?? '?');
    default:
      return tx.operatorRejected;
  }
}
