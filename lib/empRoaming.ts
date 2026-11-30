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

/** Human label for the confirm dialog, e.g. "CCS · 150 kW · free". */
export function describeEvse(e: EmpEvse, language: Language): string {
  const tx = TEXTS[language];
  const plug = e.plugs[0] ? shortPlug(e.plugs[0]) : (e.power_type ?? tx.connector);
  const power = e.power_kw != null ? `${Math.round(e.power_kw)} kW` : '';
  const st = String(e.current_status ?? '').toLowerCase();
  const status = st === 'available' ? tx.free : (st === 'occupied' || st === 'charging') ? tx.occupied : st === 'outofservice' ? tx.outOfService : '';
  return [plug, power, status].filter(Boolean).join(' · ');
}

function shortPlug(p: string): string {
  const s = p.toLowerCase();
  if (s.includes('ccs')) return 'CCS';
  if (s.includes('chademo')) return 'CHAdeMO';
  if (s.includes('type 2')) return 'Type 2';
  if (s.includes('type 1')) return 'Type 1';
  if (s.includes('schuko') || s.includes('type f')) return 'Schuko';
  return p;
}

/** Localized error text for a failed empRemoteStart() (non-402/409 case). */
export function remoteStartErrorMessage(
  data: { reason?: string; hubject_code?: string | null } | undefined,
  language: Language,
): string {
  const tx = TEXTS[language];
  if (data?.reason === 'emp_not_activated') {
    // Hubject code 210 is returned by the CPO's backend: our EMP subscription
    // exists, but the operator has not yet created CZ-ZAS in their system.
    return tx.notActivated;
  }
  if (data?.reason === 'no_ev_connected') {
    // OICP 510: this operator only accepts a start once the cable is in the car.
    return tx.noEv;
  }
  if (data?.reason === 'hubject_rejected') {
    return tx.hubjectRejected(data.hubject_code ?? '?');
  }
  return tx.operatorRejected;
}
