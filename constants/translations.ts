/**
 * ZAspot App Translations
 * Matching the web app translations from data/appInfo.ts
 * Languages: Czech (cz), English (en), German (de), Polish (pl), Croatian (hr)
 */

export type Language = 'cz' | 'en' | 'de' | 'pl' | 'hr';

export interface Translations {
  // Tab navigation
  tabs: {
    home: string;
    map: string;
    spotPrices: string;
    route: string;
    profile: string;
  };

  // Home screen
  home: {
    welcome: string;
    currentPrice: string;
    priceNow: string;
    perKwh: string;
    nearbyStations: string;
    viewAll: string;
    quickActions: string;
    findStation: string;
    planRoute: string;
    myReservations: string;
    spotPrices: string;
  };

  // Map screen
  map: {
    title: string;
    searchPlaceholder: string;
    filters: string;
    allStations: string;
    available: string;
    dcOnly: string;
    acOnly: string;
    minPower: string;
    stationDetails: string;
    connectors: string;
    power: string;
    price: string;
    status: string;
    available_status: string;
    occupied: string;
    offline: string;
    navigate: string;
    reserve: string;
    distance: string;
    favoritesOnly: string;
    freeParking: string;
    connectorType: string;
    resetFilters: string;
    allTypes: string;
    onlyZaspot: string;
  };

  // Spot prices screen
  spotPrices: {
    title: string;
    subtitle: string;
    today: string;
    week: string;
    month: string;
    average: string;
    current: string;
    lowest: string;
    highest: string;
    bestTime: string;
    priceAlert: string;
    setAlert: string;
    currency: string;
    perMwh: string;
    perKwh: string;
    lastUpdated: string;
    trend: string;
    rising: string;
    falling: string;
    stable: string;
    hourlyPrices: string;
    chargeNow: string;
    waitForBetter: string;
    savingPotential: string;
  };

  // Route planner
  route: {
    title: string;
    subtitle: string;
    from: string;
    to: string;
    currentLocation: string;
    calculateRoute: string;
    distance: string;
    duration: string;
    estimatedCost: string;
    chargingStops: string;
    addStop: string;
    noStationsFound: string;
    calculating: string;
    batteryLevel: string;
    vehicleRange: string;
    noVehicleHint: string;
    activeVehicle: string;
    // Location & errors
    myLocation: string;
    locationDenied: string;
    locationFailed: string;
    invalidAddresses: string;
    planningFailed: string;
    tapToChange: string;
    // Route result labels
    driving: string;
    chargingTime: string;
    noChargingNeeded: string;
    sufficientBattery: string;
    fromStart: string;
    estimatedPrice: string;
    emptyStateTitle: string;
    emptyStateDesc: string;
    routeIncomplete: string;
    stationsAlongRoute: string;
  };

  // Profile screen
  profile: {
    title: string;
    settings: string;
    language: string;
    theme: string;
    notifications: string;
    vehicleProfile: string;
    saveToAccount: string;
    synced: string;
    localOnly: string;
    customVehicle: string;
    customVehicleHint: string;
    batteryKwh: string;
    avgConsumption: string;
    batteryCapacity: string;
    maxChargingPower: string;
    priceAlerts: string;
    reservations: string;
    history: string;
    about: string;
    help: string;
    deleteAccount: string;
    deleteAccountTitle: string;
    deleteAccountIntro: string;
    deleteAccountBullets: string[];
    deleteAccountConfirmLabel: string;
    deleteAccountButton: string;
    deleteAccountConfirmTitle: string;
    deleteAccountConfirmMessage: string;
    deleteAccountEmailMismatch: string;
    deleteAccountActiveSession: string;
    deleteAccountError: string;
    deleteAccountDone: string;
    contact: string;
    version: string;
    logout: string;
    darkMode: string;
    lightMode: string;
    systemDefault: string;
    // Login card
    signIn: string;
    signInSubtitle: string;
    // Credit
    credit: string;
    topUp: string;
    // Notifications
    notificationsOn: string;
    notificationsOff: string;
    enableNotifications: string;
    notifyBelow: string;
    notifyAbove: string;
    sendTestNotification: string;
    // Vehicle section
    vehicleSectionTitle: string;
    myVehicle: string;
    selectVehicle: string;
    battery: string;
    range: string;
    maxCharging: string;
    // AutoCharge
    autoChargeVehicleCount: string;
    newVehicle: string;
    addVehicle: string;
    vehicleNamePlaceholder: string;
    autoChargeEmpty: string;
    enterMacManually: string;
    vehicleName: string;
    macHintTesla: string;
    macHintVw: string;
    // RFID
    rfidCards: string;
    addRfidCard: string;
    rfidCardNumber: string;
    cardName: string;
    // Delete vehicle
    removeVehicle: string;
    removeVehicleConfirm: string;
    yes: string;
    no: string;
    // Section headers & menu labels
    walletSection: string;
    discoverSection: string;
    achievements: string;
    topUpCredit: string;
    myCards: string;
    shop: string;
    communityEnergy: string;
    eRoaming: string;
    currency: string;
    mapDefault: string;
    mapDefaultAll: string;
    mapDefaultZaspot: string;
    mapRemember: string;
    // Custom vehicle placeholders & validation
    maxPowerPlaceholder: string;
    macPlaceholder: string;
    enterVehicleName: string;
    enterBatteryCapacity: string;
    enterAvgConsumption: string;
  };

  // Reservations
  reservations: {
    title: string;
    upcoming: string;
    past: string;
    noReservations: string;
    createNew: string;
    cancel: string;
    confirm: string;
    selectDate: string;
    selectTime: string;
    duration: string;
    totalCost: string;
    status: string;
    pending: string;
    confirmed: string;
    cancelled: string;
    completed: string;
    cancelConfirm: string;
    loginRequired: string;
    signIn: string;
    deposit: string;
  };

  // History screen
  history: {
    title: string;
    noHistory: string;
    noHistoryDesc: string;
    active: string;
    completed: string;
    viewReceipt: string;
    loginRequired: string;
    login: string;
    energy: string;
    power: string;
    cost: string;
    date: string;
    duration: string;
  };

  // Receipt screen
  receipt: {
    title: string;
    loading: string;
    error: string;
    station: string;
    connector: string;
    date: string;
    startTime: string;
    endTime: string;
    duration: string;
    energy: string;
    avgPrice: string;
    subtotalNet: string;
    vat: string;
    totalGross: string;
    total: string;
    status: string;
    completed: string;
    active: string;
    share: string;
    sendEmail: string;
    emailSent: string;
    emailError: string;
    back: string;
    receiptNo: string;
  };

  // Station detail screen
  station: {
    loading: string;
    error: string;
    back: string;
    online: string;
    offline: string;
    connectors: string;
    startCharging: string;
    stopCharging: string;
    navigate: string;
    favorite: string;
    loginRequired: string;
    login: string;
    starting: string;
    stopping: string;
    activeSession: string;
    energy: string;
    duration: string;
    cost: string;
    power: string;
    soc: string;
    stats: string;
    totalSessions: string;
    totalEnergy: string;
    confirmStop: string;
    yes: string;
    no: string;
    errorStarting: string;
    errorStopping: string;
    insufficientCredit: string;
    stationOffline: string;
    currentPrices: string;
    acPrice: string;
    dcPrice: string;
    fixedPrice: string;
    spotPrice: string;
    perKwh: string;
    timeSlot: string;
    statusAvailable: string;
    statusCharging: string;
    statusPreparing: string;
    statusFaulted: string;
    statusUnavailable: string;
    statusSuspendedEV: string;
    statusSuspendedEVSE: string;
    reserve: string;
    reserveConfirm: string;
    reserveDeposit: string;
    reserveSuccess: string;
    reserveError: string;
    reserving: string;
    newVehicleDetected: string;
    autoChargeAdded: string;
  };

  // Common
  common: {
    loading: string;
    error: string;
    retry: string;
    cancel: string;
    save: string;
    close: string;
    back: string;
    next: string;
    done: string;
    search: string;
    noResults: string;
    km: string;
    min: string;
    hour: string;
    kw: string;
    kwh: string;
  };

  // Notifications
  notifications: {
    lowPriceTitle: string;
    highPriceTitle: string;
    currentPrice: string;
    below: string;
    above: string;
    idealChargingTime: string;
    considerDelaying: string;
    testTitle: string;
    testBody: string;
    reservationSoonTitle: string;
    reservationStartsIn: string;
    chargingStartedTitle: string;
    chargingStartedAt: string;
    chargingCompleteTitle: string;
  };

  // Achievements screen
  achievements: {
    title: string;
    earnedCount: string;
    earned: string;
    inProgress: string;
  };

  // Community energy screen
  community: {
    title: string;
    members: string;
    myShare: string;
    consumed: string;
    saved: string;
    thisMonth: string;
    billing: string;
    noBilling: string;
    infoText: string;
    availableCommunities: string;
    noCommunities: string;
    howItWorks: string;
    interestedCta: string;
    interestedSubject: string;
    loginTitle: string;
    loginMessage: string;
    applySentTitle: string;
    applySentMessage: string;
    applyError: string;
    roleQuestion: string;
    producer: string;
    consumer: string;
  };

  // Price alerts screen
  priceAlerts: {
    title: string;
    newAlert: string;
    spotPriceLabel: string;
    whenBelow: string;
    whenAbove: string;
    createAlert: string;
    invalidValue: string;
    deleteTitle: string;
    delete: string;
    whenPriceBelow: string;
    whenPriceAbove: string;
    via: string;
    noAlerts: string;
  };

  // RFID tags screen
  rfidTags: {
    title: string;
    addTag: string;
    uidPlaceholder: string;
    descPlaceholder: string;
    add: string;
    addError: string;
    deleteTitle: string;
    delete: string;
    noTags: string;
  };

  // About screen
  topUpScreen: {
    title: string;
    minAmount: string;
    maxAmount: string;
    startFailed: string;
    pendingPayment: string;
    tryAgain: string;
    notAuthenticated: string;
    paidTitle: string;
    paidWithSavedCard: string;
    error: string;
    transferFailed: string;
    cancelTitle: string;
    cancelMessage: string;
    back: string;
    cancel: string;
    cancelFailed: string;
  };
  about: {
    legal: string;
    privacy: string;
    terms: string;
    website: string;
  };

  // Wallet transaction history
  walletHistory: {
    title: string;
    empty: string;
    emptyHint: string;
    loginRequired: string;
    typeTopup: string;
    typeCharge: string;
    typeRefund: string;
    typeAdjustment: string;
    typeCommunity: string;
    typeBankTransfer: string;
  };

  // Company info
  company: {
    name: string;
    phone: string;
    email: string;
    website: string;
  };
}

