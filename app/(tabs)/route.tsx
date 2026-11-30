/**
 * Route Planner Screen - Plan trips with real charging stops from Supabase
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  Linking,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { getLocale } from '../../constants/translations';
import type { Language } from '../../constants/translations';

const ROUTE_TEXTS: Record<Language, {
  chargingStops: string; includeRoaming: string; preferCheapest: string;
  minPower: string; maxPrice: string; all: string; noLimit: string;
}> = {
  cz: { chargingStops: 'Nabíjecí zastávky', includeRoaming: 'Včetně roamingu', preferCheapest: 'Preferovat nejlevnější', minPower: 'Min. výkon', maxPrice: 'Max. cena', all: 'vše', noLimit: 'bez limitu' },
  en: { chargingStops: 'Charging stops', includeRoaming: 'Include roaming', preferCheapest: 'Prefer cheapest', minPower: 'Min. power', maxPrice: 'Max. price', all: 'all', noLimit: 'no limit' },
  de: { chargingStops: 'Ladestopps', includeRoaming: 'Inklusive Roaming', preferCheapest: 'Günstigste bevorzugen', minPower: 'Min. Leistung', maxPrice: 'Max. Preis', all: 'alle', noLimit: 'kein Limit' },
  pl: { chargingStops: 'Postoje na ładowanie', includeRoaming: 'Z roamingiem', preferCheapest: 'Preferuj najtańsze', minPower: 'Min. moc', maxPrice: 'Maks. cena', all: 'wszystkie', noLimit: 'bez limitu' },
  hr: { chargingStops: 'Stanke za punjenje', includeRoaming: 'Uključujući roaming', preferCheapest: 'Prednost najjeftinijima', minPower: 'Min. snaga', maxPrice: 'Maks. cijena', all: 'sve', noLimit: 'bez ograničenja' },
};
import { useVehicle } from '../../context/VehicleContext';
import { useCurrency } from '../../context/CurrencyContext';
import { Colors } from '../../constants/colors';
import { Layout } from '../../constants/layout';
import { useTabBarScrollPadding } from '../../hooks/useTabBarHeight';
import {
  planRoute,
  geocodeLocation,
  RouteResult,
  RoutePoint,
} from '../../lib/routePlanner';
import { openNavigationTo } from '../../lib/navigation';

export default function RouteScreen() {
  const scrollPadding = useTabBarScrollPadding();
  const { colors, isDark } = useTheme();
  const { t, language } = useLanguage();
  const rt = ROUTE_TEXTS[language];
  const { settings, activeVehicle } = useVehicle();
  const { format } = useCurrency();

  const [fromLocation, setFromLocation] = useState('');
  const [toLocation, setToLocation] = useState('');
  const [fromCoords, setFromCoords] = useState<RoutePoint | null>(null);
  const [toCoords, setToCoords] = useState<RoutePoint | null>(null);
  const [batteryLevel, setBatteryLevel] = useState(settings.currentBatteryPercent);
  const [vehicleRange, setVehicleRange] = useState(activeVehicle?.rangeKm ?? 400);
  const [isCalculating, setIsCalculating] = useState(false);
  // Stop-selection preferences (user request: filter trip chargers by network,
  // price and power — "die billigsten raussuchen")
  const [includeRoaming, setIncludeRoaming] = useState(true);
  const [preferCheapest, setPreferCheapest] = useState(false);
  const [minPowerKw, setMinPowerKw] = useState(0);
  const [maxPriceCzkKwh, setMaxPriceCzkKwh] = useState(0);
  const [isLocating, setIsLocating] = useState(false);
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Update values when active vehicle changes
  useEffect(() => {
    if (activeVehicle) {
      setVehicleRange(activeVehicle.rangeKm);
    }
  }, [activeVehicle]);

  // Get current location
  const useCurrentLocation = async () => {
    setIsLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t.common.error, t.route.locationDenied);
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const coords: RoutePoint = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        name: t.route.myLocation,
      };

      // Reverse geocode to get address
      const [address] = await Location.reverseGeocodeAsync({
        latitude: coords.latitude,
        longitude: coords.longitude,
      });

      if (address) {
        coords.name = address.city || address.subregion || t.route.myLocation;
        setFromLocation(coords.name);
      } else {
        setFromLocation(t.route.myLocation);
      }

      setFromCoords(coords);
    } catch (err) {
      console.error('Location error:', err);
      Alert.alert(t.common.error, t.route.locationFailed);
    } finally {
      setIsLocating(false);
    }
  };

  // Geocode destination when user finishes typing. Guarded against the
  // edit-during-geocode race: if the user changed the text while the request
  // was in flight, the (now stale) result must not overwrite the coords.
  const toQueryRef = useRef('');
  const handleToLocationBlur = async () => {
    if (!toLocation.trim()) return;

    const query = toLocation;
    toQueryRef.current = query;
    const coords = await geocodeLocation(query);
    if (coords && toQueryRef.current === query) {
      setToCoords(coords);
      setToLocation(coords.name || query);
    }
  };

  // Calculate route
  const calculateRoute = async () => {
    setError(null);

    // Ensure we have coordinates
    let from = fromCoords;
    let to = toCoords;

    if (!from && fromLocation) {
      from = await geocodeLocation(fromLocation);
      setFromCoords(from);
    }

    if (!to && toLocation) {
      to = await geocodeLocation(toLocation);
      setToCoords(to);
    }

    if (!from || !to) {
      setError(t.route.invalidAddresses);
      return;
    }

    setIsCalculating(true);

    try {
      const result = await planRoute(
        from,
        to,
        batteryLevel,
        vehicleRange,
        activeVehicle?.batteryCapacityKwh ?? 60,
        activeVehicle?.maxChargingPowerKw,
        activeVehicle?.connectorType,
        {
          network: includeRoaming ? 'all' : 'zaspot',
          preferCheapest,
          minPowerKw,
          maxPriceCzkKwh,
        }
      );
      setRouteResult(result);
    } catch (err) {
      console.error('Route planning error:', err);
      setError(t.route.planningFailed);
    } finally {
      setIsCalculating(false);
    }
  };

  // Open navigation to a station (uses shared helper — fixes prior broken iOS URL)
  const navigateToStation = (latitude: number, longitude: number, name?: string) => {
    openNavigationTo(latitude, longitude, name);
  };

  const formatDuration = (minutes: number) => {
    // Floor the total minutes first so floating-point remainders (e.g. 124.32...)
    // don't bleed into the displayed minutes. Without this, "% 60" returns 4.32...
    const total = Math.round(minutes);
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    if (hours > 0) {
      return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
    }
    return `${mins} min`;
  };

  const formatDistance = (km: number) => {
    // Localised thousand separator, rounded to whole km for legibility.
    // Short distances under 10 km still show one decimal so "8.5 km" stays useful.
    const locale = getLocale(language);
    if (km < 10) return `${km.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
    return `${Math.round(km).toLocaleString(locale)} km`;
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: scrollPadding }]}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            {t.route.title}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {t.route.subtitle}
          </Text>
        </View>

        {/* Route Input Card */}
        <View style={[styles.inputCard, { backgroundColor: colors.surface }]}>
          {/* From */}
          <View style={styles.inputRow}>
            <View style={[styles.inputIcon, { backgroundColor: Colors.brand.accentGreen + '20' }]}>
              <Ionicons name="radio-button-on" size={16} color={Colors.brand.accentGreen} />
            </View>
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder={t.route.from}
              placeholderTextColor={colors.textMuted}
              value={fromLocation}
              onChangeText={(v) => {
                setFromLocation(v);
                // Invalidate stale coords — calculateRoute only re-geocodes
                // when coords are null, so editing the text MUST clear them
                // (otherwise the route goes to the previous destination).
                setFromCoords(null);
              }}
            />
            <TouchableOpacity
              style={styles.locationBtn}
              onPress={useCurrentLocation}
              disabled={isLocating}
            >
              {isLocating ? (
                <ActivityIndicator size="small" color={Colors.brand.accentGreen} />
              ) : (
                <Ionicons name="locate" size={20} color={Colors.brand.accentGreen} />
              )}
            </TouchableOpacity>
          </View>

          {/* Connection Line */}
          <View style={styles.connectionLine}>
            <View style={[styles.dottedLine, { borderColor: colors.border }]} />
          </View>

          {/* To */}
          <View style={styles.inputRow}>
            <View style={[styles.inputIcon, { backgroundColor: '#EF4444' + '20' }]}>
              <Ionicons name="location" size={16} color="#EF4444" />
            </View>
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder={t.route.to}
              placeholderTextColor={colors.textMuted}
              value={toLocation}
              onChangeText={(v) => {
                setToLocation(v);
                setToCoords(null); // see fromLocation — stale coords = wrong route
                toQueryRef.current = v; // invalidates in-flight blur geocode
              }}
              onBlur={handleToLocationBlur}
            />
          </View>

          {/* Vehicle Info */}
          <View style={[styles.vehicleInfo, { borderTopColor: colors.border }]}>
            {/* Active Vehicle Banner */}
            {activeVehicle ? (
              <View style={[styles.activeVehicleBanner, { backgroundColor: Colors.brand.accentGreen + '15' }]}>
                <Ionicons name="car-sport" size={20} color={Colors.brand.accentGreen} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.activeVehicleName, { color: colors.text }]}>
                    {activeVehicle.manufacturer} {activeVehicle.name}
                  </Text>
                  <Text style={[styles.activeVehicleSpecs, { color: colors.textSecondary }]}>
                    {activeVehicle.batteryCapacityKwh} kWh · {activeVehicle.maxChargingPowerKw} kW · {activeVehicle.connectorType}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={[styles.noVehicleBanner, { backgroundColor: '#F59E0B' + '15' }]}>
                <Ionicons name="information-circle" size={18} color="#F59E0B" />
                <Text style={[styles.noVehicleText, { color: colors.textSecondary }]}>
                  {t.route.noVehicleHint}
                </Text>
              </View>
            )}

            <View style={[styles.vehicleRow, { marginTop: Layout.spacing.md }]}>
              <TouchableOpacity
                style={styles.vehicleItem}
                onPress={() => {
                  const levels = [20, 40, 60, 80, 100];
                  const currentIndex = levels.indexOf(batteryLevel);
                  const nextIndex = (currentIndex + 1) % levels.length;
                  setBatteryLevel(levels[nextIndex]);
                }}
              >
                <Ionicons
                  name={batteryLevel > 50 ? 'battery-half' : 'battery-dead'}
                  size={20}
                  color={batteryLevel > 30 ? Colors.brand.accentGreen : '#EF4444'}
                />
                <Text style={[styles.vehicleLabel, { color: colors.textSecondary }]}>
                  {t.route.batteryLevel}
                </Text>
                <Text style={[styles.vehicleValue, { color: colors.text }]}>
                  {batteryLevel}%
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.vehicleItem}
                onPress={() => {
                  if (!activeVehicle) {
                    const ranges = [200, 300, 400, 500, 600];
                    const currentIndex = ranges.indexOf(vehicleRange);
                    const nextIndex = (currentIndex + 1) % ranges.length;
                    setVehicleRange(ranges[nextIndex]);
                  }
                }}
              >
                <Ionicons name="speedometer" size={20} color={colors.textSecondary} />
                <Text style={[styles.vehicleLabel, { color: colors.textSecondary }]}>
                  {t.route.vehicleRange}
                </Text>
                <Text style={[styles.vehicleValue, { color: colors.text }]}>
                  {vehicleRange} km
                </Text>
              </TouchableOpacity>
            </View>
            {!activeVehicle && (
              <Text style={[styles.tapHint, { color: colors.textMuted }]}>
                {t.route.tapToChange}
              </Text>
            )}
          </View>

          {/* Charging-stop preferences */}
          <View style={[styles.optionsCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.optionsTitle, { color: colors.text }]}>{rt.chargingStops}</Text>

            <View style={styles.optionsTogglesRow}>
              <TouchableOpacity
                style={[styles.optionToggle, includeRoaming && styles.optionToggleActive, { borderColor: includeRoaming ? Colors.brand.accentGreen : colors.border }]}
                onPress={() => setIncludeRoaming(!includeRoaming)}
              >
                <Ionicons
                  name={includeRoaming ? 'checkbox' : 'square-outline'}
                  size={18}
                  color={includeRoaming ? Colors.brand.accentGreen : colors.textMuted}
                />
                <Text style={[styles.optionToggleText, { color: colors.text }]}>{rt.includeRoaming}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.optionToggle, preferCheapest && styles.optionToggleActive, { borderColor: preferCheapest ? Colors.brand.accentGreen : colors.border }]}
                onPress={() => setPreferCheapest(!preferCheapest)}
              >
                <Ionicons
                  name={preferCheapest ? 'checkbox' : 'square-outline'}
                  size={18}
                  color={preferCheapest ? Colors.brand.accentGreen : colors.textMuted}
                />
                <Text style={[styles.optionToggleText, { color: colors.text }]}>{rt.preferCheapest}</Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.optionLabel, { color: colors.textSecondary }]}>
              {rt.minPower}: {minPowerKw > 0 ? `${minPowerKw} kW` : rt.all}
            </Text>
            <View style={styles.optionChipsRow}>
              {[0, 50, 100, 150].map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.optionChip,
                    { borderColor: colors.border },
                    minPowerKw === p && { backgroundColor: Colors.brand.accentGreen, borderColor: Colors.brand.accentGreen },
                  ]}
                  onPress={() => setMinPowerKw(p)}
                >
                  <Text style={[styles.optionChipText, { color: minPowerKw === p ? '#fff' : colors.text }]}>
                    {p === 0 ? rt.all : `${p}+`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.optionLabel, { color: colors.textSecondary }]}>
              {rt.maxPrice}: {maxPriceCzkKwh > 0 ? `${maxPriceCzkKwh} Kč/kWh` : rt.noLimit}
            </Text>
            <View style={styles.optionChipsRow}>
              {[0, 8, 10, 12, 15].map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.optionChip,
                    { borderColor: colors.border },
                    maxPriceCzkKwh === p && { backgroundColor: Colors.brand.accentGreen, borderColor: Colors.brand.accentGreen },
                  ]}
                  onPress={() => setMaxPriceCzkKwh(p)}
                >
                  <Text style={[styles.optionChipText, { color: maxPriceCzkKwh === p ? '#fff' : colors.text }]}>
                    {p === 0 ? rt.all : `≤${p}`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Error Message */}
          {error && (
            <View style={styles.errorContainer}>
              <Ionicons name="warning" size={16} color="#EF4444" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Calculate Button */}
          <TouchableOpacity
            style={[
              styles.calculateBtn,
              (!fromLocation || !toLocation) && styles.calculateBtnDisabled,
            ]}
            onPress={calculateRoute}
            disabled={!fromLocation || !toLocation || isCalculating}
          >
            {isCalculating ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="navigate" size={20} color="#FFFFFF" />
                <Text style={styles.calculateBtnText}>{t.route.calculateRoute}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Route Result */}
        {routeResult && (
          <>
            {/* Network-gap warning — better an honest caveat than a silently
                truncated plan (Brno→Barcelona used to end at the last CZ stop) */}
            {routeResult.incomplete && (
              <View style={[styles.incompleteBanner, { backgroundColor: '#F59E0B18', borderColor: '#F59E0B' }]}>
                <Ionicons name="warning" size={20} color="#F59E0B" />
                <Text style={[styles.incompleteText, { color: colors.text }]}>
                  {t.route.routeIncomplete}
                </Text>
              </View>
            )}

            {/* Summary Card */}
            <View style={[styles.summaryCard, { backgroundColor: colors.surface }]}>
              <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                  <Ionicons name="map" size={24} color={Colors.brand.accentGreen} />
                  <Text style={[styles.summaryValue, { color: colors.text }]}>
                    {formatDistance(routeResult.totalDistance)}
                  </Text>
                  <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                    {t.route.distance}
                  </Text>
                </View>
                <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
                <View style={styles.summaryItem}>
                  <Ionicons name="time" size={24} color="#3B82F6" />
                  <Text style={[styles.summaryValue, { color: colors.text }]}>
                    {formatDuration(routeResult.totalDuration)}
                  </Text>
                  <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                    {t.route.duration}
                  </Text>
                </View>
                <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
                <View style={styles.summaryItem}>
                  <Ionicons name="wallet" size={24} color="#F59E0B" />
                  <Text style={[styles.summaryValue, { color: colors.text }]}>
                    {format(routeResult.totalCost)}
                  </Text>
                  <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                    {t.route.estimatedCost}
                  </Text>
                </View>
              </View>

              {/* Duration Breakdown */}
              <View style={[styles.durationBreakdown, { borderTopColor: colors.border }]}>
                <View style={styles.durationItem}>
                  <Ionicons name="car" size={16} color={colors.textSecondary} />
                  <Text style={[styles.durationText, { color: colors.textSecondary }]}>
                    {t.route.driving}: {formatDuration(routeResult.drivingDuration)}
                  </Text>
                </View>
                {routeResult.chargingDuration > 0 && (
                  <View style={styles.durationItem}>
                    <Ionicons name="flash" size={16} color={Colors.brand.accentGreen} />
                    <Text style={[styles.durationText, { color: colors.textSecondary }]}>
                      {t.route.chargingTime}: {formatDuration(routeResult.chargingDuration)}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* No Stops Needed */}
            {routeResult.stops.length === 0 && (
              <View style={[styles.noStopsCard, { backgroundColor: isDark ? colors.surfaceSecondary : '#ECFDF5' }]}>
                <Ionicons name="checkmark-circle" size={32} color={Colors.brand.accentGreen} />
                <Text style={[styles.noStopsTitle, { color: Colors.brand.accentGreen }]}>
                  {t.route.noChargingNeeded}
                </Text>
                <Text style={[styles.noStopsText, { color: colors.textSecondary }]}>
                  {t.route.sufficientBattery}
                </Text>
              </View>
            )}

            {/* Charging Stops */}
            {routeResult.stops.length > 0 && (
              <>
                <View style={styles.stopsHeader}>
                  <Ionicons name="flash" size={20} color={Colors.brand.accentGreen} />
                  <Text style={[styles.stopsTitle, { color: colors.text }]}>
                    {t.route.chargingStops} ({routeResult.stops.length})
                  </Text>
                </View>

                {routeResult.stops.map((stop, index) => (
                  <View key={stop.station.id} style={[styles.stopCard, { backgroundColor: colors.surface }]}>
                    <View style={styles.stopHeader}>
                      <View style={styles.stopNumber}>
                        <Text style={styles.stopNumberText}>{index + 1}</Text>
                      </View>
                      <View style={styles.stopInfo}>
                        <Text style={[styles.stopName, { color: colors.text }]}>
                          {stop.station.name}
                        </Text>
                        <Text style={[styles.stopDistance, { color: colors.textSecondary }]}>
                          {stop.station.address}
                        </Text>
                        <Text style={[styles.stopDistance, { color: colors.textSecondary }]}>
                          {Math.round(stop.distanceFromStart)} km {t.route.fromStart}
                        </Text>
                      </View>
                      <View style={[
                        styles.typeBadge,
                        { backgroundColor: stop.station.type === 'DC' ? '#EF4444' : Colors.brand.accentGreen }
                      ]}>
                        <Text style={styles.typeBadgeText}>{stop.station.type}</Text>
                      </View>
                    </View>

                    <View style={styles.stopDetails}>
                      <View style={styles.stopDetailItem}>
                        <Ionicons name="flash" size={16} color={Colors.brand.accentGreen} />
                        <Text style={[styles.stopDetailText, { color: colors.text }]}>
                          {stop.station.power_kw} kW
                        </Text>
                      </View>
                      <View style={styles.stopDetailItem}>
                        <Ionicons name="battery-charging" size={16} color="#3B82F6" />
                        <Text style={[styles.stopDetailText, { color: colors.text }]}>
                          {stop.arrivalBattery}% → {stop.chargeToPercent}%
                        </Text>
                      </View>
                      <View style={styles.stopDetailItem}>
                        <Ionicons name="time" size={16} color="#F59E0B" />
                        <Text style={[styles.stopDetailText, { color: colors.text }]}>
                          ~{stop.chargeTime} min
                        </Text>
                      </View>
                    </View>

                    <View style={styles.stopCost}>
                      <Text style={[styles.stopCostLabel, { color: colors.textSecondary }]}>
                        {t.route.estimatedPrice}:
                      </Text>
                      <Text style={[styles.stopCostValue, { color: Colors.brand.accentGreen }]}>
                        {format(stop.chargeCost)}
                        {stop.pricePerKwh != null ? `  (${stop.pricePerKwh.toFixed(2)} Kč/kWh)` : ''}
                      </Text>
                    </View>

                    <View style={styles.stopActions}>
                      <TouchableOpacity
                        style={[styles.stopActionBtn, { borderColor: Colors.brand.accentGreen }]}
                        onPress={() => navigateToStation(stop.station.latitude, stop.station.longitude, stop.station.name)}
                      >
                        <Ionicons name="navigate-outline" size={18} color={Colors.brand.accentGreen} />
                        <Text style={[styles.stopActionText, { color: Colors.brand.accentGreen }]}>
                          {t.map.navigate}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </>
            )}

            {/* Optional stations along the corridor — respects the user's
                filters; the answer to "route shows distance but no chargers" */}
            {(routeResult.suggestedStations?.length ?? 0) > 0 && (
              <>
                <View style={styles.stopsHeader}>
                  <Ionicons name="location" size={20} color="#3B82F6" />
                  <Text style={[styles.stopsTitle, { color: colors.text }]}>
                    {t.route.stationsAlongRoute} ({routeResult.suggestedStations!.length})
                  </Text>
                </View>

                {routeResult.suggestedStations!.map((s) => (
                  <View key={s.station.id} style={[styles.suggestRow, { backgroundColor: colors.surface }]}>
                    <View style={[
                      styles.typeBadge,
                      { backgroundColor: s.station.type === 'DC' ? '#EF4444' : Colors.brand.accentGreen }
                    ]}>
                      <Text style={styles.typeBadgeText}>{s.station.type}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.stopName, { color: colors.text }]} numberOfLines={1}>
                        {s.station.name}
                      </Text>
                      <Text style={[styles.stopDistance, { color: colors.textSecondary }]}>
                        {s.distanceFromStartKm} km {t.route.fromStart} · {s.station.power_kw} kW
                        {s.priceCzk != null ? ` · ${s.priceCzk.toFixed(2)} Kč/kWh` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => navigateToStation(s.station.latitude, s.station.longitude, s.station.name)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons name="navigate-outline" size={20} color={Colors.brand.accentGreen} />
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}
          </>
        )}

        {/* Empty State */}
        {!routeResult && !isCalculating && (
          <View style={styles.emptyState}>
            <Ionicons name="navigate-circle-outline" size={80} color={colors.textMuted} />
            <Text style={[styles.emptyStateTitle, { color: colors.text }]}>
              {t.route.emptyStateTitle}
            </Text>
            <Text style={[styles.emptyStateText, { color: colors.textSecondary }]}>
              {t.route.emptyStateDesc}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: Layout.spacing.md,
    // wird zur Laufzeit durch useTabBarScrollPadding() überschrieben
    paddingBottom: 100,
  },
  header: {
    marginBottom: Layout.spacing.lg,
  },
  title: {
    fontSize: Layout.fontSize.xxl,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: Layout.fontSize.md,
  },
  inputCard: {
    borderRadius: Layout.borderRadius.xl,
    padding: Layout.spacing.lg,
    marginBottom: Layout.spacing.lg,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.spacing.md,
  },
  inputIcon: {
    width: 32,
    height: 32,
    borderRadius: Layout.borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    fontSize: Layout.fontSize.md,
    paddingVertical: Layout.spacing.sm,
  },
  locationBtn: {
    padding: Layout.spacing.sm,
  },
  connectionLine: {
    marginLeft: 15,
    height: 24,
    justifyContent: 'center',
  },
  dottedLine: {
    width: 2,
    height: '100%',
    borderStyle: 'dashed',
    borderWidth: 1,
  },
  vehicleInfo: {
    marginTop: Layout.spacing.lg,
    paddingTop: Layout.spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  activeVehicleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Layout.spacing.md,
    borderRadius: Layout.borderRadius.lg,
    gap: Layout.spacing.md,
  },
  activeVehicleName: {
    fontSize: Layout.fontSize.md,
    fontWeight: '600',
  },
  activeVehicleSpecs: {
    fontSize: Layout.fontSize.xs,
    marginTop: 2,
  },
  noVehicleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Layout.spacing.sm,
    borderRadius: Layout.borderRadius.md,
    gap: Layout.spacing.sm,
  },
  noVehicleText: {
    flex: 1,
    fontSize: Layout.fontSize.xs,
  },
  vehicleRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  vehicleItem: {
    alignItems: 'center',
    gap: 4,
    padding: Layout.spacing.sm,
  },
  vehicleLabel: {
    fontSize: Layout.fontSize.xs,
  },
  vehicleValue: {
    fontSize: Layout.fontSize.md,
    fontWeight: '600',
  },
  tapHint: {
    textAlign: 'center',
    fontSize: Layout.fontSize.xs,
    marginTop: Layout.spacing.sm,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    padding: Layout.spacing.sm,
    borderRadius: Layout.borderRadius.md,
    marginTop: Layout.spacing.md,
    gap: Layout.spacing.xs,
  },
  errorText: {
    color: '#EF4444',
    fontSize: Layout.fontSize.sm,
  },
  calculateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.brand.accentGreen,
    paddingVertical: Layout.spacing.md,
    borderRadius: Layout.borderRadius.lg,
    marginTop: Layout.spacing.lg,
    gap: Layout.spacing.sm,
  },
  calculateBtnDisabled: {
    opacity: 0.5,
  },
  calculateBtnText: {
    color: '#FFFFFF',
    fontSize: Layout.fontSize.md,
    fontWeight: '600',
  },
  incompleteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  incompleteText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  summaryCard: {
    borderRadius: Layout.borderRadius.xl,
    padding: Layout.spacing.lg,
    marginBottom: Layout.spacing.lg,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  summaryDivider: {
    width: 1,
    height: 40,
  },
  summaryValue: {
    fontSize: Layout.fontSize.lg,
    fontWeight: 'bold',
  },
  summaryLabel: {
    fontSize: Layout.fontSize.xs,
  },
  durationBreakdown: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Layout.spacing.lg,
    marginTop: Layout.spacing.md,
    paddingTop: Layout.spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  durationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.spacing.xs,
  },
  durationText: {
    fontSize: Layout.fontSize.sm,
  },
  noStopsCard: {
    borderRadius: Layout.borderRadius.xl,
    padding: Layout.spacing.xl,
    alignItems: 'center',
    marginBottom: Layout.spacing.lg,
    gap: Layout.spacing.sm,
  },
  noStopsTitle: {
    fontSize: Layout.fontSize.lg,
    fontWeight: '600',
  },
  noStopsText: {
    fontSize: Layout.fontSize.sm,
    textAlign: 'center',
  },
  stopsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.spacing.sm,
    marginBottom: Layout.spacing.md,
  },
  stopsTitle: {
    fontSize: Layout.fontSize.lg,
    fontWeight: '600',
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  stopCard: {
    borderRadius: Layout.borderRadius.xl,
    padding: Layout.spacing.lg,
    marginBottom: Layout.spacing.md,
  },
  stopHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Layout.spacing.md,
    marginBottom: Layout.spacing.md,
  },
  stopNumber: {
    width: 28,
    height: 28,
    borderRadius: Layout.borderRadius.full,
    backgroundColor: Colors.brand.accentGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopNumberText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: Layout.fontSize.sm,
  },
  stopInfo: {
    flex: 1,
  },
  stopName: {
    fontSize: Layout.fontSize.md,
    fontWeight: '600',
    marginBottom: 2,
  },
  stopDistance: {
    fontSize: Layout.fontSize.sm,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Layout.borderRadius.sm,
  },
  typeBadgeText: {
    color: '#FFFFFF',
    fontSize: Layout.fontSize.xs,
    fontWeight: 'bold',
  },
  stopDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Layout.spacing.md,
    marginBottom: Layout.spacing.md,
  },
  stopDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stopDetailText: {
    fontSize: Layout.fontSize.sm,
  },
  stopCost: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Layout.spacing.md,
    paddingTop: Layout.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E7EB',
  },
  stopCostLabel: {
    fontSize: Layout.fontSize.sm,
  },
  stopCostValue: {
    fontSize: Layout.fontSize.lg,
    fontWeight: 'bold',
  },
  stopActions: {
    flexDirection: 'row',
    gap: Layout.spacing.md,
  },
  stopActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Layout.spacing.sm,
    borderRadius: Layout.borderRadius.lg,
    borderWidth: 1,
    gap: Layout.spacing.xs,
  },
  stopActionText: {
    fontSize: Layout.fontSize.sm,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Layout.spacing.xxl * 2,
    gap: Layout.spacing.md,
  },
  emptyStateTitle: {
    fontSize: Layout.fontSize.lg,
    fontWeight: '600',
  },
  emptyStateText: {
    fontSize: Layout.fontSize.md,
    textAlign: 'center',
    paddingHorizontal: Layout.spacing.xl,
  },
  optionsCard: {
    borderRadius: Layout.borderRadius.xl,
    padding: Layout.spacing.md,
    marginBottom: Layout.spacing.md,
  },
  optionsTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 10,
  },
  optionsTogglesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  optionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  optionToggleActive: {
    backgroundColor: 'rgba(22,163,74,0.08)',
  },
  optionToggleText: {
    fontSize: 13,
    fontWeight: '600',
  },
  optionLabel: {
    fontSize: 12,
    marginBottom: 6,
  },
  optionChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  optionChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  optionChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
