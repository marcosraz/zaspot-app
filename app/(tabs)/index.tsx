/**
 * Home Screen - Dashboard with real-time spot prices and nearby stations
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { useTheme } from '../../context/ThemeContext';
import { useFocusedInterval } from '../../hooks/useFocusedInterval';
import { getLocale } from '../../constants/translations';
import type { Language } from '../../constants/translations';

const HOME_TEXTS: Record<Language, { locationDenied: string; enableGps: string; favoriteStations: string }> = {
  cz: { locationDenied: 'Přístup k poloze není povolen', enableGps: 'Aktivujte GPS pro zobrazení stanic poblíž', favoriteStations: 'Oblíbené stanice' },
  en: { locationDenied: 'Location access is not allowed', enableGps: 'Enable GPS to see nearby stations', favoriteStations: 'Favourite stations' },
  de: { locationDenied: 'Standortzugriff ist nicht erlaubt', enableGps: 'Aktivieren Sie GPS, um Ladestationen in der Nähe anzuzeigen', favoriteStations: 'Favorisierte Ladestationen' },
  pl: { locationDenied: 'Brak dostępu do lokalizacji', enableGps: 'Włącz GPS, aby zobaczyć pobliskie stacje', favoriteStations: 'Ulubione stacje' },
  hr: { locationDenied: 'Pristup lokaciji nije dopušten', enableGps: 'Uključite GPS za prikaz obližnjih punionica', favoriteStations: 'Omiljene punionice' },
};
import { useLanguage } from '../../context/LanguageContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useNotifications } from '../../context/NotificationsContext';
import { useCurrency } from '../../context/CurrencyContext';
import { Colors } from '../../constants/colors';
import DebtBanner from '../../components/DebtBanner';
import { Layout } from '../../constants/layout';
import { useTabBarScrollPadding } from '../../hooks/useTabBarHeight';
import { fetchSpotPrices, getCurrentSlot, getPriceColor, DailyPrices } from '../../lib/spotPrices';
import {
  fetchNearbyStationsMixed,
  fetchStationsByIds,
  ChargingStation,
  NearbyStation,
} from '../../lib/stations';
import { openNavigationTo } from '../../lib/navigation';
import { handOverEmpSite } from '../../lib/empHandoff';
import { fetchEffectivePrices, EffectivePrices } from '../../lib/pricing';
import FavoriteButton from '../../components/FavoriteButton';
import ActiveChargingWidget from '../../components/ActiveChargingWidget';
import PriceSheet from '../../components/PriceSheet';
import PressableScale from '../../components/ui/PressableScale';
import Skeleton from '../../components/ui/Skeleton';

interface QuickAction {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  route: string;
  color: string;
}

/** Rows under "Stations nearby": the nearest ones, whoever runs them. */
const NEARBY_STATION_COUNT = 5;

/** 11.09 → "11", 3.7 → "3.7": foreign operators publish powers to the watt. */
const formatKw = (kw: number) => String(kw >= 10 ? Math.round(kw) : Math.round(kw * 10) / 10);

