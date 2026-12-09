/**
 * Stations API Client
 * Fetches charging station data from ZAspot backend REST API
 */
import { sitePlugTypes } from './empRoaming';
import { fetchEmpStations, type EmpStation } from './v2Features';

const API_BASE = 'https://www.zaspot.cz/api';

export interface OcppConnector {
  id: number;
  type: string;
  status: string;
  maxPowerKw?: number;
}

// Types for charging stations
export interface ChargingStation {
  id: string;
  // For ZAspot OCPP stations this is the OCPP charge_point_id (e.g. "CZ-ZAS-E00018").
  // Needed by /api/terminal-price to get the station-specific live price.
  external_id?: string | null;
  name: string;
  address: string;
  city: string | null;
  postal_code: string | null;
  country: string;
  latitude: number;
  longitude: number;
  type: 'AC' | 'DC';
  power_kw: number;
  price_per_kwh: number | null;
  /** Currency of price_per_kwh; undefined/null = CZK (ZAspot + public DB stations). */
  price_currency?: string | null;
  /** Hubject stations: what the customer pays per kWh in CZK (CPO price incl.
   *  VAT + roaming markup, computed server-side); preferred over local FX math. */
  price_czk_kwh?: number | null;
  /** Hubject stations: per-minute fee the CPO adds (CZK) and its grace minutes. */
  price_min_czk?: number | null;
  min_fee_after_min?: number | null;
  available: boolean;
  status: 'operational' | 'maintenance' | 'offline';
  operator: string | null;
  operator_phone: string | null;
  connector_types: string[];
  num_connectors: number;
  access_hours: string;
  // null = keine Angabe, false = gratis ("Zdarma"), true = kostenpflichtig
  parking_fee: boolean | null;
  description: string | null;
  // ZAspot-eigene OCPP-Stationen
  is_ocpp?: boolean;
  connectors?: OcppConnector[];
  // Hubject-Roaming-Standorte (id "emp-…"): alle Ladepunkte des Standorts,
  // damit der Start einen freien Konnektor wählen kann.
  emp_evses?: import('./v2Features').EmpEvse[];
  // Der Standort so, wie ihn die Roaming-API geliefert hat — die Karte reicht
  // ihn an den eRoaming-Bildschirm weiter (lib/empHandoff).
  emp_site?: import('./v2Features').EmpStation;
}

