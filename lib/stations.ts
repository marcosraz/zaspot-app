/**
 * Stations API Client
 * Fetches charging station data from ZAspot backend REST API
 */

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

export interface NearbyStation extends ChargingStation {
  kind: NearbyKind;
  distance_km: number;
}

/** Welcher Typ — bestimmt, was ein Tipp auf die Station auslöst. */
export function stationKind(station: ChargingStation): NearbyKind {
  if (station.is_ocpp === true) return 'ocpp';
  if (typeof station.id === 'string' && station.id.startsWith('emp-')) return 'roaming';
  return 'directory';
}

/**
 * Stationen im Umkreis aus ALLEN drei Quellen.
 *
 * Vorher fragte der Homescreen nur /charging-stations ab — ein Verzeichnis
 * fremder Stationen, in dem unsere eigenen 33 OCPP-Stationen gar nicht
 * vorkommen. Ergebnis: neben einer ZAspot-Station standen drei fremde in der
 * Liste, und jeder Tipp lief in die Detailseite, die nur OCPP-Stationen kennt.
 *
 * Sortierung: eigene zuerst, dann Roaming, dann Verzeichnis — innerhalb jeder
 * Gruppe nach Entfernung.
 */
export async function fetchNearbyStationsMixed(
  latitude: number,
  longitude: number,
  radiusKm: number = 20,
  limit: number = 3
): Promise<NearbyStation[]> {
  const { fetchEmpStations } = await import('./v2Features');

  const [own, directory, emp] = await Promise.all([
    fetchOcppStations().catch(() => [] as ChargingStation[]),
    fetchStations().catch(() => [] as ChargingStation[]),
    fetchEmpStations({
      lat: latitude,
      lng: longitude,
      radius_km: radiusKm,
      limit: 50,
      groupByLocation: true,
    })
      .then((res) => (res.ok && res.data?.success ? res.data.stations : []))
      .catch(() => []),
  ]);

  const roaming: ChargingStation[] = emp.map((s) => ({
    id: 'emp-' + s.evse_id,
    external_id: s.evse_id,
    name: s.name,
    address: s.address,
    city: null,
    postal_code: null,
    country: 'EU',
    latitude: s.latitude,
    longitude: s.longitude,
    type: (s.max_power_kw >= 50 ? 'DC' : 'AC') as 'AC' | 'DC',
    power_kw: s.max_power_kw,
    price_per_kwh: s.price_per_kwh,
    price_currency: s.currency,
    price_czk_kwh: s.price_czk_kwh,
    price_min_czk: s.price_min_czk,
    min_fee_after_min: s.min_fee_after_min,
    available: s.status === 'available',
    status: (s.status === 'available'
      ? 'operational'
      : 'offline') as ChargingStation['status'],
    operator: s.operator,
    operator_phone: null,
    connector_types: s.connectors.map((c) => c.type),
    num_connectors: Math.max(s.evse_count ?? 1, s.connectors.length),
  })) as ChargingStation[];

  const rank: Record<NearbyKind, number> = { ocpp: 0, roaming: 1, directory: 2 };
  const seen = new Set<string>();
  const result: NearbyStation[] = [];

  for (const station of [...own, ...roaming, ...directory]) {
    if (seen.has(station.id)) continue;
    if (station.latitude == null || station.longitude == null) continue;
    if (station.status !== 'operational') continue;

    const distance = distanceKm(latitude, longitude, station.latitude, station.longitude);
    if (distance > radiusKm) continue;

    seen.add(station.id);
    result.push({ ...station, kind: stationKind(station), distance_km: distance });
  }

  result.sort(
    (a, b) => rank[a.kind] - rank[b.kind] || a.distance_km - b.distance_km
  );

  return result.slice(0, limit);
}