export default function HomeScreen() {
  const scrollPadding = useTabBarScrollPadding();
  const { colors, isDark } = useTheme();
  const { t, language } = useLanguage();
  const { favorites, isLoaded: favoritesLoaded } = useFavorites();
  const { checkPriceAndNotify } = useNotifications();
  const { format, symbol } = useCurrency();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [priceData, setPriceData] = useState<DailyPrices | null>(null);
  const [nearbyStations, setNearbyStations] = useState<NearbyStation[]>([]);
  const [favoriteStations, setFavoriteStations] = useState<ChargingStation[]>([]);
  const [effectivePrices, setEffectivePrices] = useState<EffectivePrices | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const quickActions: QuickAction[] = [
    { icon: 'map', label: t.home.findStation, route: '/map', color: Colors.brand.accentGreen },
    { icon: 'navigate', label: t.home.planRoute, route: '/route', color: '#3B82F6' },
    { icon: 'flash', label: t.home.spotPrices, route: '/spot-prices', color: '#F59E0B' },
    { icon: 'calendar', label: t.home.myReservations, route: '/reservations', color: '#8B5CF6' },
  ];

  const loadData = useCallback(async () => {
    try {
      // Load spot prices and effective prices in parallel
      const [prices, effective] = await Promise.all([
        fetchSpotPrices(),
        fetchEffectivePrices(),
      ]);

      if (prices) {
        setPriceData(prices);

        // Check if current price triggers any notification alerts
        const currentHour = Math.floor(getCurrentSlot() / 4);
        const currentPrice = prices.prices[currentHour]?.priceKwh;
        if (currentPrice) {
          checkPriceAndNotify(currentPrice);
        }
      }
      if (effective) setEffectivePrices(effective);
    } catch (error) {
      console.error('Error loading home data:', error);
    } finally {
      // Show the screen as soon as prices are in — never block the spinner on the
      // slow GPS fix + 582 KB stations download (that caused the intermittent
      // long startup). Those run below, after render.
      setLoading(false);
    }

    // Location + nearby stations — fetched AFTER render so they can't gate it.
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        // Cap the GPS fix at 4s, then fall back to last-known position.
        const location =
          (await Promise.race([
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
            new Promise<any>((resolve) => setTimeout(() => resolve(null), 4000)),
          ])) || (await Location.getLastKnownPositionAsync());
        if (location) {
          // Die nächstgelegenen Stationen ALLER Netze, nach Entfernung: eigene
          // und Hubject-Roaming gemischt (beide startet die App), das fremde
          // Verzeichnis nur als Lückenfüller. Bis Dezember 2026 standen die
          // eigenen immer vorn — in Brno also nur ZAspot, obwohl ein Dutzend
          // fremde Ladepunkte näher lag.
          const stations = await fetchNearbyStationsMixed(
            location.coords.latitude,
            location.coords.longitude,
            20, // 20km radius
            NEARBY_STATION_COUNT
          );
          setNearbyStations(stations)
          setLocationError(null);
        }
      } else {
        setLocationError('denied'); // display text resolved at render time (HOME_TEXTS)
      }
    } catch (error) {
      console.error('Error loading nearby stations:', error);
    }
  }, []);

  // Ein Tipp auf eine Station muss zu etwas führen, das es auch gibt:
  // eigene Station -> Detailseite (kennt nur OCPP-Ladepunkte),
  // Hubject-Roaming -> Roaming-Screen, der gleich das Start-Blatt DIESES
  //   Standorts öffnet (Übergabe wie von der Karte, lib/empHandoff) — sonst
  //   müsste man ihn dort in einer Liste mit Hunderten wiederfinden,
  // fremdes Verzeichnis -> es existiert keine Detailseite, also Navigation.
  const openNearbyStation = useCallback((station: NearbyStation) => {
    if (station.kind === 'ocpp') {
      router.push(`/station/${station.id}`);
    } else if (station.kind === 'roaming') {
      if (station.emp_site) handOverEmpSite(station.emp_site);
      router.push('/emp-stations');
    } else {
      openNavigationTo(station.latitude, station.longitude, station.name);
    }
  }, []);

  // Load favorite stations when favorites change
  useEffect(() => {
    if (favoritesLoaded && favorites.length > 0) {
      fetchStationsByIds(favorites.slice(0, 3)).then(setFavoriteStations);
    } else {
      setFavoriteStations([]);
    }
  }, [favorites, favoritesLoaded]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-refresh prices every 60 seconds — only while home is visible and the
  // app is foregrounded (tabs stay mounted, so plain intervals never stop).
  useFocusedInterval(async () => {
    const ep = await fetchEffectivePrices();
    if (ep) setEffectivePrices(ep);
  }, 60 * 1000);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Use effective spot price from current-spot-price API (updates every 15 min)
  // Falls back to hourly OTE price if effective prices not available
  const currentSlot = getCurrentSlot();
  const currentHour = Math.floor(currentSlot / 4);
  const currentPrice = effectivePrices?.spotPrice || priceData?.prices[currentHour]?.priceKwh || 0;
  const prevPrice = priceData?.prices[Math.max(0, currentHour - 1)]?.priceKwh || currentPrice;
  const trend = currentPrice < prevPrice ? 'falling' : currentPrice > prevPrice ? 'rising' : 'stable';

  // Find best time
  const bestSlot = priceData?.stats.lowestSlot || 0;
  const bestTime = priceData?.prices[bestSlot]?.time || '--:--';

  const getTrendIcon = (t: string): keyof typeof Ionicons.glyphMap => {
    switch (t) {
      case 'rising': return 'trending-up';
      case 'falling': return 'trending-down';
      default: return 'remove';
    }
  };

  if (loading) {
    // Content-shaped skeleton: mirrors header + price card + quick-actions grid
    // so the screen doesn't "jump" when real data replaces it.
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.scrollContent, { paddingBottom: scrollPadding }]}>
          <View style={[styles.header, { marginBottom: Layout.spacing.md }]}>
            <View style={{ gap: 8 }}>
              <Skeleton width={90} height={14} />
              <Skeleton width={140} height={28} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Skeleton width={44} height={44} borderRadius={22} />
              <Skeleton width={44} height={44} borderRadius={22} />
            </View>
          </View>
          <Skeleton height={170} borderRadius={16} style={{ marginBottom: Layout.spacing.lg }} />
          <Skeleton height={220} borderRadius={16} style={{ marginBottom: Layout.spacing.lg }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Layout.spacing.md }}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} width="47%" height={104} borderRadius={16} />
            ))}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: scrollPadding }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.brand.accentGreen}
          />
        }
      >
        {/* Open debt from an earlier charge — explains a zero balance after a top-up */}
        <DebtBanner />

        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.welcomeText, { color: colors.textSecondary }]}>
              {t.home.welcome}
            </Text>
            <Text style={[styles.appName, { color: colors.text }]}>
              ZAspot
            </Text>
          </View>
          <View style={styles.headerActions}>
            {/* QR scan — primary action for a charging app, available right on the
                home screen (previously only reachable from the map tab). */}
            <PressableScale
              style={[styles.themeToggle, { backgroundColor: Colors.brand.accentGreen }]}
              onPress={() => router.push('/scan')}
              scaleTo={0.88}
              accessibilityLabel="Skenovat QR kód stanice"
            >
              <Ionicons name="qr-code-outline" size={22} color="#FFFFFF" />
            </PressableScale>
            <PressableScale
              style={[styles.themeToggle, { backgroundColor: colors.surface }]}
              onPress={() => router.push('/profile')}
              scaleTo={0.88}
              accessibilityLabel={t.tabs.profile}
            >
              <Ionicons name="settings-outline" size={24} color={colors.text} />
            </PressableScale>
          </View>
        </View>

        {/* Active Charging Session */}
        <ActiveChargingWidget />

        {/* Pricing — Spot vs ZAfix split (mirrors the zaspot.cz homepage sheet).
            Needs the effective-prices payload (carries the ZAfix fields); while it
            loads we show a slim spot-only fallback so the screen never looks empty. */}
        <Animated.View entering={FadeInDown.delay(60).springify().damping(16)}>
        {effectivePrices ? (
          <PriceSheet
            prices={effectivePrices}
            language={language}
            colors={colors}
            isDark={isDark}
            timeSlot={effectivePrices.timeSlot}
            onPressDetails={() => router.push('/spot-prices')}
          />
        ) : (
          <View style={[styles.priceCard, { backgroundColor: colors.surface }]}>
            <View style={styles.priceHeader}>
              <View style={styles.priceHeaderLeft}>
                <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>
                  {t.home.priceNow}
                </Text>
                <View style={[styles.liveBadge, { backgroundColor: Colors.brand.accentGreen + '20' }]}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>LIVE</Text>
                </View>
              </View>
            </View>
            <View style={styles.priceMain}>
              <Text style={[styles.priceValue, { color: getPriceColor(currentPrice) }]}>
                {currentPrice.toFixed(2)}
              </Text>
              <Text style={[styles.priceUnit, { color: colors.textSecondary }]}>
                {t.home.perKwh}
              </Text>
            </View>
          </View>
        )}
        </Animated.View>

        {/* Daily spot stats (low / avg / high) + best-time-to-charge CTA */}
        <Animated.View
          entering={FadeInDown.delay(140).springify().damping(16)}
          style={[styles.statsCard, { backgroundColor: colors.surface }]}
        >
          <View style={styles.statsHeader}>
            <Text style={[styles.statsTitle, { color: colors.text }]}>
              {t.spotPrices.title}
            </Text>
            <View style={styles.trendContainer}>
              <Ionicons
                name={getTrendIcon(trend)}
                size={18}
                color={trend === 'falling' ? Colors.spotPrice.veryLow : trend === 'rising' ? Colors.spotPrice.high : colors.textMuted}
              />
              <Text style={[
                styles.trendText,
                { color: trend === 'falling' ? Colors.spotPrice.veryLow : trend === 'rising' ? Colors.spotPrice.high : colors.textMuted }
              ]}>
                {trend === 'falling' ? t.spotPrices.falling : trend === 'rising' ? t.spotPrices.rising : t.spotPrices.stable}
              </Text>
            </View>
          </View>

          <View style={styles.priceMain}>
            <Text style={[styles.priceValue, { color: getPriceColor(currentPrice) }]}>
              {format(currentPrice, { symbol: false, decimals: 2 })}
            </Text>
            <Text style={[styles.priceUnit, { color: colors.textSecondary }]}>
              {`${symbol}/kWh`}
            </Text>
          </View>

          {/* Effective DC/AC Prices */}
          {effectivePrices && (
            <View style={styles.effectivePriceRow}>
              <View style={[styles.effectivePriceBox, { backgroundColor: Colors.brand.accentGreen + '12' }]}>
                <Text style={[styles.effectivePriceLabel, { color: colors.textSecondary }]}>AC</Text>
                <Text style={[styles.effectivePriceValue, { color: Colors.brand.accentGreen }]}>
                  {format(effectivePrices.acPrice, { symbol: false, decimals: 2 })}
                </Text>
                <Text style={[styles.effectivePriceUnit, { color: colors.textMuted }]}>{`${symbol}/kWh`}</Text>
              </View>
              <View style={[styles.effectivePriceBox, { backgroundColor: '#EF4444' + '12' }]}>
                <Text style={[styles.effectivePriceLabel, { color: colors.textSecondary }]}>DC</Text>
                <Text style={[styles.effectivePriceValue, { color: '#EF4444' }]}>
                  {format(effectivePrices.dcPrice, { symbol: false, decimals: 2 })}
                </Text>
                <Text style={[styles.effectivePriceUnit, { color: colors.textMuted }]}>{`${symbol}/kWh`}</Text>
              </View>
            </View>
          )}

          <View style={styles.priceStats}>
            <View style={styles.statItem}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                {t.spotPrices.lowest}
              </Text>
              <Text style={[styles.statValue, { color: Colors.spotPrice.veryLow }]}>
                {format(priceData?.stats.lowest ?? 0, { symbol: false, decimals: 2 })}
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                {t.spotPrices.average}
              </Text>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {format(priceData?.stats.average ?? 0, { symbol: false, decimals: 2 })}
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                {t.spotPrices.highest}
              </Text>
              <Text style={[styles.statValue, { color: Colors.spotPrice.high }]}>
                {format(priceData?.stats.highest ?? 0, { symbol: false, decimals: 2 })}
              </Text>
            </View>
          </View>

          {/* Best Time to Charge */}
          <PressableScale
            style={[styles.bestTimeContainer, { backgroundColor: isDark ? colors.surfaceSecondary : '#ECFDF5' }]}
            onPress={() => router.push('/spot-prices')}
            scaleTo={0.98}
          >
            <Ionicons name="time-outline" size={20} color={Colors.brand.accentGreen} />
            <Text style={[styles.bestTimeText, { color: Colors.brand.accentGreen }]}>
              {t.spotPrices.bestTime}: {bestTime}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={Colors.brand.accentGreen} />
          </PressableScale>
        </Animated.View>

        {/* Quick Actions */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t.home.quickActions}
          </Text>
        </View>

        <View style={styles.quickActionsGrid}>
          {quickActions.map((action, index) => (
            <Animated.View
              key={index}
              entering={FadeInDown.delay(220 + index * 60).springify().damping(16)}
              style={styles.quickActionWrap}
            >
              <PressableScale
                style={[styles.quickActionCard, { backgroundColor: colors.surface }]}
                onPress={() => router.push(action.route as any)}
                scaleTo={0.94}
              >
                <View style={[styles.quickActionIcon, { backgroundColor: `${action.color}20` }]}>
                  <Ionicons name={action.icon} size={28} color={action.color} />
                </View>
                <Text style={[styles.quickActionLabel, { color: colors.text }]}>
                  {action.label}
                </Text>
              </PressableScale>
            </Animated.View>
          ))}
        </View>

        {/* Favorite Stations */}
        {favoriteStations.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                <Ionicons name="heart" size={18} color={Colors.brand.accentGreen} /> {HOME_TEXTS[language].favoriteStations}
              </Text>
              {favorites.length > 3 && (
                <TouchableOpacity onPress={() => router.push('/map')}>
                  <Text style={[styles.viewAllText, { color: Colors.brand.accentGreen }]}>
                    +{favorites.length - 3}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.stationsList}>
              {favoriteStations.map((station, idx) => (
                <Animated.View key={station.id} entering={FadeInDown.delay(idx * 60).springify().damping(16)}>
                <PressableScale
                  style={[styles.stationCard, { backgroundColor: colors.surface }]}
                  onPress={() => router.push(`/station/${station.id}`)}
                >
                  <View style={[
                    styles.stationTypeIcon,
                    { backgroundColor: station.type === 'DC' ? '#EF4444' : Colors.brand.accentGreen }
                  ]}>
                    <Ionicons name="flash" size={16} color="#FFFFFF" />
                  </View>
                  <View style={styles.stationInfo}>
                    <Text style={[styles.stationName, { color: colors.text }]} numberOfLines={1}>
                      {station.name}
                    </Text>
                    <Text style={[styles.stationAddress, { color: colors.textSecondary }]} numberOfLines={1}>
                      {station.address}
                    </Text>
                  </View>
                  <View style={styles.stationMeta}>
                    <FavoriteButton stationId={station.id} size={20} />
                    <View style={[
                      styles.typeBadge,
                      { backgroundColor: station.type === 'DC' ? '#FEE2E2' : '#ECFDF5' }
                    ]}>
                      <Text style={[
                        styles.typeBadgeText,
                        { color: station.type === 'DC' ? '#EF4444' : Colors.brand.accentGreen }
                      ]}>
                        {station.power_kw} kW
                      </Text>
                    </View>
                  </View>
                </PressableScale>
                </Animated.View>
              ))}
            </View>
          </>
        )}

        {/* Nearby Stations */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t.home.nearbyStations}
          </Text>
          <TouchableOpacity onPress={() => router.push('/map')}>
            <Text style={[styles.viewAllText, { color: Colors.brand.accentGreen }]}>
              {t.home.viewAll}
            </Text>
          </TouchableOpacity>
        </View>

        {nearbyStations.length > 0 ? (
          <View style={styles.stationsList}>
            {nearbyStations.map((station, idx) => (
              <Animated.View key={station.id} entering={FadeInDown.delay(idx * 60).springify().damping(16)}>
              <PressableScale
                style={[styles.stationCard, { backgroundColor: colors.surface }]}
                onPress={() => openNearbyStation(station)}
              >
                <View style={[
                  styles.stationTypeIcon,
                  { backgroundColor: station.type === 'DC' ? '#EF4444' : Colors.brand.accentGreen }
                ]}>
                  <Ionicons name="flash" size={16} color="#FFFFFF" />
                </View>
                <View style={styles.stationInfo}>
                  <Text style={[styles.stationName, { color: colors.text }]} numberOfLines={1}>
                    {station.name}
                  </Text>
                  <Text style={[styles.stationAddress, { color: colors.textSecondary }]} numberOfLines={1}>
                    {station.distance_km < 10
                      ? station.distance_km.toFixed(1)
                      : Math.round(station.distance_km)}{' km · '}
                    {/* Gemeldet belegt — die Station bleibt in der Liste (am
                        Lader mit dem eigenen Auto steht genau das), aber wer
                        erst hinfahren will, soll es vorher sehen. */}
                    {station.occupancy === 'occupied' && (
                      <>
                        <Text style={styles.stationOccupied}>{t.map.occupied}</Text>
                        {' · '}
                      </>
                    )}
                    {station.address}
                  </Text>
                </View>
                <View style={styles.stationMeta}>
                  {/* Verzeichnis-Stationen haben keine Detailseite — der Tipp
                      öffnet die Navigation, das Symbol kündigt das an. */}
                  {station.kind === 'directory' ? (
                    <Ionicons name="navigate-outline" size={18} color={colors.textMuted} />
                  ) : (
                    <FavoriteButton stationId={station.id} size={20} />
                  )}
                  <View style={[
                    styles.typeBadge,
                    { backgroundColor: station.type === 'DC' ? '#FEE2E2' : '#ECFDF5' }
                  ]}>
                    <Text style={[
                      styles.typeBadgeText,
                      { color: station.type === 'DC' ? '#EF4444' : Colors.brand.accentGreen }
                    ]}>
                      {station.type} {formatKw(station.power_kw)} kW
                    </Text>
                  </View>
                </View>
              </PressableScale>
              </Animated.View>
            ))}
          </View>
        ) : (
          <View style={[styles.nearbyCard, { backgroundColor: colors.surface }]}>
            <View style={styles.nearbyContent}>
              <Ionicons name="location" size={40} color={Colors.brand.accentGreen} />
              <Text style={[styles.nearbyText, { color: colors.textSecondary }]}>
                {locationError ? HOME_TEXTS[language].locationDenied : HOME_TEXTS[language].enableGps}
              </Text>
              <TouchableOpacity
                style={styles.enableLocationBtn}
                onPress={() => router.push('/map')}
              >
                <Text style={styles.enableLocationText}>
                  {t.home.findStation}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Data source info */}
        <View style={styles.dataSource}>
          <Text style={[styles.dataSourceText, { color: colors.textMuted }]}>
            OTE-CR • {t.spotPrices.lastUpdated}: {new Date().toLocaleTimeString(getLocale(language), { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Layout.spacing.lg,
  },
  welcomeText: {
    fontSize: Layout.fontSize.sm,
    marginBottom: 2,
  },
  appName: {
    fontSize: Layout.fontSize.xxl,
    fontWeight: 'bold',
  },
  headerActions: {
    flexDirection: 'row',
    gap: Layout.spacing.sm,
  },
  themeToggle: {
    width: 44,
    height: 44,
    borderRadius: Layout.borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  priceCard: {
    borderRadius: Layout.borderRadius.xl,
    padding: Layout.spacing.lg,
    marginBottom: Layout.spacing.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statsCard: {
    borderRadius: Layout.borderRadius.xl,
    padding: Layout.spacing.lg,
    marginBottom: Layout.spacing.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Layout.spacing.md,
  },
  statsTitle: {
    fontSize: Layout.fontSize.md,
    fontWeight: '700',
  },
  priceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Layout.spacing.sm,
  },
  priceHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.spacing.sm,
  },
  priceLabel: {
    fontSize: Layout.fontSize.md,
    fontWeight: '500',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Layout.borderRadius.full,
    gap: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.brand.accentGreen,
  },
  liveText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: Colors.brand.accentGreen,
  },
  trendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trendText: {
    fontSize: Layout.fontSize.sm,
    fontWeight: '600',
  },
  priceMain: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: Layout.spacing.lg,
  },
  priceValue: {
    fontSize: 56,
    fontWeight: 'bold',
    letterSpacing: -2,
  },
  priceUnit: {
    fontSize: Layout.fontSize.lg,
    marginLeft: Layout.spacing.sm,
  },
  effectivePriceRow: {
    flexDirection: 'row',
    gap: Layout.spacing.sm,
    marginBottom: Layout.spacing.lg,
  },
  effectivePriceBox: {
    flex: 1,
    borderRadius: Layout.borderRadius.lg,
    padding: Layout.spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  effectivePriceLabel: {
    fontSize: Layout.fontSize.xs,
    fontWeight: '700',
  },
  effectivePriceValue: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -1,
  },
  effectivePriceUnit: {
    fontSize: 10,
  },
  priceStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Layout.spacing.md,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 30,
    marginHorizontal: Layout.spacing.sm,
  },
  statLabel: {
    fontSize: Layout.fontSize.xs,
    marginBottom: 4,
  },
  statValue: {
    fontSize: Layout.fontSize.lg,
    fontWeight: '600',
  },
  bestTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Layout.spacing.md,
    borderRadius: Layout.borderRadius.lg,
    gap: Layout.spacing.sm,
  },
  bestTimeText: {
    flex: 1,
    fontSize: Layout.fontSize.sm,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Layout.spacing.md,
  },
  sectionTitle: {
    fontSize: Layout.fontSize.lg,
    fontWeight: '600',
  },
  viewAllText: {
    fontSize: Layout.fontSize.sm,
    fontWeight: '600',
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Layout.spacing.md,
    marginBottom: Layout.spacing.lg,
  },
  quickActionWrap: {
    width: '47%',
  },
  quickActionCard: {
    width: '100%',
    padding: Layout.spacing.lg,
    borderRadius: Layout.borderRadius.xl,
    alignItems: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: Layout.borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Layout.spacing.sm,
  },
  quickActionLabel: {
    fontSize: Layout.fontSize.sm,
    fontWeight: '600',
    textAlign: 'center',
  },
  stationsList: {
    gap: Layout.spacing.sm,
    marginBottom: Layout.spacing.md,
  },
  stationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Layout.spacing.md,
    borderRadius: Layout.borderRadius.lg,
    gap: Layout.spacing.md,
  },
  stationTypeIcon: {
    width: 36,
    height: 36,
    borderRadius: Layout.borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stationInfo: {
    flex: 1,
  },
  stationName: {
    fontSize: Layout.fontSize.md,
    fontWeight: '600',
    marginBottom: 2,
  },
  stationAddress: {
    fontSize: Layout.fontSize.sm,
  },
  stationOccupied: {
    color: Colors.marker.occupied,
    fontWeight: '600',
  },
  stationMeta: {
    alignItems: 'flex-end',
    gap: 4,
  },
  stationPower: {
    fontSize: Layout.fontSize.sm,
    fontWeight: '600',
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Layout.borderRadius.sm,
  },
  typeBadgeText: {
    fontSize: Layout.fontSize.xs,
    fontWeight: '600',
  },
  nearbyCard: {
    borderRadius: Layout.borderRadius.xl,
    padding: Layout.spacing.xl,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  nearbyContent: {
    alignItems: 'center',
    gap: Layout.spacing.md,
  },
  nearbyText: {
    fontSize: Layout.fontSize.md,
    textAlign: 'center',
  },
  enableLocationBtn: {
    backgroundColor: Colors.brand.accentGreen,
    paddingHorizontal: Layout.spacing.xl,
    paddingVertical: Layout.spacing.md,
    borderRadius: Layout.borderRadius.full,
  },
  enableLocationText: {
    color: '#FFFFFF',
    fontSize: Layout.fontSize.md,
    fontWeight: '600',
  },
  dataSource: {
    marginTop: Layout.spacing.md,
    alignItems: 'center',
  },
  dataSourceText: {
    fontSize: Layout.fontSize.xs,
  },
});