// Fetch all stations
export async function fetchStations(): Promise<ChargingStation[]> {
  // /charging-stations is a ~580 KB payload — cap it at 8s so a slow response
  // can't stall the home screen's nearby-stations load indefinitely.
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_BASE}/charging-stations`, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.stations || [];
  } catch (error) {
    console.error('Error fetching stations:', error);
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

// Fetch stations near a location
export async function fetchNearbyStations(
  latitude: number,
  longitude: number,
  radiusKm: number = 50
): Promise<ChargingStation[]> {
  try {
    // Fetch all stations and filter client-side (same bounding box logic as before)
    const stations = await fetchStations();

    const latDelta = radiusKm / 111;
    const lonDelta = radiusKm / (111 * Math.cos(latitude * Math.PI / 180));

    return stations.filter(s =>
      s.latitude >= latitude - latDelta &&
      s.latitude <= latitude + latDelta &&
      s.longitude >= longitude - lonDelta &&
      s.longitude <= longitude + lonDelta &&
      s.status === 'operational'
    );
  } catch (error) {
    console.error('Error fetching nearby stations:', error);
    return [];
  }
}

// Fetch ZAspot's own OCPP-connected stations (matches web charging-map default view)
export async function fetchOcppStations(): Promise<ChargingStation[]> {
  try {
    const res = await fetch(`${API_BASE}/ocpp/charge-points`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const chargePoints = json.chargePoints || [];

    return chargePoints
      // isPublic guard mirrors the web charging-map; the API already hides
      // private sites for non-owners, this is the second line of defence.
      .filter((cp: any) => cp.locationLat != null && cp.locationLng != null && cp.isPublic !== false)
      .map((cp: any): ChargingStation => {
        const physicalConnectors = (cp.connectors || []).filter(
          (c: any) => c.connectorId !== 0
        );
        const isDc = physicalConnectors.some((c: any) =>
          ['CCS', 'CCS1', 'CCS2', 'CHAdeMO', 'chademo'].includes(c.connectorType)
        );
        const isAvailable =
          cp.isOnline &&
          (physicalConnectors.length === 0 ||
            physicalConnectors.some((c: any) => c.status === 'Available'));

        return {
          id: cp.id || cp.chargePointId,
          // OCPP identity — keys the live price lookup (/ocpp/station-prices);
          // without it every ZAspot station shows "—" on the map.
          external_id: cp.chargePointId,
          name: cp.name || cp.chargePointId,
          address: cp.locationAddress || '',
          city: null,
          postal_code: null,
          country: 'CZ',
          latitude: Number(cp.locationLat),
          longitude: Number(cp.locationLng),
          type: isDc ? 'DC' : 'AC',
          power_kw: Number(cp.maxPowerKw) || 0,
          price_per_kwh: null,
          available: isAvailable,
          status: cp.isOnline ? 'operational' : 'offline',
          operator: 'ZAspot',
          operator_phone: '+420 770 103 103',
          connector_types: physicalConnectors
            .map((c: any) => c.connectorType)
            .filter(Boolean),
          num_connectors: physicalConnectors.length || 1,
          access_hours: '24/7',
          parking_fee: cp.parkingFee ?? null,
          description: null,
          is_ocpp: true,
          connectors: physicalConnectors
            .sort((a: any, b: any) => a.connectorId - b.connectorId)
            .map((c: any) => ({
              id: c.connectorId,
              type: c.connectorType,
              status: c.status || 'Unknown',
              maxPowerKw: c.maxPowerKw,
            })),
        };
      });
  } catch (error) {
    console.error('Error fetching OCPP stations:', error);
    return [];
  }
}

// Fetch single station by ID
export async function fetchStation(id: string): Promise<ChargingStation | null> {
  try {
    const res = await fetch(`${API_BASE}/charging-stations/${id}`);
    if (!res.ok) return null;
    const json = await res.json();
    return json.station || json || null;
  } catch (error) {
    console.error('Error fetching station:', error);
    return null;
  }
}

// Fetch multiple stations by IDs (for favorites)
export async function fetchStationsByIds(ids: string[]): Promise<ChargingStation[]> {
  if (ids.length === 0) return [];

  try {
    // Fetch all stations and filter by IDs
    const allStations = await fetchStations();
    const stationMap = new Map(allStations.map(s => [s.id, s]));

    // Maintain the order of the input IDs
    return ids.map(id => stationMap.get(id)).filter((s): s is ChargingStation => s !== undefined);
  } catch (error) {
    console.error('Error fetching stations by IDs:', error);
    return [];
  }
}

/** Luftlinie in km (Haversine). */
export function distanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export type NearbyKind = 'ocpp' | 'roaming' | 'directory';

/**
 * Whether a charge point is free at a station, as far as anyone reports it:
 *   free      at least one charge point is reported free
 *   occupied  every charge point is reported in use (or reserved, out of order)
 *   unknown   at least one charge point reports nothing — or the source has no
 *             live status at all (directory)
 */
export type NearbyOccupancy = 'free' | 'occupied' | 'unknown';

export interface NearbyStation extends ChargingStation {
  kind: NearbyKind;
  distance_km: number;
  occupancy: NearbyOccupancy;
}

/** Welcher Typ — bestimmt, was ein Tipp auf die Station auslöst. */
export function stationKind(station: ChargingStation): NearbyKind {
  if (station.is_ocpp === true) return 'ocpp';
  if (typeof station.id === 'string' && station.id.startsWith('emp-')) return 'roaming';
  return 'directory';
}

type EmpSite = EmpStation;

const ROAMING_IN_USE = new Set(['occupied', 'charging', 'reserved']);
const OCPP_IN_USE = new Set([
  'charging', 'preparing', 'finishing', 'suspendedev', 'suspendedevse', 'reserved', 'occupied',
]);

/**
 * What a roaming site reports, read from ALL its charge points. The site row
 * itself carries the status of one of them only (the strongest): a site whose
 * 150 kW point is in use, with two free 22 kW points next to it, reads
 * "occupied" there.
 */
function roamingSiteState(site: EmpSite): NearbyOccupancy | 'out_of_service' {
  const reported = site.evses.length > 0 ? site.evses.map((e) => e.current_status) : [site.status];
  const statuses = reported.map((s) => String(s ?? '').toLowerCase());
  if (statuses.includes('available')) return 'free';
  if (statuses.every((s) => s === 'outofservice')) return 'out_of_service';
  return statuses.every((s) => ROAMING_IN_USE.has(s) || s === 'outofservice') ? 'occupied' : 'unknown';
}

/** The same for one of our own stations (it is online, or it is not listed). */
function ownStationState(station: ChargingStation): NearbyOccupancy {
  if (station.available) return 'free';
  const statuses = (station.connectors ?? []).map((c) => String(c.status ?? '').toLowerCase());
  return statuses.some((s) => OCPP_IN_USE.has(s)) ? 'occupied' : 'unknown';
}

/** A roaming site in the shape the station lists use (the map builds the same). */
function roamingSiteToStation(site: EmpSite, free: boolean): ChargingStation {
  return {
    id: 'emp-' + site.evse_id,
    external_id: site.evse_id,
    // Operators publish names with stray blanks (" náměstí SNP 1124/16").
    name: site.name.trim().replace(/\s+/g, ' '),
    address: site.address,
    city: null,
    postal_code: null,
    country: 'EU',
    latitude: site.latitude,
    longitude: site.longitude,
    type: site.max_power_kw >= 50 ? 'DC' : 'AC',
    power_kw: site.max_power_kw,
    price_per_kwh: site.price_per_kwh,
    price_currency: site.currency,
    price_czk_kwh: site.price_czk_kwh,
    price_min_czk: site.price_min_czk,
    min_fee_after_min: site.min_fee_after_min,
    available: free,
    status: 'operational',
    operator: site.operator,
    operator_phone: null,
    connector_types: sitePlugTypes(site),
    num_connectors: Math.max(site.evse_count ?? 1, site.connectors.length),
    access_hours: '24/7',
    parking_fee: null,
    description: null,
    emp_evses: site.evses,
    // Handed to the eRoaming screen on a tap, so its start sheet opens for
    // this very site (lib/empHandoff).
    emp_site: site,
  };
}

/**
 * "west,south,east,north" of a box that holds the whole circle of `radiusKm`
 * around a point. A degree of longitude gets shorter towards the poles (72 km
 * at Brno, against 111 km for a degree of latitude), so the box is wider in
 * degrees east–west than north–south.
 */
export function boxAround(latitude: number, longitude: number, radiusKm: number): string {
  const KM_PER_DEGREE = 110.5; // slightly under the true 111.2: errs on the large side
  const dLat = radiusKm / KM_PER_DEGREE;
  const dLon = radiusKm / (KM_PER_DEGREE * Math.max(0.1, Math.cos((latitude * Math.PI) / 180)));
  return [longitude - dLon, latitude - dLat, longitude + dLon, latitude + dLat]
    .map((n) => n.toFixed(5))
    .join(',');
}

/** Same operator and name this close together: one place with several posts. */
const SAME_PLACE_KM = 0.15;
/** A directory entry this close to a listed station is that station. */
const SAME_STATION_KM = 0.06;

const KIND_ORDER: Record<NearbyKind, number> = { ocpp: 0, roaming: 1, directory: 2 };
const byDistance = (a: NearbyStation, b: NearbyStation) =>
  a.distance_km - b.distance_km || KIND_ORDER[a.kind] - KIND_ORDER[b.kind];

const placeKey = (station: ChargingStation) =>
  `${(station.operator ?? '').trim().toLowerCase()}|${station.name.trim().replace(/\s+/g, ' ').toLowerCase()}`;

const hasPosition = (station: ChargingStation) => {
  const lat = Number(station.latitude);
  const lon = Number(station.longitude);
  return Number.isFinite(lat) && Number.isFinite(lon) && !(lat === 0 && lon === 0);
};

/**
 * The nearest stations out of what has been loaded — no network, no state.
 *
 * Order: by distance, whoever runs the station. Ours and the roaming ones are
 * the stations a customer can start and pay with the app; the directory (a
 * 2025 import with Tesla-only and private chargers among its entries) only
 * fills the list where those two leave it short.
 *
 * - One of our stations is listed while it is online, a roaming site unless
 *   every charge point there is out of order. "Occupied" does not remove a
 *   station: the charger with the customer's own car on it reports just that.
 *   It is passed on as `occupancy` for the row to say so.
 * - An operator often publishes one car park as several sites, one per post,
 *   all under one name. They take one row, spoken for by the nearest post with
 *   a free charge point (else the nearest).
 */
export function nearestStations(input: {
  latitude: number;
  longitude: number;
  radiusKm: number;
  limit: number;
  own: ChargingStation[];
  roaming: EmpSite[];
  directory: ChargingStation[];
}): NearbyStation[] {
  const { latitude, longitude, radiusKm, limit } = input;
  const away = (s: ChargingStation) => distanceKm(latitude, longitude, Number(s.latitude), Number(s.longitude));

  const candidates: NearbyStation[] = [];
  for (const station of input.own) {
    if (!hasPosition(station) || station.status !== 'operational') continue;
    const distance = away(station);
    if (distance > radiusKm) continue;
    candidates.push({ ...station, kind: 'ocpp', distance_km: distance, occupancy: ownStationState(station) });
  }
  for (const site of input.roaming) {
    const state = roamingSiteState(site);
    if (state === 'out_of_service') continue;
    const station = roamingSiteToStation(site, state === 'free');
    if (!hasPosition(station)) continue;
    const distance = away(station);
    if (distance > radiusKm) continue;
    candidates.push({ ...station, kind: 'roaming', distance_km: distance, occupancy: state });
  }
  candidates.sort(byDistance);

  const listed: NearbyStation[] = [];
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const candidate of candidates) {
    if (seen.has(candidate.id)) continue;
    seen.add(candidate.id);
    const key = candidate.kind === 'roaming' ? placeKey(candidate) : '';
    if (key) {
      const at = listed.findIndex(
        (s, i) =>
          keys[i] === key &&
          distanceKm(s.latitude, s.longitude, candidate.latitude, candidate.longitude) <= SAME_PLACE_KM
      );
      if (at >= 0) {
        if (listed[at].occupancy !== 'free' && candidate.occupancy === 'free') listed[at] = candidate;
        continue;
      }
    }
    listed.push(candidate);
    keys.push(key);
  }
  listed.sort(byDistance);

  const result = listed.slice(0, limit);
  if (result.length < limit) {
    const fillers: NearbyStation[] = [];
    for (const station of input.directory) {
      if (seen.has(station.id) || !hasPosition(station) || station.status !== 'operational') continue;
      const distance = away(station);
      if (distance > radiusKm) continue;
      const isListed = result.some(
        (r) => distanceKm(r.latitude, r.longitude, Number(station.latitude), Number(station.longitude)) <= SAME_STATION_KM
      );
      if (isListed) continue;
      seen.add(station.id);
      fillers.push({ ...station, kind: 'directory', distance_km: distance, occupancy: 'unknown' });
    }
    fillers.sort(byDistance);
    result.push(...fillers.slice(0, limit - result.length));
    result.sort(byDistance);
  }
  return result;
}

/**
 * How far around the position to look for roaming sites, one step after the
 * other (km). The server hands a box over complete, but ordered by charging
 * power — "20 km, 50 sites" is the 50 strongest, not the 50 nearest. So the
 * search starts small and widens only while the area holds too few stations.
 */
const NEARBY_STEPS_KM = [2, 6];
/** As many as the server gives for one area — far more than a small box holds. */
const NEARBY_AREA_LIMIT = 2500;

/**
 * The stations nearest to a position, from all three sources: our own, the
 * roaming sites, and — only where those leave the list short — the directory.
 *
 * Until December 2026 our own stations always came first, however far away:
 * in Brno the list was three ZAspot stations, with a dozen foreign chargers
 * closer by that the app can start just as well.
 */
export async function fetchNearbyStationsMixed(
  latitude: number,
  longitude: number,
  radiusKm: number = 20,
  limit: number = 5
): Promise<NearbyStation[]> {
  const ownLoading = fetchOcppStations().catch(() => [] as ChargingStation[]);
  const steps = [...NEARBY_STEPS_KM.filter((km) => km < radiusKm), radiusKm];

  let own: ChargingStation[] = [];
  let roaming: EmpSite[] = [];
  for (const stepKm of steps) {
    const [res, ownStations] = await Promise.all([
      fetchEmpStations({
        bounds: boxAround(latitude, longitude, stepKm),
        limit: NEARBY_AREA_LIMIT,
        groupByLocation: true,
      }).catch(() => null),
      ownLoading,
    ]);
    own = ownStations;
    // Roaming not reachable: go on with what there is (our own, the directory).
    if (!res || !res.ok || !res.data?.success) break;
    roaming = res.data.stations;
    // Everything within stepKm is loaded now. If that is enough to fill the
    // list, nothing farther away can be among the nearest.
    const within = nearestStations({ latitude, longitude, radiusKm: stepKm, limit, own, roaming, directory: [] });
    if (within.length >= limit) break;
  }

  const startable = nearestStations({ latitude, longitude, radiusKm, limit, own, roaming, directory: [] });
  if (startable.length >= limit) return startable;

  // Too few that the app can start: fill up from the directory (188 kB, which
  // is why it is only fetched when it is needed).
  const directory = await fetchStations().catch(() => [] as ChargingStation[]);
  return nearestStations({ latitude, longitude, radiusKm, limit, own, roaming, directory });
}