export const translations: Record<Language, Translations> = {
  cz: {
    tabs: {
      home: 'Domů',
      map: 'Mapa',
      spotPrices: 'Ceny',
      route: 'Trasa',
      profile: 'Profil',
    },
    home: {
      welcome: 'Vítejte v',
      currentPrice: 'Aktuální cena',
      priceNow: 'Cena teď',
      perKwh: 'Kč/kWh',
      nearbyStations: 'Stanice v okolí',
      viewAll: 'Zobrazit vše',
      quickActions: 'Rychlé akce',
      findStation: 'Najít stanici',
      planRoute: 'Plánovat cestu',
      myReservations: 'Moje rezervace',
      spotPrices: 'Spotové ceny',
    },
    map: {
      title: 'Mapa stanic',
      searchPlaceholder: 'Hledat stanici...',
      filters: 'Filtry',
      allStations: 'Všechny stanice',
      available: 'Dostupné',
      dcOnly: 'Pouze DC',
      acOnly: 'Pouze AC',
      minPower: 'Min. výkon',
      stationDetails: 'Detail stanice',
      connectors: 'Konektory',
      power: 'Výkon',
      price: 'Cena',
      status: 'Stav',
      available_status: 'Dostupná',
      occupied: 'Obsazená',
      offline: 'Offline',
      navigate: 'Navigovat',
      reserve: 'Rezervovat',
      distance: 'Vzdálenost',
      favoritesOnly: 'Pouze oblíbené',
      freeParking: 'Parkování zdarma',
      connectorType: 'Typ konektoru',
      resetFilters: 'Resetovat filtry',
      allTypes: 'Vše',
      onlyZaspot: 'Jen ZAspot',
    },
    spotPrices: {
      title: 'Spotové ceny elektřiny',
      subtitle: 'Aktuální ceny na burze',
      today: 'Dnes',
      week: 'Týden',
      month: 'Měsíc',
      average: 'Průměr',
      current: 'Aktuální',
      lowest: 'Nejnižší',
      highest: 'Nejvyšší',
      bestTime: 'Nejlepší čas k nabíjení',
      priceAlert: 'Cenový alert',
      setAlert: 'Nastavit upozornění',
      currency: 'CZK',
      perMwh: 'Kč/MWh',
      perKwh: 'Kč/kWh',
      lastUpdated: 'Poslední aktualizace',
      trend: 'Trend',
      rising: 'Stoupá',
      falling: 'Klesá',
      stable: 'Stabilní',
      hourlyPrices: 'Hodinové ceny',
      chargeNow: 'Nabíjejte nyní!',
      waitForBetter: 'Počkejte na lepší cenu',
      savingPotential: 'Potenciál úspory',
    },
    route: {
      title: 'Plánovat cestu',
      subtitle: 'Najděte optimální trasu s nabíjecími stanicemi',
      from: 'Odkud',
      to: 'Kam',
      currentLocation: 'Aktuální poloha',
      calculateRoute: 'Vypočítat trasu',
      distance: 'Vzdálenost',
      duration: 'Doba jízdy',
      estimatedCost: 'Odhadované náklady',
      chargingStops: 'Nabíjecí zastávky',
      addStop: 'Přidat zastávku',
      noStationsFound: 'Žádné stanice na trase',
      calculating: 'Vypočítávám...',
      batteryLevel: 'Stav baterie',
      vehicleRange: 'Dojezd vozidla',
      noVehicleHint: 'Vyberte si vozidlo v profilu pro přesnější výpočet',
      activeVehicle: 'Aktivní vozidlo',
      myLocation: 'Moje poloha',
      locationDenied: 'Přístup k poloze byl zamítnut',
      locationFailed: 'Nepodařilo se získat polohu',
      invalidAddresses: 'Zadejte platné adresy pro start a cíl',
      planningFailed: 'Nepodařilo se naplánovat trasu',
      tapToChange: 'Klepněte pro změnu hodnot',
      driving: 'Jízda',
      chargingTime: 'Nabíjení',
      noChargingNeeded: 'Žádné nabíjení není potřeba!',
      sufficientBattery: 'S aktuální baterií dojedete na cíl bez zastávky.',
      fromStart: 'od startu',
      estimatedPrice: 'Odhadovaná cena',
      emptyStateTitle: 'Naplánujte si cestu',
      emptyStateDesc: 'Zadejte odkud a kam jedete, a najdeme vám optimální nabíjecí zastávky ze sítě ZAspot',
      routeIncomplete: 'Pozor: na části trasy nejsou v naší síti nabíjecí stanice. Trasa může být neúplná — zkontrolujte pokrytí v cílové oblasti.',
      stationsAlongRoute: 'Stanice na trase',
    },
    profile: {
      title: 'Profil',
      settings: 'Nastavení',
      language: 'Jazyk',
      theme: 'Vzhled',
      notifications: 'Oznámení',
      priceAlerts: 'Cenové alerty',
      reservations: 'Moje rezervace',
      vehicleProfile: 'Profil vozidla',
      saveToAccount: 'Uložit na účet',
      synced: 'Synchronizováno',
      localOnly: 'Pouze lokálně',
      customVehicle: 'Vlastní vozidlo',
      customVehicleHint: 'Zadejte vlastní název, baterii a spotřebu',
      batteryKwh: 'Kapacita baterie (kWh)',
      avgConsumption: 'Průměrná spotřeba (kWh/100 km)',
      batteryCapacity: 'Kapacita baterie',
      maxChargingPower: 'Max. nabíjecí výkon',
      history: 'Historie nabíjení',
      about: 'O aplikaci',
      help: 'Nápověda',
      deleteAccount: 'Smazat účet',
      deleteAccountTitle: 'Smazání účtu',
      deleteAccountIntro: 'Smazání účtu je trvalé a nelze jej vrátit zpět. Co se stane:',
      deleteAccountBullets: ['Osobní údaje (jméno, e-mail, telefon) budou anonymizovány', 'Zbývající kredit propadne bez náhrady', 'Uložené platební karty a vozidla budou odstraněny', 'Historie nabíjení zůstane uchována anonymně pro účetní účely (zákonná povinnost)'],
      deleteAccountConfirmLabel: 'Pro potvrzení zadejte svůj e-mail',
      deleteAccountButton: 'Trvale smazat účet',
      deleteAccountConfirmTitle: 'Opravdu smazat účet?',
      deleteAccountConfirmMessage: 'Tato akce je nevratná. Váš účet a zbývající kredit budou nenávratně odstraněny.',
      deleteAccountEmailMismatch: 'Zadaný e-mail neodpovídá vašemu účtu.',
      deleteAccountActiveSession: 'Účet nelze smazat během aktivního nabíjení. Nejprve nabíjení ukončete.',
      deleteAccountError: 'Smazání se nezdařilo. Zkuste to prosím znovu.',
      deleteAccountDone: 'Váš účet byl smazán.',
      contact: 'Kontakt',
      version: 'Verze',
      logout: 'Odhlásit se',
      darkMode: 'Tmavý režim',
      lightMode: 'Světlý režim',
      systemDefault: 'Podle systému',
      // Login card
      signIn: 'Přihlaste se',
      signInSubtitle: 'Pro nabíjení a platby',
      // Credit
      credit: 'Kredit',
      topUp: 'Dobít',
      // Notifications
      notificationsOn: 'Zapnuto',
      notificationsOff: 'Vypnuto',
      enableNotifications: 'Povolit notifikace',
      notifyBelow: 'Upozornit pod',
      notifyAbove: 'Upozornit nad',
      sendTestNotification: 'Odeslat testovací notifikaci',
      // Vehicle section
      vehicleSectionTitle: 'ELEKTROMOBIL',
      myVehicle: 'Moje vozidlo',
      selectVehicle: 'Vybrat vozidlo',
      battery: 'Baterie',
      range: 'Dojezd',
      maxCharging: 'Max nabíjení',
      // AutoCharge
      autoChargeVehicleCount: 'vozidel',
      newVehicle: 'Nové vozidlo',
      addVehicle: 'Přidat',
      vehicleNamePlaceholder: 'Název vozidla (např. Můj Enyaq)',
      autoChargeEmpty: 'Připojte EV k naší stanici - vozidlo se automaticky rozpozná.',
      enterMacManually: 'Zadat MAC adresu ručně',
      vehicleName: 'Název vozidla',
      macHintTesla: 'Tesla: Ovládání → Software → Další info o vozidle',
      macHintVw: 'VW ID: Infotainment → Nastavení → O vozidle',
      // RFID
      rfidCards: 'RFID karty',
      addRfidCard: 'Přidat RFID kartu',
      rfidCardNumber: 'Číslo RFID karty',
      cardName: 'Název karty',
      // Delete vehicle
      removeVehicle: 'Odebrat vozidlo',
      removeVehicleConfirm: 'Opravdu chcete odebrat toto vozidlo?',
      yes: 'Ano',
      no: 'Ne',
      // Section headers & menu labels
      walletSection: 'Peněženka & platby',
      discoverSection: 'Objevit',
      achievements: 'Úspěchy',
      topUpCredit: 'Dobít kredit',
      myCards: 'Moje karty',
      shop: 'Obchod',
      communityEnergy: 'Komunitní energetika',
      eRoaming: 'eRoaming (Hubject)',
      currency: 'Měna',
      mapDefault: 'Mapa: výchozí zobrazení',
      mapDefaultAll: 'Všechny stanice',
      mapDefaultZaspot: 'Jen ZAspot',
      mapRemember: 'Pamatovat volbu na mapě',
      // Custom vehicle placeholders & validation
      maxPowerPlaceholder: 'Max. nabíjecí výkon kW (např. 150)',
      macPlaceholder: 'MAC (např. 98:ED:5C:89:BE:0E)',
      enterVehicleName: 'Zadejte název vozidla',
      enterBatteryCapacity: 'Zadejte kapacitu baterie v kWh',
      enterAvgConsumption: 'Zadejte průměrnou spotřebu v kWh/100 km',
    },
    reservations: {
      title: 'Rezervace',
      upcoming: 'Nadcházející',
      past: 'Minulé',
      noReservations: 'Žádné rezervace',
      createNew: 'Vytvořit novou',
      cancel: 'Zrušit',
      confirm: 'Potvrdit',
      selectDate: 'Vyberte datum',
      selectTime: 'Vyberte čas',
      duration: 'Doba trvání',
      totalCost: 'Celková cena',
      status: 'Stav',
      pending: 'Čeká na potvrzení',
      confirmed: 'Potvrzeno',
      cancelled: 'Zrušeno',
      completed: 'Dokončeno',
      cancelConfirm: 'Opravdu chcete zrušit tuto rezervaci?',
      loginRequired: 'Pro zobrazení rezervací se přihlaste.',
      signIn: 'Přihlásit se',
      deposit: 'Záloha',
    },
    history: {
      title: 'Historie nabíjení',
      noHistory: 'Zatím žádné nabíjení',
      noHistoryDesc: 'Po prvním nabíjení se zde zobrazí vaše historie.',
      active: 'Aktivní',
      completed: 'Dokončeno',
      viewReceipt: 'Zobrazit účtenku',
      loginRequired: 'Pro zobrazení historie se přihlaste.',
      login: 'Přihlásit se',
      energy: 'Energie',
      power: 'Výkon',
      cost: 'Náklady',
      date: 'Datum',
      duration: 'Doba',
    },
    receipt: {
      title: 'Účtenka',
      loading: 'Načítání účtenky...',
      error: 'Účtenka nenalezena',
      station: 'Stanice',
      connector: 'Konektor',
      date: 'Datum',
      startTime: 'Začátek',
      endTime: 'Konec',
      duration: 'Doba nabíjení',
      energy: 'Energie',
      avgPrice: 'Průměrná cena',
      subtotalNet: 'Cena bez DPH',
      vat: 'DPH 21 %',
      totalGross: 'Celkem s DPH',
      total: 'Celkem',
      status: 'Stav',
      completed: 'Dokončeno',
      active: 'Aktivní',
      share: 'Sdílet',
      sendEmail: 'Odeslat na email',
      emailSent: 'Email odeslán',
      emailError: 'Chyba při odesílání emailu',
      back: 'Zpět',
      receiptNo: 'Účtenka č.',
    },
    station: {
      loading: 'Načítání stanice...',
      error: 'Stanice nenalezena',
      back: 'Zpět',
      online: 'Online',
      offline: 'Offline',
      connectors: 'Konektory',
      startCharging: 'Spustit nabíjení',
      stopCharging: 'Zastavit nabíjení',
      navigate: 'Navigovat',
      favorite: 'Oblíbená',
      loginRequired: 'Pro nabíjení se přihlaste',
      login: 'Přihlásit se',
      starting: 'Spouštím...',
      stopping: 'Zastavuji...',
      activeSession: 'Aktivní nabíjení',
      energy: 'Energie',
      duration: 'Doba',
      cost: 'Náklady',
      power: 'Výkon',
      soc: 'Stav baterie',
      stats: 'Statistiky',
      totalSessions: 'Celkem nabíjení',
      totalEnergy: 'Celkem energie',
      confirmStop: 'Opravdu chcete zastavit nabíjení?',
      yes: 'Ano',
      no: 'Ne',
      errorStarting: 'Chyba při spouštění nabíjení',
      errorStopping: 'Chyba při zastavování nabíjení',
      insufficientCredit: 'Nedostatečný kredit (min. 10 CZK)',
      stationOffline: 'Stanice je offline',
      currentPrices: 'Aktuální ceny',
      acPrice: 'AC nabíjení',
      dcPrice: 'DC nabíjení',
      fixedPrice: 'Pevná cena',
      spotPrice: 'Spotová cena',
      perKwh: 'CZK/kWh',
      timeSlot: 'Časový slot',
      statusAvailable: 'Dostupný',
      statusCharging: 'Nabíjí',
      statusPreparing: 'Připravuje se',
      statusFaulted: 'Porucha',
      statusUnavailable: 'Nedostupný',
      statusSuspendedEV: 'Pozastaveno (EV)',
      statusSuspendedEVSE: 'Pozastaveno',
      reserve: 'Rezervovat',
      reserveConfirm: 'Rezervovat konektor na 30 minut?',
      reserveDeposit: 'Záloha',
      reserveSuccess: 'Rezervace vytvořena',
      reserveError: 'Chyba při rezervaci',
      reserving: 'Rezervuji...',
      newVehicleDetected: 'U této stanice bylo rozpoznáno nové vozidlo. Přidejte ho do AutoCharge — příště se nabíjení spustí automaticky po připojení kabelu.',
      autoChargeAdded: 'Vozidlo přidáno do AutoCharge. Příště se nabíjení spustí automaticky.',
    },
    common: {
      loading: 'Načítání...',
      error: 'Chyba',
      retry: 'Zkusit znovu',
      cancel: 'Zrušit',
      save: 'Uložit',
      close: 'Zavřít',
      back: 'Zpět',
      next: 'Další',
      done: 'Hotovo',
      search: 'Hledat',
      noResults: 'Žádné výsledky',
      km: 'km',
      min: 'min',
      hour: 'hod',
      kw: 'kW',
      kwh: 'kWh',
    },
    notifications: {
      lowPriceTitle: 'Nízká cena elektřiny!',
      highPriceTitle: 'Vysoká cena elektřiny!',
      currentPrice: 'Aktuální cena',
      below: 'pod',
      above: 'nad',
      idealChargingTime: 'Ideální čas na nabíjení!',
      considerDelaying: 'Zvažte odložení nabíjení.',
      testTitle: 'ZAspot Test',
      testBody: 'Push notifikace fungují správně! Budete informováni o nízkých cenách elektřiny.',
      reservationSoonTitle: 'Rezervace začíná brzy',
      reservationStartsIn: 'Vaše rezervace na {station} začíná za {minutes} minut.',
      chargingStartedTitle: 'Nabíjení zahájeno',
      chargingStartedAt: 'Nabíjení na {station} bylo úspěšně zahájeno.',
      chargingCompleteTitle: 'Nabíjení dokončeno',
    },
    achievements: {
      title: 'Úspěchy',
      earnedCount: 'Získané úspěchy',
      earned: 'Získané',
      inProgress: 'V průběhu',
    },
    community: {
      title: 'Komunitní energetika',
      members: 'členů',
      myShare: 'Můj podíl',
      consumed: 'Spotřebováno',
      saved: 'Ušetřeno',
      thisMonth: 'Tento měsíc',
      billing: 'Vyúčtování',
      noBilling: 'Zatím žádné vyúčtování',
      infoText: 'Komunitní energetika umožňuje sdílet vyrobenou energii mezi členy komunity a šetřit za elektřinu.',
      availableCommunities: 'Dostupné komunity',
      noCommunities: 'Žádné aktivní komunity',
      howItWorks: 'Jak to funguje: Výrobci (např. s fotovoltaikou) sdílejí přebytky energie se spotřebiteli v komunitě přes distribuční síť (EDC). Spotřebitelé platí za sdílenou energii méně než u dodavatele, výrobci dostanou za přebytky více než při prodeji do sítě. ZAspot se stará o registraci u EDC, měření a měsíční vyúčtování.',
      interestedCta: 'Mám zájem o komunitní energetiku',
      interestedSubject: 'Zájem o komunitní energetiku',
      loginTitle: 'Přihlášení',
      loginMessage: 'Pro vstup do komunity se nejprve přihlaste.',
      applySentTitle: 'Žádost odeslána',
      applySentMessage: 'Po schválení uvidíte své statistiky zde.',
      applyError: 'Žádost se nepodařilo odeslat',
      roleQuestion: 'Jste výrobce energie, nebo spotřebitel?',
      producer: 'Výrobna',
      consumer: 'Spotřeba',
    },
    priceAlerts: {
      title: 'Cenové alerty',
      newAlert: 'Nový alert',
      spotPriceLabel: 'Spot cena (Kč/kWh)',
      whenBelow: 'Když pod',
      whenAbove: 'Když nad',
      createAlert: 'Vytvořit alert',
      invalidValue: 'Neplatná hodnota',
      deleteTitle: 'Smazat alert?',
      delete: 'Smazat',
      whenPriceBelow: 'Když cena pod',
      whenPriceAbove: 'Když cena nad',
      via: 'via',
      noAlerts: 'Žádné aktivní alerty',
    },
    rfidTags: {
      title: 'RFID karty',
      addTag: 'Přidat RFID tag',
      uidPlaceholder: 'UID karty (např. ABCD1234)',
      descPlaceholder: 'Popis (volitelné)',
      add: 'Přidat',
      addError: 'Tag se nepodařilo přidat',
      deleteTitle: 'Smazat RFID tag?',
      delete: 'Smazat',
      noTags: 'Žádné RFID karty',
    },
    topUpScreen: {
      title: 'Dobít kredit',
      minAmount: 'Minimální částka',
      maxAmount: 'Maximální částka',
      startFailed: 'Platbu se nepodařilo zahájit',
      pendingPayment: 'Předchozí platba se ještě zpracovává. Počkejte prosím, nebo ji zrušte.',
      tryAgain: 'Zkuste to prosím znovu.',
      notAuthenticated: 'Nejste přihlášeni. Přihlaste se prosím znovu.',
      paidTitle: 'Dobito ✓',
      paidWithSavedCard: '{amount} Kč bylo zaplaceno uloženou kartou a připsáno na účet.',
      error: 'Chyba',
      transferFailed: 'Nepodařilo se vygenerovat platbu.',
      cancelTitle: 'Zrušit platbu?',
      cancelMessage: 'Tímto smažete čekající žádost o převod. Tuto akci nelze vrátit zpět.',
      back: 'Zpět',
      cancel: 'Zrušit',
      cancelFailed: 'Zrušení selhalo.',
    },
    about: {
      legal: 'Právní informace',
      terms: 'Obchodní podmínky',
      privacy: 'Ochrana osobních údajů',
      website: 'Webové stránky',
    },
    walletHistory: {
      title: 'Historie peněženky',
      empty: 'Zatím žádné pohyby',
      emptyHint: 'Dobití kreditu a platby za nabíjení se zobrazí zde.',
      loginRequired: 'Pro zobrazení historie se přihlaste',
      typeTopup: 'Dobití kreditu',
      typeCharge: 'Nabíjení',
      typeRefund: 'Vrácení peněz',
      typeAdjustment: 'Úprava zůstatku',
      typeCommunity: 'Komunitní kredit',
      typeBankTransfer: 'Bankovní převod',
    },
    company: {
      name: 'sdil s.r.o.',
      phone: '+420 770 103 103',
      email: 'sdil@sdil.cz',
      website: 'www.zaspot.cz',
    },
  },

  en: {
    tabs: {
      home: 'Home',
      map: 'Map',
      spotPrices: 'Prices',
      route: 'Route',
      profile: 'Profile',
    },
    home: {
      welcome: 'Welcome to',
      currentPrice: 'Current Price',
      priceNow: 'Price Now',
      perKwh: 'CZK/kWh',
      nearbyStations: 'Nearby Stations',
      viewAll: 'View All',
      quickActions: 'Quick Actions',
      findStation: 'Find Station',
      planRoute: 'Plan Route',
      myReservations: 'My Reservations',
      spotPrices: 'Spot Prices',
    },
    map: {
      title: 'Charging Map',
      searchPlaceholder: 'Search station...',
      filters: 'Filters',
      allStations: 'All Stations',
      available: 'Available',
      dcOnly: 'DC Only',
      acOnly: 'AC Only',
      minPower: 'Min. Power',
      stationDetails: 'Station Details',
      connectors: 'Connectors',
      power: 'Power',
      price: 'Price',
      status: 'Status',
      available_status: 'Available',
      occupied: 'Occupied',
      offline: 'Offline',
      navigate: 'Navigate',
      reserve: 'Reserve',
      distance: 'Distance',
      favoritesOnly: 'Favorites only',
      freeParking: 'Free parking',
      connectorType: 'Connector type',
      resetFilters: 'Reset filters',
      allTypes: 'All',
      onlyZaspot: 'ZAspot only',
    },
    spotPrices: {
      title: 'Electricity Spot Prices',
      subtitle: 'Current market prices',
      today: 'Today',
      week: 'Week',
      month: 'Month',
      average: 'Average',
      current: 'Current',
      lowest: 'Lowest',
      highest: 'Highest',
      bestTime: 'Best Time to Charge',
      priceAlert: 'Price Alert',
      setAlert: 'Set Alert',
      currency: 'CZK',
      perMwh: 'CZK/MWh',
      perKwh: 'CZK/kWh',
      lastUpdated: 'Last Updated',
      trend: 'Trend',
      rising: 'Rising',
      falling: 'Falling',
      stable: 'Stable',
      hourlyPrices: 'Hourly prices',
      chargeNow: 'Charge now!',
      waitForBetter: 'Wait for a better price',
      savingPotential: 'Saving potential',
    },
    route: {
      title: 'Plan Route',
      subtitle: 'Find optimal route with charging stations',
      from: 'From',
      to: 'To',
      currentLocation: 'Current Location',
      calculateRoute: 'Calculate Route',
      distance: 'Distance',
      duration: 'Duration',
      estimatedCost: 'Estimated Cost',
      chargingStops: 'Charging Stops',
      addStop: 'Add Stop',
      noStationsFound: 'No stations on route',
      calculating: 'Calculating...',
      batteryLevel: 'Battery Level',
      vehicleRange: 'Vehicle Range',
      noVehicleHint: 'Select a vehicle in your profile for more accurate calculations',
      activeVehicle: 'Active Vehicle',
      myLocation: 'My Location',
      locationDenied: 'Location access was denied',
      locationFailed: 'Failed to get location',
      invalidAddresses: 'Enter valid start and destination addresses',
      planningFailed: 'Failed to plan route',
      tapToChange: 'Tap to change values',
      driving: 'Driving',
      chargingTime: 'Charging',
      noChargingNeeded: 'No charging needed!',
      sufficientBattery: 'Current battery is sufficient to reach the destination.',
      fromStart: 'from start',
      estimatedPrice: 'Estimated price',
      emptyStateTitle: 'Plan your trip',
      emptyStateDesc: 'Enter your start and destination, and we\'ll find optimal charging stops from the ZAspot network',
      routeIncomplete: 'Warning: parts of this route have no charging stations in our network. The plan may be incomplete — check coverage near your destination.',
      stationsAlongRoute: 'Stations along the route',
    },
    profile: {
      title: 'Profile',
      settings: 'Settings',
      language: 'Language',
      theme: 'Theme',
      notifications: 'Notifications',
      priceAlerts: 'Price Alerts',
      reservations: 'My Reservations',
      vehicleProfile: 'Vehicle Profile',
      saveToAccount: 'Save to Account',
      synced: 'Synced',
      localOnly: 'Local Only',
      customVehicle: 'Custom Vehicle',
      customVehicleHint: 'Enter your own name, battery and consumption',
      batteryKwh: 'Battery capacity (kWh)',
      avgConsumption: 'Average consumption (kWh/100 km)',
      batteryCapacity: 'Battery Capacity',
      maxChargingPower: 'Max Charging Power',
      history: 'Charging History',
      about: 'About App',
      help: 'Help',
      deleteAccount: 'Delete account',
      deleteAccountTitle: 'Delete account',
      deleteAccountIntro: 'Deleting your account is permanent and cannot be undone. What happens:',
      deleteAccountBullets: ['Personal data (name, email, phone) will be anonymized', 'Any remaining credit will be forfeited', 'Saved payment cards and vehicles will be removed', 'Charging history is retained anonymously for accounting purposes (legal requirement)'],
      deleteAccountConfirmLabel: 'Type your email to confirm',
      deleteAccountButton: 'Permanently delete account',
      deleteAccountConfirmTitle: 'Really delete account?',
      deleteAccountConfirmMessage: 'This action is irreversible. Your account and any remaining credit will be permanently removed.',
      deleteAccountEmailMismatch: 'The email entered does not match your account.',
      deleteAccountActiveSession: 'The account cannot be deleted during an active charging session. Stop charging first.',
      deleteAccountError: 'Deletion failed. Please try again.',
      deleteAccountDone: 'Your account has been deleted.',
      contact: 'Contact',
      version: 'Version',
      logout: 'Log Out',
      darkMode: 'Dark Mode',
      lightMode: 'Light Mode',
      systemDefault: 'System Default',
      // Login card
      signIn: 'Sign in',
      signInSubtitle: 'For charging and payments',
      // Credit
      credit: 'Credit',
      topUp: 'Top Up',
      // Notifications
      notificationsOn: 'On',
      notificationsOff: 'Off',
      enableNotifications: 'Enable notifications',
      notifyBelow: 'Notify below',
      notifyAbove: 'Notify above',
      sendTestNotification: 'Send test notification',
      // Vehicle section
      vehicleSectionTitle: 'ELECTRIC VEHICLE',
      myVehicle: 'My Vehicle',
      selectVehicle: 'Select vehicle',
      battery: 'Battery',
      range: 'Range',
      maxCharging: 'Max charging',
      // AutoCharge
      autoChargeVehicleCount: 'vehicles',
      newVehicle: 'New vehicle',
      addVehicle: 'Add',
      vehicleNamePlaceholder: 'Vehicle name (e.g. My Enyaq)',
      autoChargeEmpty: 'Plug your EV into our station - it will be auto-detected.',
      enterMacManually: 'Enter MAC address manually',
      vehicleName: 'Vehicle name',
      macHintTesla: 'Tesla: Controls → Software → Additional Vehicle Info',
      macHintVw: 'VW ID: Infotainment → Settings → About the vehicle',
      // RFID
      rfidCards: 'RFID Cards',
      addRfidCard: 'Add RFID card',
      rfidCardNumber: 'RFID card number',
      cardName: 'Card name',
      // Delete vehicle
      removeVehicle: 'Remove Vehicle',
      removeVehicleConfirm: 'Do you want to remove this vehicle?',
      yes: 'Yes',
      no: 'No',
      // Section headers & menu labels
      walletSection: 'Wallet & Payments',
      discoverSection: 'Discover',
      achievements: 'Achievements',
      topUpCredit: 'Top up credit',
      myCards: 'My cards',
      shop: 'Shop',
      communityEnergy: 'Community Energy',
      eRoaming: 'eRoaming (Hubject)',
      currency: 'Currency',
      mapDefault: 'Map: default view',
      mapDefaultAll: 'All stations',
      mapDefaultZaspot: 'ZAspot only',
      mapRemember: 'Remember map choice',
      // Custom vehicle placeholders & validation
      maxPowerPlaceholder: 'Max. charging power kW (e.g. 150)',
      macPlaceholder: 'MAC (e.g. 98:ED:5C:89:BE:0E)',
      enterVehicleName: 'Enter a vehicle name',
      enterBatteryCapacity: 'Enter battery capacity in kWh',
      enterAvgConsumption: 'Enter average consumption in kWh/100 km',
    },
    reservations: {
      title: 'Reservations',
      upcoming: 'Upcoming',
      past: 'Past',
      noReservations: 'No reservations',
      createNew: 'Create New',
      cancel: 'Cancel',
      confirm: 'Confirm',
      selectDate: 'Select Date',
      selectTime: 'Select Time',
      duration: 'Duration',
      totalCost: 'Total Cost',
      status: 'Status',
      pending: 'Pending',
      confirmed: 'Confirmed',
      cancelled: 'Cancelled',
      completed: 'Completed',
      cancelConfirm: 'Do you want to cancel this reservation?',
      loginRequired: 'Sign in to see your reservations.',
      signIn: 'Sign In',
      deposit: 'Deposit',
    },
    history: {
      title: 'Charging History',
      noHistory: 'No charging yet',
      noHistoryDesc: 'Your history will appear here after your first charge.',
      active: 'Active',
      completed: 'Completed',
      viewReceipt: 'View receipt',
      loginRequired: 'Sign in to see your history.',
      login: 'Sign In',
      energy: 'Energy',
      power: 'Power',
      cost: 'Cost',
      date: 'Date',
      duration: 'Duration',
    },
    receipt: {
      title: 'Receipt',
      loading: 'Loading receipt...',
      error: 'Receipt not found',
      station: 'Station',
      connector: 'Connector',
      date: 'Date',
      startTime: 'Start',
      endTime: 'End',
      duration: 'Charging duration',
      energy: 'Energy',
      avgPrice: 'Average price',
      subtotalNet: 'Price excl. VAT',
      vat: 'VAT 21%',
      totalGross: 'Total incl. VAT',
      total: 'Total',
      status: 'Status',
      completed: 'Completed',
      active: 'Active',
      share: 'Share',
      sendEmail: 'Send to email',
      emailSent: 'Email sent',
      emailError: 'Error sending email',
      back: 'Back',
      receiptNo: 'Receipt #',
    },
    station: {
      loading: 'Loading station...',
      error: 'Station not found',
      back: 'Back',
      online: 'Online',
      offline: 'Offline',
      connectors: 'Connectors',
      startCharging: 'Start Charging',
      stopCharging: 'Stop Charging',
      navigate: 'Navigate',
      favorite: 'Favorite',
      loginRequired: 'Sign in to start charging',
      login: 'Sign In',
      starting: 'Starting...',
      stopping: 'Stopping...',
      activeSession: 'Active Charging',
      energy: 'Energy',
      duration: 'Duration',
      cost: 'Cost',
      power: 'Power',
      soc: 'Battery',
      stats: 'Statistics',
      totalSessions: 'Total sessions',
      totalEnergy: 'Total energy',
      confirmStop: 'Do you want to stop charging?',
      yes: 'Yes',
      no: 'No',
      errorStarting: 'Error starting charging',
      errorStopping: 'Error stopping charging',
      insufficientCredit: 'Insufficient credit (min. 10 CZK)',
      stationOffline: 'Station is offline',
      currentPrices: 'Current Prices',
      acPrice: 'AC Charging',
      dcPrice: 'DC Charging',
      fixedPrice: 'Fixed Price',
      spotPrice: 'Spot Price',
      perKwh: 'CZK/kWh',
      timeSlot: 'Time slot',
      statusAvailable: 'Available',
      statusCharging: 'Charging',
      statusPreparing: 'Preparing',
      statusFaulted: 'Faulted',
      statusUnavailable: 'Unavailable',
      statusSuspendedEV: 'Suspended (EV)',
      statusSuspendedEVSE: 'Suspended',
      reserve: 'Reserve',
      reserveConfirm: 'Reserve connector for 30 minutes?',
      reserveDeposit: 'Deposit',
      reserveSuccess: 'Reservation created',
      reserveError: 'Reservation error',
      reserving: 'Reserving...',
      newVehicleDetected: 'A new vehicle was detected at this station. Add it to AutoCharge — next time charging starts automatically when you plug in.',
      autoChargeAdded: 'Vehicle added to AutoCharge. Charging will start automatically next time.',
    },
    common: {
      loading: 'Loading...',
      error: 'Error',
      retry: 'Retry',
      cancel: 'Cancel',
      save: 'Save',
      close: 'Close',
      back: 'Back',
      next: 'Next',
      done: 'Done',
      search: 'Search',
      noResults: 'No results',
      km: 'km',
      min: 'min',
      hour: 'hr',
      kw: 'kW',
      kwh: 'kWh',
    },
    notifications: {
      lowPriceTitle: 'Low electricity price!',
      highPriceTitle: 'High electricity price!',
      currentPrice: 'Current price',
      below: 'below',
      above: 'above',
      idealChargingTime: 'Ideal time to charge!',
      considerDelaying: 'Consider delaying charging.',
      testTitle: 'ZAspot Test',
      testBody: 'Push notifications are working! You\'ll be informed about low electricity prices.',
      reservationSoonTitle: 'Reservation starting soon',
      reservationStartsIn: 'Your reservation at {station} starts in {minutes} minutes.',
      chargingStartedTitle: 'Charging started',
      chargingStartedAt: 'Charging at {station} has been started successfully.',
      chargingCompleteTitle: 'Charging complete',
    },
    achievements: {
      title: 'Achievements',
      earnedCount: 'Achievements earned',
      earned: 'Earned',
      inProgress: 'In progress',
    },
    community: {
      title: 'Community Energy',
      members: 'members',
      myShare: 'My share',
      consumed: 'Consumed',
      saved: 'Saved',
      thisMonth: 'This month',
      billing: 'Billing',
      noBilling: 'No billing yet',
      infoText: 'Community energy lets you share generated electricity between members and save on your bills.',
      availableCommunities: 'Available communities',
      noCommunities: 'No active communities',
      howItWorks: 'How it works: producers (e.g. with solar PV) share surplus energy with consumers in the community via the grid (EDC). Consumers pay less than at their supplier, producers earn more than by selling to the grid. ZAspot handles EDC registration, metering and monthly billing.',
      interestedCta: 'I am interested in community energy',
      interestedSubject: 'Interest in community energy',
      loginTitle: 'Sign in',
      loginMessage: 'Please sign in first to join a community.',
      applySentTitle: 'Application sent',
      applySentMessage: 'Once approved, you\'ll see your stats here.',
      applyError: 'Could not send the application',
      roleQuestion: 'Are you an energy producer or a consumer?',
      producer: 'Producer',
      consumer: 'Consumer',
    },
    priceAlerts: {
      title: 'Price Alerts',
      newAlert: 'New alert',
      spotPriceLabel: 'Spot price (CZK/kWh)',
      whenBelow: 'When below',
      whenAbove: 'When above',
      createAlert: 'Create alert',
      invalidValue: 'Invalid value',
      deleteTitle: 'Delete alert?',
      delete: 'Delete',
      whenPriceBelow: 'When price below',
      whenPriceAbove: 'When price above',
      via: 'via',
      noAlerts: 'No active alerts',
    },
    rfidTags: {
      title: 'RFID Cards',
      addTag: 'Add RFID tag',
      uidPlaceholder: 'Card UID (e.g. ABCD1234)',
      descPlaceholder: 'Description (optional)',
      add: 'Add',
      addError: 'Could not add the tag',
      deleteTitle: 'Delete RFID tag?',
      delete: 'Delete',
      noTags: 'No RFID cards',
    },
    topUpScreen: {
      title: 'Top up credit',
      minAmount: 'Minimum amount',
      maxAmount: 'Maximum amount',
      startFailed: 'Payment could not be started',
      pendingPayment: 'A previous payment is still being processed. Please wait or cancel it.',
      tryAgain: 'Please try again.',
      notAuthenticated: 'You are not signed in. Please sign in again.',
      paidTitle: 'Topped up ✓',
      paidWithSavedCard: '{amount} CZK was paid with your saved card and credited to your account.',
      error: 'Error',
      transferFailed: 'Could not generate the payment.',
      cancelTitle: 'Cancel payment?',
      cancelMessage: 'This removes the pending transfer request. This cannot be undone.',
      back: 'Back',
      cancel: 'Cancel',
      cancelFailed: 'Cancellation failed.',
    },
    about: {
      legal: 'Legal information',
      terms: 'Terms & conditions',
      privacy: 'Privacy policy',
      website: 'Website',
    },
    walletHistory: {
      title: 'Wallet History',
      empty: 'No transactions yet',
      emptyHint: 'Top-ups and charging payments will appear here.',
      loginRequired: 'Sign in to view your history',
      typeTopup: 'Top-up',
      typeCharge: 'Charging',
      typeRefund: 'Refund',
      typeAdjustment: 'Balance adjustment',
      typeCommunity: 'Community credit',
      typeBankTransfer: 'Bank transfer',
    },
    company: {
      name: 'sdil s.r.o.',
      phone: '+420 770 103 103',
      email: 'sdil@sdil.cz',
      website: 'www.zaspot.cz',
    },
  },

  de: {
    tabs: {
      home: 'Start',
      map: 'Karte',
      spotPrices: 'Preise',
      route: 'Route',
      profile: 'Profil',
    },
    home: {
      welcome: 'Willkommen bei',
      currentPrice: 'Aktueller Preis',
      priceNow: 'Preis jetzt',
      perKwh: 'CZK/kWh',
      nearbyStations: 'Stationen in der Nähe',
      viewAll: 'Alle anzeigen',
      quickActions: 'Schnellaktionen',
      findStation: 'Station finden',
      planRoute: 'Route planen',
      myReservations: 'Meine Reservierungen',
      spotPrices: 'Spotpreise',
    },
    map: {
      title: 'Ladekarte',
      searchPlaceholder: 'Station suchen...',
      filters: 'Filter',
      allStations: 'Alle Stationen',
      available: 'Verfügbar',
      dcOnly: 'Nur DC',
      acOnly: 'Nur AC',
      minPower: 'Min. Leistung',
      stationDetails: 'Stationsdetails',
      connectors: 'Anschlüsse',
      power: 'Leistung',
      price: 'Preis',
      status: 'Status',
      available_status: 'Verfügbar',
      occupied: 'Belegt',
      offline: 'Offline',
      navigate: 'Navigieren',
      reserve: 'Reservieren',
      distance: 'Entfernung',
      favoritesOnly: 'Nur Favoriten',
      freeParking: 'Kostenloses Parken',
      connectorType: 'Anschlusstyp',
      resetFilters: 'Filter zurücksetzen',
      allTypes: 'Alle',
      onlyZaspot: 'Nur ZAspot',
    },
    spotPrices: {
      title: 'Stromspotpreise',
      subtitle: 'Aktuelle Marktpreise',
      today: 'Heute',
      week: 'Woche',
      month: 'Monat',
      average: 'Durchschnitt',
      current: 'Aktuell',
      lowest: 'Niedrigster',
      highest: 'Höchster',
      bestTime: 'Beste Ladezeit',
      priceAlert: 'Preisalarm',
      setAlert: 'Alarm setzen',
      currency: 'CZK',
      perMwh: 'CZK/MWh',
      perKwh: 'CZK/kWh',
      lastUpdated: 'Letzte Aktualisierung',
      trend: 'Trend',
      rising: 'Steigend',
      falling: 'Fallend',
      stable: 'Stabil',
      hourlyPrices: 'Stündliche Preise',
      chargeNow: 'Jetzt laden!',
      waitForBetter: 'Auf besseren Preis warten',
      savingPotential: 'Sparpotenzial',
    },
    route: {
      title: 'Route planen',
      subtitle: 'Optimale Route mit Ladestationen finden',
      from: 'Von',
      to: 'Nach',
      currentLocation: 'Aktueller Standort',
      calculateRoute: 'Route berechnen',
      distance: 'Entfernung',
      duration: 'Fahrzeit',
      estimatedCost: 'Geschätzte Kosten',
      chargingStops: 'Ladestopps',
      addStop: 'Stopp hinzufügen',
      noStationsFound: 'Keine Stationen auf der Route',
      calculating: 'Berechne...',
      batteryLevel: 'Akkustand',
      vehicleRange: 'Reichweite',
      noVehicleHint: 'Wählen Sie ein Fahrzeug im Profil für genauere Berechnungen',
      activeVehicle: 'Aktives Fahrzeug',
      myLocation: 'Mein Standort',
      locationDenied: 'Standortzugriff wurde verweigert',
      locationFailed: 'Standort konnte nicht ermittelt werden',
      invalidAddresses: 'Geben Sie gültige Start- und Zieladressen ein',
      planningFailed: 'Route konnte nicht geplant werden',
      tapToChange: 'Tippen zum Ändern',
      driving: 'Fahrt',
      chargingTime: 'Laden',
      noChargingNeeded: 'Kein Laden nötig!',
      sufficientBattery: 'Die aktuelle Batterie reicht für das Ziel.',
      fromStart: 'vom Start',
      estimatedPrice: 'Geschätzte Kosten',
      emptyStateTitle: 'Planen Sie Ihre Reise',
      emptyStateDesc: 'Geben Sie Start und Ziel ein, und wir finden optimale Ladestopps im ZAspot-Netzwerk',
      routeIncomplete: 'Achtung: Auf Teilen der Route gibt es keine Ladestationen in unserem Netz. Der Plan kann unvollständig sein — Abdeckung am Ziel prüfen.',
      stationsAlongRoute: 'Stationen entlang der Route',
    },
    profile: {
      title: 'Profil',
      settings: 'Einstellungen',
      language: 'Sprache',
      theme: 'Design',
      notifications: 'Benachrichtigungen',
      priceAlerts: 'Preisalarme',
      reservations: 'Meine Reservierungen',
      vehicleProfile: 'Fahrzeugprofil',
      saveToAccount: 'Im Konto speichern',
      synced: 'Synchronisiert',
      localOnly: 'Nur lokal',
      customVehicle: 'Eigenes Fahrzeug',
      customVehicleHint: 'Eigenen Namen, Batterie und Verbrauch eingeben',
      batteryKwh: 'Batteriekapazität (kWh)',
      avgConsumption: 'Durchschnittsverbrauch (kWh/100 km)',
      batteryCapacity: 'Batteriekapazität',
      maxChargingPower: 'Max. Ladeleistung',
      history: 'Ladehistorie',
      about: 'Über die App',
      help: 'Hilfe',
      deleteAccount: 'Konto löschen',
      deleteAccountTitle: 'Konto löschen',
      deleteAccountIntro: 'Das Löschen des Kontos ist endgültig und kann nicht rückgängig gemacht werden. Das passiert:',
      deleteAccountBullets: ['Persönliche Daten (Name, E-Mail, Telefon) werden anonymisiert', 'Verbleibendes Guthaben verfällt ersatzlos', 'Gespeicherte Zahlungskarten und Fahrzeuge werden entfernt', 'Der Ladeverlauf bleibt anonymisiert für Buchhaltungszwecke erhalten (gesetzliche Pflicht)'],
      deleteAccountConfirmLabel: 'Zur Bestätigung E-Mail eingeben',
      deleteAccountButton: 'Konto endgültig löschen',
      deleteAccountConfirmTitle: 'Konto wirklich löschen?',
      deleteAccountConfirmMessage: 'Diese Aktion ist unwiderruflich. Ihr Konto und verbleibendes Guthaben werden dauerhaft entfernt.',
      deleteAccountEmailMismatch: 'Die eingegebene E-Mail stimmt nicht mit Ihrem Konto überein.',
      deleteAccountActiveSession: 'Während eines aktiven Ladevorgangs kann das Konto nicht gelöscht werden. Beenden Sie zuerst das Laden.',
      deleteAccountError: 'Löschen fehlgeschlagen. Bitte erneut versuchen.',
      deleteAccountDone: 'Ihr Konto wurde gelöscht.',
      contact: 'Kontakt',
      version: 'Version',
      logout: 'Abmelden',
      darkMode: 'Dunkler Modus',
      lightMode: 'Heller Modus',
      systemDefault: 'Systemstandard',
      // Login card
      signIn: 'Melden Sie sich an',
      signInSubtitle: 'Zum Laden und Bezahlen',
      // Credit
      credit: 'Guthaben',
      topUp: 'Aufladen',
      // Notifications
      notificationsOn: 'Ein',
      notificationsOff: 'Aus',
      enableNotifications: 'Benachrichtigungen aktivieren',
      notifyBelow: 'Benachrichtigen unter',
      notifyAbove: 'Benachrichtigen über',
      sendTestNotification: 'Testbenachrichtigung senden',
      // Vehicle section
      vehicleSectionTitle: 'ELEKTROFAHRZEUG',
      myVehicle: 'Mein Fahrzeug',
      selectVehicle: 'Fahrzeug wählen',
      battery: 'Batterie',
      range: 'Reichweite',
      maxCharging: 'Max Laden',
      // AutoCharge
      autoChargeVehicleCount: 'Fahrzeuge',
      newVehicle: 'Neues Fahrzeug',
      addVehicle: 'Hinzufügen',
      vehicleNamePlaceholder: 'Fahrzeugname (z.B. Mein Enyaq)',
      autoChargeEmpty: 'Schließen Sie Ihr EV an unsere Station an - es wird automatisch erkannt.',
      enterMacManually: 'MAC-Adresse manuell eingeben',
      vehicleName: 'Fahrzeugname',
      macHintTesla: 'Tesla: Steuerung → Software → Zusätzliche Fahrzeuginfo',
      macHintVw: 'VW ID: Infotainment → Einstellungen → Über das Fahrzeug',
      // RFID
      rfidCards: 'RFID-Karten',
      addRfidCard: 'RFID-Karte hinzufügen',
      rfidCardNumber: 'RFID-Kartennummer',
      cardName: 'Kartenname',
      // Delete vehicle
      removeVehicle: 'Fahrzeug entfernen',
      removeVehicleConfirm: 'Möchten Sie dieses Fahrzeug wirklich entfernen?',
      yes: 'Ja',
      no: 'Nein',
      // Section headers & menu labels
      walletSection: 'Wallet & Zahlungen',
      discoverSection: 'Entdecken',
      achievements: 'Erfolge',
      topUpCredit: 'Guthaben aufladen',
      myCards: 'Meine Karten',
      shop: 'Shop',
      communityEnergy: 'Gemeinschaftsenergie',
      eRoaming: 'eRoaming (Hubject)',
      currency: 'Währung',
      mapDefault: 'Karte: Standardansicht',
      mapDefaultAll: 'Alle Stationen',
      mapDefaultZaspot: 'Nur ZAspot',
      mapRemember: 'Auswahl auf der Karte merken',
      // Custom vehicle placeholders & validation
      maxPowerPlaceholder: 'Max. Ladeleistung kW (z.B. 150)',
      macPlaceholder: 'MAC (z.B. 98:ED:5C:89:BE:0E)',
      enterVehicleName: 'Fahrzeugnamen eingeben',
      enterBatteryCapacity: 'Batteriekapazität in kWh eingeben',
      enterAvgConsumption: 'Durchschnittsverbrauch in kWh/100 km eingeben',
    },
    reservations: {
      title: 'Reservierungen',
      upcoming: 'Kommende',
      past: 'Vergangene',
      noReservations: 'Keine Reservierungen',
      createNew: 'Neu erstellen',
      cancel: 'Stornieren',
      confirm: 'Bestätigen',
      selectDate: 'Datum wählen',
      selectTime: 'Zeit wählen',
      duration: 'Dauer',
      totalCost: 'Gesamtkosten',
      status: 'Status',
      pending: 'Ausstehend',
      confirmed: 'Bestätigt',
      cancelled: 'Storniert',
      completed: 'Abgeschlossen',
      cancelConfirm: 'Möchten Sie diese Reservierung stornieren?',
      loginRequired: 'Melden Sie sich an, um Reservierungen zu sehen.',
      signIn: 'Anmelden',
      deposit: 'Kaution',
    },
    history: {
      title: 'Ladehistorie',
      noHistory: 'Noch keine Ladevorgänge',
      noHistoryDesc: 'Ihre Historie erscheint hier nach dem ersten Laden.',
      active: 'Aktiv',
      completed: 'Abgeschlossen',
      viewReceipt: 'Beleg anzeigen',
      loginRequired: 'Melden Sie sich an, um Ihre Historie zu sehen.',
      login: 'Anmelden',
      energy: 'Energie',
      power: 'Leistung',
      cost: 'Kosten',
      date: 'Datum',
      duration: 'Dauer',
    },
    receipt: {
      title: 'Beleg',
      loading: 'Beleg wird geladen...',
      error: 'Beleg nicht gefunden',
      station: 'Station',
      connector: 'Anschluss',
      date: 'Datum',
      startTime: 'Start',
      endTime: 'Ende',
      duration: 'Ladedauer',
      energy: 'Energie',
      avgPrice: 'Durchschnittspreis',
      subtotalNet: 'Preis ohne MwSt.',
      vat: 'MwSt. 21 %',
      totalGross: 'Gesamt inkl. MwSt.',
      total: 'Gesamt',
      status: 'Status',
      completed: 'Abgeschlossen',
      active: 'Aktiv',
      share: 'Teilen',
      sendEmail: 'Per E-Mail senden',
      emailSent: 'E-Mail gesendet',
      emailError: 'Fehler beim Senden',
      back: 'Zurück',
      receiptNo: 'Beleg Nr.',
    },
    station: {
      loading: 'Station wird geladen...',
      error: 'Station nicht gefunden',
      back: 'Zurück',
      online: 'Online',
      offline: 'Offline',
      connectors: 'Anschlüsse',
      startCharging: 'Laden starten',
      stopCharging: 'Laden stoppen',
      navigate: 'Navigieren',
      favorite: 'Favorit',
      loginRequired: 'Anmelden zum Laden',
      login: 'Anmelden',
      starting: 'Wird gestartet...',
      stopping: 'Wird gestoppt...',
      activeSession: 'Aktives Laden',
      energy: 'Energie',
      duration: 'Dauer',
      cost: 'Kosten',
      power: 'Leistung',
      soc: 'Akkustand',
      stats: 'Statistiken',
      totalSessions: 'Gesamte Ladevorgänge',
      totalEnergy: 'Gesamte Energie',
      confirmStop: 'Möchten Sie das Laden stoppen?',
      yes: 'Ja',
      no: 'Nein',
      errorStarting: 'Fehler beim Starten',
      errorStopping: 'Fehler beim Stoppen',
      insufficientCredit: 'Unzureichendes Guthaben (min. 10 CZK)',
      stationOffline: 'Station ist offline',
      currentPrices: 'Aktuelle Preise',
      acPrice: 'AC-Laden',
      dcPrice: 'DC-Laden',
      fixedPrice: 'Festpreis',
      spotPrice: 'Spotpreis',
      perKwh: 'CZK/kWh',
      timeSlot: 'Zeitfenster',
      statusAvailable: 'Verfügbar',
      statusCharging: 'Lädt',
      statusPreparing: 'Vorbereitung',
      statusFaulted: 'Störung',
      statusUnavailable: 'Nicht verfügbar',
      statusSuspendedEV: 'Pausiert (EV)',
      statusSuspendedEVSE: 'Pausiert',
      reserve: 'Reservieren',
      reserveConfirm: 'Anschluss für 30 Min reservieren?',
      reserveDeposit: 'Kaution',
      reserveSuccess: 'Reservierung erstellt',
      reserveError: 'Reservierungsfehler',
      reserving: 'Reserviere...',
      newVehicleDetected: 'An dieser Station wurde ein neues Fahrzeug erkannt. Zu AutoCharge hinzufügen — beim nächsten Anstecken startet das Laden automatisch.',
      autoChargeAdded: 'Fahrzeug zu AutoCharge hinzugefügt. Das Laden startet beim nächsten Mal automatisch.',
    },
    common: {
      loading: 'Lädt...',
      error: 'Fehler',
      retry: 'Erneut versuchen',
      cancel: 'Abbrechen',
      save: 'Speichern',
      close: 'Schließen',
      back: 'Zurück',
      next: 'Weiter',
      done: 'Fertig',
      search: 'Suchen',
      noResults: 'Keine Ergebnisse',
      km: 'km',
      min: 'Min',
      hour: 'Std',
      kw: 'kW',
      kwh: 'kWh',
    },
    notifications: {
      lowPriceTitle: 'Niedriger Strompreis!',
      highPriceTitle: 'Hoher Strompreis!',
      currentPrice: 'Aktueller Preis',
      below: 'unter',
      above: 'über',
      idealChargingTime: 'Ideale Ladezeit!',
      considerDelaying: 'Erwägen Sie, das Laden zu verschieben.',
      testTitle: 'ZAspot Test',
      testBody: 'Push-Benachrichtigungen funktionieren! Sie werden über niedrige Strompreise informiert.',
      reservationSoonTitle: 'Reservierung beginnt bald',
      reservationStartsIn: 'Ihre Reservierung an {station} beginnt in {minutes} Minuten.',
      chargingStartedTitle: 'Laden gestartet',
      chargingStartedAt: 'Laden an {station} wurde erfolgreich gestartet.',
      chargingCompleteTitle: 'Laden abgeschlossen',
    },
    achievements: {
      title: 'Erfolge',
      earnedCount: 'Errungene Erfolge',
      earned: 'Errungen',
      inProgress: 'In Arbeit',
    },
    community: {
      title: 'Gemeinschaftsenergie',
      members: 'Mitglieder',
      myShare: 'Mein Anteil',
      consumed: 'Verbraucht',
      saved: 'Gespart',
      thisMonth: 'Diesen Monat',
      billing: 'Abrechnung',
      noBilling: 'Noch keine Abrechnung',
      infoText: 'Gemeinschaftsenergie ermöglicht es, erzeugten Strom zwischen Mitgliedern zu teilen und bei der Stromrechnung zu sparen.',
      availableCommunities: 'Verfügbare Gemeinschaften',
      noCommunities: 'Keine aktiven Gemeinschaften',
      howItWorks: 'So funktioniert es: Erzeuger (z. B. mit Photovoltaik) teilen Überschüsse über das Verteilnetz (EDC) mit Verbrauchern der Gemeinschaft. Verbraucher zahlen weniger als beim Versorger, Erzeuger bekommen mehr als bei der Netzeinspeisung. ZAspot übernimmt EDC-Registrierung, Messung und Monatsabrechnung.',
      interestedCta: 'Ich interessiere mich für Energiegemeinschaften',
      interestedSubject: 'Interesse an Energiegemeinschaft',
      loginTitle: 'Anmeldung',
      loginMessage: 'Bitte melden Sie sich zuerst an, um einer Gemeinschaft beizutreten.',
      applySentTitle: 'Antrag gesendet',
      applySentMessage: 'Nach der Freigabe sehen Sie hier Ihre Statistiken.',
      applyError: 'Antrag konnte nicht gesendet werden',
      roleQuestion: 'Sind Sie Energieerzeuger oder Verbraucher?',
      producer: 'Erzeuger',
      consumer: 'Verbrauch',
    },
    priceAlerts: {
      title: 'Preisalarme',
      newAlert: 'Neuer Alarm',
      spotPriceLabel: 'Spotpreis (CZK/kWh)',
      whenBelow: 'Wenn unter',
      whenAbove: 'Wenn über',
      createAlert: 'Alarm erstellen',
      invalidValue: 'Ungültiger Wert',
      deleteTitle: 'Alarm löschen?',
      delete: 'Löschen',
      whenPriceBelow: 'Wenn Preis unter',
      whenPriceAbove: 'Wenn Preis über',
      via: 'via',
      noAlerts: 'Keine aktiven Alarme',
    },
    rfidTags: {
      title: 'RFID-Karten',
      addTag: 'RFID-Tag hinzufügen',
      uidPlaceholder: 'Karten-UID (z.B. ABCD1234)',
      descPlaceholder: 'Beschreibung (optional)',
      add: 'Hinzufügen',
      addError: 'Tag konnte nicht hinzugefügt werden',
      deleteTitle: 'RFID-Tag löschen?',
      delete: 'Löschen',
      noTags: 'Keine RFID-Karten',
    },
    topUpScreen: {
      title: 'Guthaben aufladen',
      minAmount: 'Mindestbetrag',
      maxAmount: 'Höchstbetrag',
      startFailed: 'Zahlung konnte nicht gestartet werden',
      pendingPayment: 'Eine vorherige Zahlung wird noch verarbeitet. Bitte warten oder abbrechen.',
      tryAgain: 'Bitte erneut versuchen.',
      notAuthenticated: 'Sie sind nicht angemeldet. Bitte erneut anmelden.',
      paidTitle: 'Aufgeladen ✓',
      paidWithSavedCard: '{amount} Kč wurden mit der gespeicherten Karte bezahlt und gutgeschrieben.',
      error: 'Fehler',
      transferFailed: 'Zahlung konnte nicht erzeugt werden.',
      cancelTitle: 'Zahlung abbrechen?',
      cancelMessage: 'Die wartende Überweisungsanfrage wird gelöscht. Dies kann nicht rückgängig gemacht werden.',
      back: 'Zurück',
      cancel: 'Abbrechen',
      cancelFailed: 'Abbruch fehlgeschlagen.',
    },
    about: {
      legal: 'Rechtliche Informationen',
      terms: 'AGB (Obchodní podmínky)',
      privacy: 'Datenschutz',
      website: 'Webseite',
    },
    walletHistory: {
      title: 'Wallet-Verlauf',
      empty: 'Noch keine Bewegungen',
      emptyHint: 'Aufladungen und Ladezahlungen erscheinen hier.',
      loginRequired: 'Zum Anzeigen des Verlaufs anmelden',
      typeTopup: 'Aufladung',
      typeCharge: 'Ladevorgang',
      typeRefund: 'Rückerstattung',
      typeAdjustment: 'Saldo-Anpassung',
      typeCommunity: 'Community-Guthaben',
      typeBankTransfer: 'Banküberweisung',
    },
    company: {
      name: 'sdil s.r.o.',
      phone: '+420 770 103 103',
      email: 'sdil@sdil.cz',
      website: 'www.zaspot.cz',
    },
  },

  pl: {
    tabs: {
      home: 'Start',
      map: 'Mapa',
      spotPrices: 'Ceny',
      route: 'Trasa',
      profile: 'Profil',
    },
    home: {
      welcome: 'Witamy w',
      currentPrice: 'Aktualna cena',
      priceNow: 'Cena teraz',
      perKwh: 'CZK/kWh',
      nearbyStations: 'Stacje w pobliżu',
      viewAll: 'Zobacz wszystkie',
      quickActions: 'Szybkie akcje',
      findStation: 'Znajdź stację',
      planRoute: 'Zaplanuj trasę',
      myReservations: 'Moje rezerwacje',
      spotPrices: 'Ceny spot',
    },
    map: {
      title: 'Mapa stacji',
      searchPlaceholder: 'Szukaj stacji...',
      filters: 'Filtry',
      allStations: 'Wszystkie stacje',
      available: 'Dostępne',
      dcOnly: 'Tylko DC',
      acOnly: 'Tylko AC',
      minPower: 'Min. moc',
      stationDetails: 'Szczegóły stacji',
      connectors: 'Złącza',
      power: 'Moc',
      price: 'Cena',
      status: 'Status',
      available_status: 'Dostępna',
      occupied: 'Zajęta',
      offline: 'Offline',
      navigate: 'Nawiguj',
      reserve: 'Zarezerwuj',
      distance: 'Odległość',
      favoritesOnly: 'Tylko ulubione',
      freeParking: 'Darmowy parking',
      connectorType: 'Typ złącza',
      resetFilters: 'Resetuj filtry',
      allTypes: 'Wszystko',
      onlyZaspot: 'Tylko ZAspot',
    },
    spotPrices: {
      title: 'Ceny spot energii',
      subtitle: 'Aktualne ceny rynkowe',
      today: 'Dziś',
      week: 'Tydzień',
      month: 'Miesiąc',
      average: 'Średnia',
      current: 'Aktualna',
      lowest: 'Najniższa',
      highest: 'Najwyższa',
      bestTime: 'Najlepszy czas ładowania',
      priceAlert: 'Alert cenowy',
      setAlert: 'Ustaw alert',
      currency: 'CZK',
      perMwh: 'CZK/MWh',
      perKwh: 'CZK/kWh',
      lastUpdated: 'Ostatnia aktualizacja',
      trend: 'Trend',
      rising: 'Rośnie',
      falling: 'Spada',
      stable: 'Stabilny',
      hourlyPrices: 'Ceny godzinowe',
      chargeNow: 'Ładuj teraz!',
      waitForBetter: 'Poczekaj na lepszą cenę',
      savingPotential: 'Potencjał oszczędności',
    },
    route: {
      title: 'Zaplanuj trasę',
      subtitle: 'Znajdź optymalną trasę ze stacjami ładowania',
      from: 'Z',
      to: 'Do',
      currentLocation: 'Bieżąca lokalizacja',
      calculateRoute: 'Oblicz trasę',
      distance: 'Odległość',
      duration: 'Czas jazdy',
      estimatedCost: 'Szacunkowy koszt',
      chargingStops: 'Przystanki ładowania',
      addStop: 'Dodaj przystanek',
      noStationsFound: 'Brak stacji na trasie',
      calculating: 'Obliczanie...',
      batteryLevel: 'Poziom baterii',
      vehicleRange: 'Zasięg pojazdu',
      noVehicleHint: 'Wybierz pojazd w profilu, aby uzyskać dokładniejsze obliczenia',
      activeVehicle: 'Aktywny pojazd',
      myLocation: 'Moja lokalizacja',
      locationDenied: 'Dostęp do lokalizacji odmówiony',
      locationFailed: 'Nie udało się uzyskać lokalizacji',
      invalidAddresses: 'Wprowadź prawidłowe adresy startowe i docelowe',
      planningFailed: 'Nie udało się zaplanować trasy',
      tapToChange: 'Dotknij, aby zmienić wartości',
      driving: 'Jazda',
      chargingTime: 'Ładowanie',
      noChargingNeeded: 'Ładowanie nie jest potrzebne!',
      sufficientBattery: 'Aktualny poziom baterii wystarczy do celu.',
      fromStart: 'od startu',
      estimatedPrice: 'Szacunkowa cena',
      emptyStateTitle: 'Zaplanuj podróż',
      emptyStateDesc: 'Wprowadź start i cel, a znajdziemy optymalne przystanki ładowania z sieci ZAspot',
      routeIncomplete: 'Uwaga: na części trasy nie ma stacji ładowania w naszej sieci. Plan może być niepełny — sprawdź pokrycie w pobliżu celu.',
      stationsAlongRoute: 'Stacje na trasie',
    },
    profile: {
      title: 'Profil',
      settings: 'Ustawienia',
      language: 'Język',
      theme: 'Motyw',
      notifications: 'Powiadomienia',
      priceAlerts: 'Alerty cenowe',
      reservations: 'Moje rezerwacje',
      vehicleProfile: 'Profil pojazdu',
      saveToAccount: 'Zapisz na koncie',
      synced: 'Zsynchronizowane',
      localOnly: 'Tylko lokalnie',
      customVehicle: 'Własny pojazd',
      customVehicleHint: 'Wpisz własną nazwę, baterię i zużycie',
      batteryKwh: 'Pojemność baterii (kWh)',
      avgConsumption: 'Średnie zużycie (kWh/100 km)',
      batteryCapacity: 'Pojemność baterii',
      maxChargingPower: 'Maks. moc ładowania',
      history: 'Historia ładowania',
      about: 'O aplikacji',
      help: 'Pomoc',
      deleteAccount: 'Usuń konto',
      deleteAccountTitle: 'Usunięcie konta',
      deleteAccountIntro: 'Usunięcie konta jest trwałe i nieodwracalne. Co się stanie:',
      deleteAccountBullets: ['Dane osobowe (imię, e-mail, telefon) zostaną zanonimizowane', 'Pozostały kredyt przepadnie bez zwrotu', 'Zapisane karty płatnicze i pojazdy zostaną usunięte', 'Historia ładowania pozostanie anonimowo do celów księgowych (wymóg prawny)'],
      deleteAccountConfirmLabel: 'Wpisz swój e-mail, aby potwierdzić',
      deleteAccountButton: 'Trwale usuń konto',
      deleteAccountConfirmTitle: 'Na pewno usunąć konto?',
      deleteAccountConfirmMessage: 'Ta operacja jest nieodwracalna. Twoje konto i pozostały kredyt zostaną trwale usunięte.',
      deleteAccountEmailMismatch: 'Podany e-mail nie pasuje do Twojego konta.',
      deleteAccountActiveSession: 'Nie można usunąć konta podczas aktywnego ładowania. Najpierw zakończ ładowanie.',
      deleteAccountError: 'Usunięcie nie powiodło się. Spróbuj ponownie.',
      deleteAccountDone: 'Twoje konto zostało usunięte.',
      contact: 'Kontakt',
      version: 'Wersja',
      logout: 'Wyloguj',
      darkMode: 'Tryb ciemny',
      lightMode: 'Tryb jasny',
      systemDefault: 'Domyślny systemu',
      // Login card
      signIn: 'Zaloguj się',
      signInSubtitle: 'Do ładowania i płatności',
      // Credit
      credit: 'Saldo',
      topUp: 'Doładuj',
      // Notifications
      notificationsOn: 'Włączone',
      notificationsOff: 'Wyłączone',
      enableNotifications: 'Włącz powiadomienia',
      notifyBelow: 'Powiadom poniżej',
      notifyAbove: 'Powiadom powyżej',
      sendTestNotification: 'Wyślij testowe powiadomienie',
      // Vehicle section
      vehicleSectionTitle: 'POJAZD ELEKTRYCZNY',
      myVehicle: 'Mój pojazd',
      selectVehicle: 'Wybierz pojazd',
      battery: 'Bateria',
      range: 'Zasięg',
      maxCharging: 'Maks. ładowanie',
      // AutoCharge
      autoChargeVehicleCount: 'pojazdów',
      newVehicle: 'Nowy pojazd',
      addVehicle: 'Dodaj',
      vehicleNamePlaceholder: 'Nazwa pojazdu (np. Mój Enyaq)',
      autoChargeEmpty: 'Podłącz EV do naszej stacji - pojazd zostanie automatycznie rozpoznany.',
      enterMacManually: 'Wprowadź adres MAC ręcznie',
      vehicleName: 'Nazwa pojazdu',
      macHintTesla: 'Tesla: Sterowanie → Oprogramowanie → Dodatkowe info o pojeździe',
      macHintVw: 'VW ID: Infotainment → Ustawienia → O pojeździe',
      // RFID
      rfidCards: 'Karty RFID',
      addRfidCard: 'Dodaj kartę RFID',
      rfidCardNumber: 'Numer karty RFID',
      cardName: 'Nazwa karty',
      // Delete vehicle
      removeVehicle: 'Usuń pojazd',
      removeVehicleConfirm: 'Czy chcesz usunąć ten pojazd?',
      yes: 'Tak',
      no: 'Nie',
      // Section headers & menu labels
      walletSection: 'Portfel i płatności',
      discoverSection: 'Odkryj',
      achievements: 'Osiągnięcia',
      topUpCredit: 'Doładuj saldo',
      myCards: 'Moje karty',
      shop: 'Sklep',
      communityEnergy: 'Energetyka społeczna',
      eRoaming: 'eRoaming (Hubject)',
      currency: 'Waluta',
      mapDefault: 'Mapa: widok domyślny',
      mapDefaultAll: 'Wszystkie stacje',
      mapDefaultZaspot: 'Tylko ZAspot',
      mapRemember: 'Zapamiętaj wybór na mapie',
      // Custom vehicle placeholders & validation
      maxPowerPlaceholder: 'Maks. moc ładowania kW (np. 150)',
      macPlaceholder: 'MAC (np. 98:ED:5C:89:BE:0E)',
      enterVehicleName: 'Podaj nazwę pojazdu',
      enterBatteryCapacity: 'Podaj pojemność baterii w kWh',
      enterAvgConsumption: 'Podaj średnie zużycie w kWh/100 km',
    },
    reservations: {
      title: 'Rezerwacje',
      upcoming: 'Nadchodzące',
      past: 'Przeszłe',
      noReservations: 'Brak rezerwacji',
      createNew: 'Utwórz nową',
      cancel: 'Anuluj',
      confirm: 'Potwierdź',
      selectDate: 'Wybierz datę',
      selectTime: 'Wybierz czas',
      duration: 'Czas trwania',
      totalCost: 'Całkowity koszt',
      status: 'Status',
      pending: 'Oczekujące',
      confirmed: 'Potwierdzone',
      cancelled: 'Anulowane',
      completed: 'Zakończone',
      cancelConfirm: 'Czy chcesz anulować tę rezerwację?',
      loginRequired: 'Zaloguj się, aby zobaczyć rezerwacje.',
      signIn: 'Zaloguj się',
      deposit: 'Kaucja',
    },
    history: {
      title: 'Historia ładowania',
      noHistory: 'Brak historii ładowania',
      noHistoryDesc: 'Twoja historia pojawi się tutaj po pierwszym ładowaniu.',
      active: 'Aktywne',
      completed: 'Zakończone',
      viewReceipt: 'Zobacz rachunek',
      loginRequired: 'Zaloguj się, aby zobaczyć historię.',
      login: 'Zaloguj się',
      energy: 'Energia',
      power: 'Moc',
      cost: 'Koszt',
      date: 'Data',
      duration: 'Czas',
    },
    receipt: {
      title: 'Rachunek',
      loading: 'Ładowanie rachunku...',
      error: 'Rachunek nie znaleziony',
      station: 'Stacja',
      connector: 'Złącze',
      date: 'Data',
      startTime: 'Początek',
      endTime: 'Koniec',
      duration: 'Czas ładowania',
      energy: 'Energia',
      avgPrice: 'Średnia cena',
      subtotalNet: 'Cena bez VAT',
      vat: 'VAT 21%',
      totalGross: 'Razem z VAT',
      total: 'Łącznie',
      status: 'Status',
      completed: 'Zakończone',
      active: 'Aktywne',
      share: 'Udostępnij',
      sendEmail: 'Wyślij na email',
      emailSent: 'Email wysłany',
      emailError: 'Błąd wysyłania emailu',
      back: 'Wstecz',
      receiptNo: 'Rachunek nr.',
    },
    station: {
      loading: 'Ładowanie stacji...',
      error: 'Stacja nie znaleziona',
      back: 'Wstecz',
      online: 'Online',
      offline: 'Offline',
      connectors: 'Złącza',
      startCharging: 'Rozpocznij ładowanie',
      stopCharging: 'Zatrzymaj ładowanie',
      navigate: 'Nawiguj',
      favorite: 'Ulubiona',
      loginRequired: 'Zaloguj się, aby ładować',
      login: 'Zaloguj się',
      starting: 'Uruchamianie...',
      stopping: 'Zatrzymywanie...',
      activeSession: 'Aktywne ładowanie',
      energy: 'Energia',
      duration: 'Czas',
      cost: 'Koszt',
      power: 'Moc',
      soc: 'Bateria',
      stats: 'Statystyki',
      totalSessions: 'Wszystkie sesje',
      totalEnergy: 'Całkowita energia',
      confirmStop: 'Czy chcesz zatrzymać ładowanie?',
      yes: 'Tak',
      no: 'Nie',
      errorStarting: 'Błąd uruchamiania ładowania',
      errorStopping: 'Błąd zatrzymywania ładowania',
      insufficientCredit: 'Niewystarczające saldo (min. 10 CZK)',
      stationOffline: 'Stacja jest offline',
      currentPrices: 'Aktualne ceny',
      acPrice: 'Ładowanie AC',
      dcPrice: 'Ładowanie DC',
      fixedPrice: 'Cena stała',
      spotPrice: 'Cena spot',
      perKwh: 'CZK/kWh',
      timeSlot: 'Przedział czasu',
      statusAvailable: 'Dostępny',
      statusCharging: 'Ładuje',
      statusPreparing: 'Przygotowanie',
      statusFaulted: 'Awaria',
      statusUnavailable: 'Niedostępny',
      statusSuspendedEV: 'Wstrzymano (EV)',
      statusSuspendedEVSE: 'Wstrzymano',
      reserve: 'Zarezerwuj',
      reserveConfirm: 'Zarezerwować złącze na 30 minut?',
      reserveDeposit: 'Kaucja',
      reserveSuccess: 'Rezerwacja utworzona',
      reserveError: 'Błąd rezerwacji',
      reserving: 'Rezerwuję...',
      newVehicleDetected: 'Na tej stacji wykryto nowy pojazd. Dodaj go do AutoCharge — następnym razem ładowanie rozpocznie się automatycznie po podłączeniu.',
      autoChargeAdded: 'Pojazd dodany do AutoCharge. Następnym razem ładowanie rozpocznie się automatycznie.',
    },
    common: {
      loading: 'Ładowanie...',
      error: 'Błąd',
      retry: 'Spróbuj ponownie',
      cancel: 'Anuluj',
      save: 'Zapisz',
      close: 'Zamknij',
      back: 'Wstecz',
      next: 'Dalej',
      done: 'Gotowe',
      search: 'Szukaj',
      noResults: 'Brak wyników',
      km: 'km',
      min: 'min',
      hour: 'godz',
      kw: 'kW',
      kwh: 'kWh',
    },
    notifications: {
      lowPriceTitle: 'Niska cena energii!',
      highPriceTitle: 'Wysoka cena energii!',
      currentPrice: 'Aktualna cena',
      below: 'poniżej',
      above: 'powyżej',
      idealChargingTime: 'Idealny czas na ładowanie!',
      considerDelaying: 'Rozważ opóźnienie ładowania.',
      testTitle: 'ZAspot Test',
      testBody: 'Powiadomienia push działają! Będziesz informowany o niskich cenach energii.',
      reservationSoonTitle: 'Rezerwacja rozpoczyna się wkrótce',
      reservationStartsIn: 'Twoja rezerwacja na {station} rozpoczyna się za {minutes} minut.',
      chargingStartedTitle: 'Ładowanie rozpoczęte',
      chargingStartedAt: 'Ładowanie na {station} zostało pomyślnie rozpoczęte.',
      chargingCompleteTitle: 'Ładowanie zakończone',
    },
    achievements: {
      title: 'Osiągnięcia',
      earnedCount: 'Zdobyte osiągnięcia',
      earned: 'Zdobyte',
      inProgress: 'W trakcie',
    },
    community: {
      title: 'Energetyka społeczna',
      members: 'członków',
      myShare: 'Mój udział',
      consumed: 'Zużyto',
      saved: 'Zaoszczędzono',
      thisMonth: 'W tym miesiącu',
      billing: 'Rozliczenie',
      noBilling: 'Brak rozliczeń',
      infoText: 'Energetyka społeczna pozwala dzielić się wyprodukowaną energią między członkami społeczności i oszczędzać na rachunkach za prąd.',
      availableCommunities: 'Dostępne społeczności',
      noCommunities: 'Brak aktywnych społeczności',
      howItWorks: 'Jak to działa: producenci (np. z fotowoltaiką) dzielą się nadwyżkami energii z konsumentami w społeczności przez sieć dystrybucyjną (EDC). Konsumenci płacą mniej niż u dostawcy, producenci zarabiają więcej niż przy sprzedaży do sieci. ZAspot zajmuje się rejestracją EDC, pomiarami i miesięcznym rozliczeniem.',
      interestedCta: 'Jestem zainteresowany energetyką społecznościową',
      interestedSubject: 'Zainteresowanie energetyką społecznościową',
      loginTitle: 'Logowanie',
      loginMessage: 'Zaloguj się najpierw, aby dołączyć do społeczności.',
      applySentTitle: 'Wniosek wysłany',
      applySentMessage: 'Po zatwierdzeniu zobaczysz tutaj swoje statystyki.',
      applyError: 'Nie udało się wysłać wniosku',
      roleQuestion: 'Jesteś producentem energii czy konsumentem?',
      producer: 'Producent',
      consumer: 'Zużycie',
    },
    priceAlerts: {
      title: 'Alerty cenowe',
      newAlert: 'Nowy alert',
      spotPriceLabel: 'Cena spot (CZK/kWh)',
      whenBelow: 'Gdy poniżej',
      whenAbove: 'Gdy powyżej',
      createAlert: 'Utwórz alert',
      invalidValue: 'Nieprawidłowa wartość',
      deleteTitle: 'Usunąć alert?',
      delete: 'Usuń',
      whenPriceBelow: 'Gdy cena poniżej',
      whenPriceAbove: 'Gdy cena powyżej',
      via: 'via',
      noAlerts: 'Brak aktywnych alertów',
    },
    rfidTags: {
      title: 'Karty RFID',
      addTag: 'Dodaj tag RFID',
      uidPlaceholder: 'UID karty (np. ABCD1234)',
      descPlaceholder: 'Opis (opcjonalnie)',
      add: 'Dodaj',
      addError: 'Nie udało się dodać tagu',
      deleteTitle: 'Usunąć tag RFID?',
      delete: 'Usuń',
      noTags: 'Brak kart RFID',
    },
    topUpScreen: {
      title: 'Doładuj saldo',
      minAmount: 'Minimalna kwota',
      maxAmount: 'Maksymalna kwota',
      startFailed: 'Nie udało się rozpocząć płatności',
      pendingPayment: 'Poprzednia płatność jest jeszcze przetwarzana. Poczekaj lub ją anuluj.',
      tryAgain: 'Spróbuj ponownie.',
      notAuthenticated: 'Nie jesteś zalogowany. Zaloguj się ponownie.',
      paidTitle: 'Doładowano ✓',
      paidWithSavedCard: '{amount} Kč zapłacono zapisaną kartą i dodano do konta.',
      error: 'Błąd',
      transferFailed: 'Nie udało się wygenerować płatności.',
      cancelTitle: 'Anulować płatność?',
      cancelMessage: 'Spowoduje to usunięcie oczekującego zlecenia przelewu. Nie można tego cofnąć.',
      back: 'Wstecz',
      cancel: 'Anuluj',
      cancelFailed: 'Anulowanie nie powiodło się.',
    },
    about: {
      legal: 'Informacje prawne',
      terms: 'Regulamin',
      privacy: 'Polityka prywatności',
      website: 'Strona internetowa',
    },
    walletHistory: {
      title: 'Historia portfela',
      empty: 'Brak transakcji',
      emptyHint: 'Doładowania i płatności za ładowanie pojawią się tutaj.',
      loginRequired: 'Zaloguj się, aby zobaczyć historię',
      typeTopup: 'Doładowanie',
      typeCharge: 'Ładowanie',
      typeRefund: 'Zwrot',
      typeAdjustment: 'Korekta salda',
      typeCommunity: 'Kredyt społecznościowy',
      typeBankTransfer: 'Przelew bankowy',
    },
    company: {
      name: 'sdil s.r.o.',
      phone: '+420 770 103 103',
      email: 'sdil@sdil.cz',
      website: 'www.zaspot.cz',
    },
  },
  hr: {
    tabs: {
      home: 'Početna',
      map: 'Karta',
      spotPrices: 'Cijene',
      route: 'Ruta',
      profile: 'Profil',
    },
    home: {
      welcome: 'Dobro došli u',
      currentPrice: 'Trenutna cijena',
      priceNow: 'Cijena sada',
      perKwh: 'CZK/kWh',
      nearbyStations: 'Punionice u blizini',
      viewAll: 'Prikaži sve',
      quickActions: 'Brze radnje',
      findStation: 'Pronađi punionicu',
      planRoute: 'Planiraj rutu',
      myReservations: 'Moje rezervacije',
      spotPrices: 'Spot cijene',
    },
    map: {
      title: 'Karta punionica',
      searchPlaceholder: 'Pretraži punionice...',
      filters: 'Filteri',
      allStations: 'Sve punionice',
      available: 'Dostupno',
      dcOnly: 'Samo DC',
      acOnly: 'Samo AC',
      minPower: 'Min. snaga',
      stationDetails: 'Detalji punionice',
      connectors: 'Konektori',
      power: 'Snaga',
      price: 'Cijena',
      status: 'Status',
      available_status: 'Dostupno',
      occupied: 'Zauzeto',
      offline: 'Izvan mreže',
      navigate: 'Navigiraj',
      reserve: 'Rezerviraj',
      distance: 'Udaljenost',
      favoritesOnly: 'Samo favoriti',
      freeParking: 'Besplatno parkiranje',
      connectorType: 'Vrsta konektora',
      resetFilters: 'Poništi filtere',
      allTypes: 'Sve',
      onlyZaspot: 'Samo ZAspot',
    },
    spotPrices: {
      title: 'Spot cijene električne energije',
      subtitle: 'Trenutne tržišne cijene',
      today: 'Danas',
      week: 'Tjedan',
      month: 'Mjesec',
      average: 'Prosjek',
      current: 'Trenutno',
      lowest: 'Najniža',
      highest: 'Najviša',
      bestTime: 'Najbolje vrijeme za punjenje',
      priceAlert: 'Obavijest o cijeni',
      setAlert: 'Postavi obavijest',
      currency: 'CZK',
      perMwh: 'CZK/MWh',
      perKwh: 'CZK/kWh',
      lastUpdated: 'Zadnje ažuriranje',
      trend: 'Trend',
      rising: 'Raste',
      falling: 'Pada',
      stable: 'Stabilno',
      hourlyPrices: 'Cijene po satima',
      chargeNow: 'Punite sada!',
      waitForBetter: 'Pričekajte povoljniju cijenu',
      savingPotential: 'Potencijal uštede',
    },
    route: {
      title: 'Planiraj rutu',
      subtitle: 'Pronađite optimalnu rutu s punionicama',
      from: 'Od',
      to: 'Do',
      currentLocation: 'Trenutna lokacija',
      calculateRoute: 'Izračunaj rutu',
      distance: 'Udaljenost',
      duration: 'Trajanje',
      estimatedCost: 'Procijenjeni trošak',
      chargingStops: 'Stanke za punjenje',
      addStop: 'Dodaj stanicu',
      noStationsFound: 'Nema punionica na ruti',
      calculating: 'Izračunavanje...',
      batteryLevel: 'Razina baterije',
      vehicleRange: 'Domet vozila',
      noVehicleHint: 'Odaberite vozilo u profilu za precizniji izračun',
      activeVehicle: 'Aktivno vozilo',
      myLocation: 'Moja lokacija',
      locationDenied: 'Pristup lokaciji je odbijen',
      locationFailed: 'Lokaciju nije moguće dohvatiti',
      invalidAddresses: 'Unesite valjanu polaznu i odredišnu adresu',
      planningFailed: 'Planiranje rute nije uspjelo',
      tapToChange: 'Dodirnite za promjenu vrijednosti',
      driving: 'Vožnja',
      chargingTime: 'Punjenje',
      noChargingNeeded: 'Punjenje nije potrebno!',
      sufficientBattery: 'Trenutna razina baterije dovoljna je za dolazak na odredište.',
      fromStart: 'od polazišta',
      estimatedPrice: 'Procijenjena cijena',
      emptyStateTitle: 'Isplanirajte putovanje',
      emptyStateDesc: 'Unesite polazište i odredište, a mi ćemo pronaći optimalne stanke za punjenje u mreži ZAspot',
      routeIncomplete: 'Upozorenje: na dijelovima ove rute nema punionica iz naše mreže. Plan možda nije potpun — provjerite pokrivenost u blizini odredišta.',
      stationsAlongRoute: 'Punionice uz rutu',
    },
    profile: {
      title: 'Profil',
      settings: 'Postavke',
      language: 'Jezik',
      theme: 'Tema',
      notifications: 'Obavijesti',
      priceAlerts: 'Obavijesti o cijeni',
      reservations: 'Moje rezervacije',
      vehicleProfile: 'Profil vozila',
      saveToAccount: 'Spremi u račun',
      synced: 'Sinkronizirano',
      localOnly: 'Samo lokalno',
      customVehicle: 'Vlastito vozilo',
      customVehicleHint: 'Unesite vlastiti naziv, kapacitet baterije i potrošnju',
      batteryKwh: 'Kapacitet baterije (kWh)',
      avgConsumption: 'Prosječna potrošnja (kWh/100 km)',
      batteryCapacity: 'Kapacitet baterije',
      maxChargingPower: 'Maks. snaga punjenja',
      history: 'Povijest punjenja',
      about: 'O aplikaciji',
      help: 'Pomoć',
      deleteAccount: 'Izbriši račun',
      deleteAccountTitle: 'Brisanje računa',
      deleteAccountIntro: 'Brisanje računa je trajno i ne može se poništiti. Što se događa:',
      deleteAccountBullets: ['Osobni podaci (ime, e-pošta, telefon) bit će anonimizirani', 'Preostali kredit bit će izgubljen', 'Spremljene platne kartice i vozila bit će uklonjeni', 'Povijest punjenja čuva se anonimno za potrebe računovodstva (zakonska obveza)'],
      deleteAccountConfirmLabel: 'Za potvrdu unesite svoju e-poštu',
      deleteAccountButton: 'Trajno izbriši račun',
      deleteAccountConfirmTitle: 'Zaista izbrisati račun?',
      deleteAccountConfirmMessage: 'Ova radnja je nepovratna. Vaš račun i preostali kredit bit će trajno uklonjeni.',
      deleteAccountEmailMismatch: 'Unesena e-pošta ne odgovara Vašem računu.',
      deleteAccountActiveSession: 'Račun nije moguće izbrisati tijekom aktivnog punjenja. Najprije zaustavite punjenje.',
      deleteAccountError: 'Brisanje nije uspjelo. Pokušajte ponovno.',
      deleteAccountDone: 'Vaš račun je izbrisan.',
      contact: 'Kontakt',
      version: 'Verzija',
      logout: 'Odjava',
      darkMode: 'Tamni način',
      lightMode: 'Svijetli način',
      systemDefault: 'Prema sustavu',
      // Login card
      signIn: 'Prijava',
      signInSubtitle: 'Za punjenje i plaćanje',
      // Credit
      credit: 'Kredit',
      topUp: 'Nadoplata',
      // Notifications
      notificationsOn: 'Uključeno',
      notificationsOff: 'Isključeno',
      enableNotifications: 'Uključi obavijesti',
      notifyBelow: 'Obavijesti ispod',
      notifyAbove: 'Obavijesti iznad',
      sendTestNotification: 'Pošalji probnu obavijest',
      // Vehicle section
      vehicleSectionTitle: 'ELEKTRIČNO VOZILO',
      myVehicle: 'Moje vozilo',
      selectVehicle: 'Odaberi vozilo',
      battery: 'Baterija',
      range: 'Domet',
      maxCharging: 'Maks. punjenje',
      // AutoCharge
      autoChargeVehicleCount: 'vozila',
      newVehicle: 'Novo vozilo',
      addVehicle: 'Dodaj',
      vehicleNamePlaceholder: 'Naziv vozila (npr. Moj Enyaq)',
      autoChargeEmpty: 'Priključite električno vozilo na našu punionicu – bit će automatski prepoznato.',
      enterMacManually: 'Ručno unesi MAC adresu',
      vehicleName: 'Naziv vozila',
      macHintTesla: 'Tesla: Controls → Software → Additional Vehicle Info',
      macHintVw: 'VW ID: Infotainment → Postavke → O vozilu',
      // RFID
      rfidCards: 'RFID kartice',
      addRfidCard: 'Dodaj RFID karticu',
      rfidCardNumber: 'Broj RFID kartice',
      cardName: 'Naziv kartice',
      // Delete vehicle
      removeVehicle: 'Ukloni vozilo',
      removeVehicleConfirm: 'Želite li ukloniti ovo vozilo?',
      yes: 'Da',
      no: 'Ne',
      // Section headers & menu labels
      walletSection: 'Novčanik i plaćanja',
      discoverSection: 'Istražite',
      achievements: 'Postignuća',
      topUpCredit: 'Nadoplati kredit',
      myCards: 'Moje kartice',
      shop: 'Trgovina',
      communityEnergy: 'Energetska zajednica',
      eRoaming: 'eRoaming (Hubject)',
      currency: 'Valuta',
      mapDefault: 'Karta: zadani prikaz',
      mapDefaultAll: 'Sve punionice',
      mapDefaultZaspot: 'Samo ZAspot',
      mapRemember: 'Zapamti odabir na karti',
      // Custom vehicle placeholders & validation
      maxPowerPlaceholder: 'Maks. snaga punjenja kW (npr. 150)',
      macPlaceholder: 'MAC (npr. 98:ED:5C:89:BE:0E)',
      enterVehicleName: 'Unesite naziv vozila',
      enterBatteryCapacity: 'Unesite kapacitet baterije u kWh',
      enterAvgConsumption: 'Unesite prosječnu potrošnju u kWh/100 km',
    },
    reservations: {
      title: 'Rezervacije',
      upcoming: 'Nadolazeće',
      past: 'Prošle',
      noReservations: 'Nema rezervacija',
      createNew: 'Nova rezervacija',
      cancel: 'Otkaži',
      confirm: 'Potvrdi',
      selectDate: 'Odaberi datum',
      selectTime: 'Odaberi vrijeme',
      duration: 'Trajanje',
      totalCost: 'Ukupni trošak',
      status: 'Status',
      pending: 'Na čekanju',
      confirmed: 'Potvrđeno',
      cancelled: 'Otkazano',
      completed: 'Završeno',
      cancelConfirm: 'Želite li otkazati ovu rezervaciju?',
      loginRequired: 'Prijavite se kako biste vidjeli svoje rezervacije.',
      signIn: 'Prijava',
      deposit: 'Polog',
    },
    history: {
      title: 'Povijest punjenja',
      noHistory: 'Još nema punjenja',
      noHistoryDesc: 'Povijest će se ovdje prikazati nakon Vašeg prvog punjenja.',
      active: 'Aktivno',
      completed: 'Završeno',
      viewReceipt: 'Prikaži račun',
      loginRequired: 'Prijavite se kako biste vidjeli povijest.',
      login: 'Prijava',
      energy: 'Energija',
      power: 'Snaga',
      cost: 'Trošak',
      date: 'Datum',
      duration: 'Trajanje',
    },
    receipt: {
      title: 'Račun',
      loading: 'Učitavanje računa...',
      error: 'Račun nije pronađen',
      station: 'Punionica',
      connector: 'Konektor',
      date: 'Datum',
      startTime: 'Početak',
      endTime: 'Kraj',
      duration: 'Trajanje punjenja',
      energy: 'Energija',
      avgPrice: 'Prosječna cijena',
      subtotalNet: 'Cijena bez PDV-a',
      vat: 'PDV 21 %',
      totalGross: 'Ukupno s PDV-om',
      total: 'Ukupno',
      status: 'Status',
      completed: 'Završeno',
      active: 'Aktivno',
      share: 'Podijeli',
      sendEmail: 'Pošalji e-poštom',
      emailSent: 'E-pošta je poslana',
      emailError: 'Pogreška pri slanju e-pošte',
      back: 'Natrag',
      receiptNo: 'Račun br.',
    },
    station: {
      loading: 'Učitavanje punionice...',
      error: 'Punionica nije pronađena',
      back: 'Natrag',
      online: 'Na mreži',
      offline: 'Izvan mreže',
      connectors: 'Konektori',
      startCharging: 'Pokreni punjenje',
      stopCharging: 'Zaustavi punjenje',
      navigate: 'Navigiraj',
      favorite: 'Favorit',
      loginRequired: 'Prijavite se za pokretanje punjenja',
      login: 'Prijava',
      starting: 'Pokretanje...',
      stopping: 'Zaustavljanje...',
      activeSession: 'Aktivno punjenje',
      energy: 'Energija',
      duration: 'Trajanje',
      cost: 'Trošak',
      power: 'Snaga',
      soc: 'Baterija',
      stats: 'Statistika',
      totalSessions: 'Ukupno punjenja',
      totalEnergy: 'Ukupna energija',
      confirmStop: 'Želite li zaustaviti punjenje?',
      yes: 'Da',
      no: 'Ne',
      errorStarting: 'Pogreška pri pokretanju punjenja',
      errorStopping: 'Pogreška pri zaustavljanju punjenja',
      insufficientCredit: 'Nedovoljno kredita (min. 10 CZK)',
      stationOffline: 'Punionica je izvan mreže',
      currentPrices: 'Trenutne cijene',
      acPrice: 'AC punjenje',
      dcPrice: 'DC punjenje',
      fixedPrice: 'Fiksna cijena',
      spotPrice: 'Spot cijena',
      perKwh: 'CZK/kWh',
      timeSlot: 'Vremenski termin',
      statusAvailable: 'Dostupno',
      statusCharging: 'Punjenje',
      statusPreparing: 'Priprema',
      statusFaulted: 'Kvar',
      statusUnavailable: 'Nedostupno',
      statusSuspendedEV: 'Pauzirano (vozilo)',
      statusSuspendedEVSE: 'Pauzirano',
      reserve: 'Rezerviraj',
      reserveConfirm: 'Rezervirati konektor na 30 minuta?',
      reserveDeposit: 'Polog',
      reserveSuccess: 'Rezervacija je stvorena',
      reserveError: 'Pogreška pri rezervaciji',
      reserving: 'Rezerviranje...',
      newVehicleDetected: 'Na ovoj punionici prepoznato je novo vozilo. Dodajte ga u AutoCharge — sljedeći put punjenje će se pokrenuti automatski čim ga priključite.',
      autoChargeAdded: 'Vozilo je dodano u AutoCharge. Sljedeći put punjenje će se pokrenuti automatski.',
    },
    common: {
      loading: 'Učitavanje...',
      error: 'Pogreška',
      retry: 'Pokušaj ponovno',
      cancel: 'Odustani',
      save: 'Spremi',
      close: 'Zatvori',
      back: 'Natrag',
      next: 'Dalje',
      done: 'Gotovo',
      search: 'Pretraži',
      noResults: 'Nema rezultata',
      km: 'km',
      min: 'min',
      hour: 'h',
      kw: 'kW',
      kwh: 'kWh',
    },
    notifications: {
      lowPriceTitle: 'Niska cijena električne energije!',
      highPriceTitle: 'Visoka cijena električne energije!',
      currentPrice: 'Trenutna cijena',
      below: 'ispod',
      above: 'iznad',
      idealChargingTime: 'Idealno vrijeme za punjenje!',
      considerDelaying: 'Razmislite o odgodi punjenja.',
      testTitle: 'ZAspot test',
      testBody: 'Push obavijesti rade! Obavještavat ćemo Vas o niskim cijenama električne energije.',
      reservationSoonTitle: 'Rezervacija uskoro počinje',
      reservationStartsIn: 'Vaša rezervacija na punionici {station} počinje za {minutes} minuta.',
      chargingStartedTitle: 'Punjenje je pokrenuto',
      chargingStartedAt: 'Punjenje na punionici {station} uspješno je pokrenuto.',
      chargingCompleteTitle: 'Punjenje je završeno',
    },
    achievements: {
      title: 'Postignuća',
      earnedCount: 'Osvojena postignuća',
      earned: 'Osvojeno',
      inProgress: 'U tijeku',
    },
    community: {
      title: 'Energetska zajednica',
      members: 'članova',
      myShare: 'Moj udio',
      consumed: 'Potrošeno',
      saved: 'Ušteđeno',
      thisMonth: 'Ovaj mjesec',
      billing: 'Obračun',
      noBilling: 'Još nema obračuna',
      infoText: 'Energetska zajednica omogućuje dijeljenje proizvedene električne energije među članovima i uštedu na računima.',
      availableCommunities: 'Dostupne zajednice',
      noCommunities: 'Nema aktivnih zajednica',
      howItWorks: 'Kako funkcionira: proizvođači (npr. sa sunčanom elektranom) dijele višak energije s potrošačima u zajednici putem distribucijske mreže (EDC). Potrošači plaćaju manje nego kod svog opskrbljivača, a proizvođači zarađuju više nego prodajom u mrežu. ZAspot preuzima registraciju u EDC, mjerenje i mjesečni obračun.',
      interestedCta: 'Zanima me energetska zajednica',
      interestedSubject: 'Interes za energetsku zajednicu',
      loginTitle: 'Prijava',
      loginMessage: 'Za pridruživanje zajednici najprije se prijavite.',
      applySentTitle: 'Prijava je poslana',
      applySentMessage: 'Nakon odobrenja ovdje ćete vidjeti svoju statistiku.',
      applyError: 'Prijavu nije bilo moguće poslati',
      roleQuestion: 'Jeste li proizvođač ili potrošač energije?',
      producer: 'Proizvođač',
      consumer: 'Potrošač',
    },
    priceAlerts: {
      title: 'Obavijesti o cijeni',
      newAlert: 'Nova obavijest',
      spotPriceLabel: 'Spot cijena (CZK/kWh)',
      whenBelow: 'Kad je ispod',
      whenAbove: 'Kad je iznad',
      createAlert: 'Stvori obavijest',
      invalidValue: 'Nevaljana vrijednost',
      deleteTitle: 'Izbrisati obavijest?',
      delete: 'Izbriši',
      whenPriceBelow: 'Kad je cijena ispod',
      whenPriceAbove: 'Kad je cijena iznad',
      via: 'putem',
      noAlerts: 'Nema aktivnih obavijesti',
    },
    rfidTags: {
      title: 'RFID kartice',
      addTag: 'Dodaj RFID karticu',
      uidPlaceholder: 'UID kartice (npr. ABCD1234)',
      descPlaceholder: 'Opis (neobavezno)',
      add: 'Dodaj',
      addError: 'Karticu nije bilo moguće dodati',
      deleteTitle: 'Izbrisati RFID karticu?',
      delete: 'Izbriši',
      noTags: 'Nema RFID kartica',
    },
    topUpScreen: {
      title: 'Nadoplata kredita',
      minAmount: 'Minimalni iznos',
      maxAmount: 'Maksimalni iznos',
      startFailed: 'Plaćanje nije bilo moguće pokrenuti',
      pendingPayment: 'Prethodno plaćanje još se obrađuje. Pričekajte ili ga otkažite.',
      tryAgain: 'Pokušajte ponovno.',
      notAuthenticated: 'Niste prijavljeni. Prijavite se ponovno.',
      paidTitle: 'Nadoplaćeno ✓',
      paidWithSavedCard: '{amount} CZK plaćeno je spremljenom karticom i pripisano Vašem računu.',
      error: 'Pogreška',
      transferFailed: 'Plaćanje nije bilo moguće generirati.',
      cancelTitle: 'Otkazati plaćanje?',
      cancelMessage: 'Time se uklanja zahtjev za uplatu na čekanju. Ova radnja se ne može poništiti.',
      back: 'Natrag',
      cancel: 'Otkaži',
      cancelFailed: 'Otkazivanje nije uspjelo.',
    },
    about: {
      legal: 'Pravne informacije',
      terms: 'Uvjeti poslovanja',
      privacy: 'Zaštita privatnosti',
      website: 'Web stranica',
    },
    walletHistory: {
      title: 'Povijest novčanika',
      empty: 'Još nema transakcija',
      emptyHint: 'Ovdje će se prikazati nadoplate i plaćanja punjenja.',
      loginRequired: 'Prijavite se kako biste vidjeli povijest',
      typeTopup: 'Nadoplata',
      typeCharge: 'Punjenje',
      typeRefund: 'Povrat',
      typeAdjustment: 'Korekcija stanja',
      typeCommunity: 'Kredit zajednice',
      typeBankTransfer: 'Bankovni prijenos',
    },
    company: {
      name: 'sdil s.r.o.',
      phone: '+420 770 103 103',
      email: 'sdil@sdil.cz',
      website: 'www.zaspot.cz',
    },
  },
};

export const getTranslation = (language: Language): Translations => {
  return translations[language];
};

/**
 * Maps app language codes to standard locale strings for date/time formatting.
 */
export const getLocale = (language: Language): string => {
  const localeMap: Record<Language, string> = {
    cz: 'cs-CZ',
    en: 'en-US',
    de: 'de-DE',
    pl: 'pl-PL',
    hr: 'hr-HR',
  };
  return localeMap[language];
};

export const defaultLanguage: Language = 'cz';
