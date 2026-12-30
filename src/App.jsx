import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronRight,
  Clock,
  Download,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Link2,
  Lock,
  MessageCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Smartphone,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react';
import { CATEGORIES } from './lib/constants';
import {
  buildHistoricalNetWorthPoints,
  convertCurrency,
  formatFullDate,
  formatGoldUnit,
  formatMoney,
  formatNumber,
  formatNumericDate,
  formatSignedMoney,
  formatSignedPercent,
  getAssetCostBasis,
  getAssetNativeValue,
  getAssetPnL,
  getAssetValueInCurrency,
  todayDateKey,
  getWeekKey,
  makeId,
} from './lib/format';
import {
  getCreditCardNotificationDetails,
  getDaysUntilDate,
  shouldNotifyCreditCardPayment,
} from './lib/reminders';
import { mergeStockFeeDefaults } from './lib/stockFees';
import {
  applyTcbsDividendEvents,
  fetchTcbsDividendEvents,
} from './lib/stockDividends';
import { createTranslator, LANGUAGES } from './lib/i18n';
import {
  buildDemoState,
  buildEmptyState,
  computeGoldUnitPrice,
  computeTotalVnd,
  fetchLiveCryptoPrices,
  fetchLiveExchangeRate,
  fetchLiveFmarketPrices,
  fetchLiveGoldPrices,
  fetchLiveVnStockPrices,
  loadState,
  resolveGoldPriceType,
  saveState,
} from './lib/storage';
import { fetchWalletHoldings, isValidEvmAddress } from './lib/wallet';
import { fetchOkxExchangeHoldings } from './lib/okxExchange';
import {
  blobToDataUrl,
  dataUrlToBlob,
  getAttachment,
  putAttachment,
} from './lib/attachments';
import { CategoryBadge } from './components/CategoryIcon';
import { DonutChart } from './components/DonutChart';
import { NetWorthChart } from './components/NetWorthChart';
import { AssetModal } from './components/AssetModal';
import { WalletModal } from './components/WalletModal';
import { PinLock } from './components/PinLock';
import { ConfirmDialog } from './components/ConfirmDialog';
import { PriceUpdateModal } from './components/PriceUpdateModal';
import { AssistantChat } from './components/AssistantChat';
import {
  clearGeminiApiKey,
  getGeminiApiKey,
  saveGeminiApiKey,
} from './lib/assistant';

const TABS = [
  { id: 'overview', labelKey: 'tab.overview', icon: Home },
  { id: 'assets', labelKey: 'tab.assets', icon: Wallet },
  { id: 'history', labelKey: 'tab.history', icon: Clock },
  { id: 'assistant', labelKey: 'tab.assistant', icon: MessageCircle },
  { id: 'settings', labelKey: 'tab.settings', icon: Settings },
];

async function showPaymentNotification(title, body, assetId) {
  const options = {
    body,
    tag: `credit-card-payment-${assetId}`,
    renotify: false,
  };
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration) {
      await registration.showNotification(title, options);
      return;
    }
  }
  new Notification(title, options);
}

function readGeminiApiKeyState() {
  try {
    return { apiKey: getGeminiApiKey(), storageError: false };
  } catch {
    return { apiKey: '', storageError: true };
  }
}

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [activeTab, setActiveTab] = useState('overview');
  const [assetFilter, setAssetFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDonutCat, setActiveDonutCat] = useState(null);
  const [chartRange, setChartRange] = useState('6M');

  const [modalOpen, setModalOpen] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [defaultModalCategory, setDefaultModalCategory] = useState('bank');

  const [refreshing, setRefreshing] = useState(false);
  const [priceUpdateReport, setPriceUpdateReport] = useState(null);
  const [toast, setToast] = useState('');
  const [confirmState, setConfirmState] = useState(null);
  const [unlocked, setUnlocked] = useState(() => {
    const initial = loadState();
    return !initial.settings.pin;
  });
  const [pinDraft, setPinDraft] = useState('');
  const [geminiKeyState, setGeminiKeyState] = useState(readGeminiApiKeyState);
  const [geminiApiKeyDraft, setGeminiApiKeyDraft] = useState('');
  const [notificationPermission, setNotificationPermission] = useState(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );

  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);
  const notificationAttemptRef = useRef(new Set());

  const { assets, snapshots, wallets = [], settings } = state;
  const currency = settings.currency;
  const usdToVnd = settings.usdToVnd;
  const privacyMode = settings.privacyMode;
  const language = settings.language || 'en';
  const t = useMemo(() => createTranslator(language), [language]);
  const geminiApiKey = geminiKeyState.apiKey;
  const geminiStorageError = geminiKeyState.storageError;

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    if (!unlocked || notificationPermission !== 'granted') return;

    const todayKey = todayDateKey();
    assets.forEach((asset) => {
      const daysLeft = getDaysUntilDate(asset.paymentDueDate);
      if (!shouldNotifyCreditCardPayment(asset, daysLeft, todayKey)) return;
      if (notificationAttemptRef.current.has(asset.id)) return;

      const notificationDetails = getCreditCardNotificationDetails(asset);
      if (!notificationDetails) return;
      const notificationAmount =
        notificationDetails.paymentAmount === null
          ? t('paymentDue.amountNotSet')
          : formatMoney(
              convertCurrency(
                notificationDetails.paymentAmount,
                notificationDetails.currency,
                currency,
                usdToVnd
              ),
              currency
            );
      notificationAttemptRef.current.add(asset.id);
      showPaymentNotification(
        t('paymentDue.notificationTitle', {
          name:
            notificationDetails.cardName ||
            t('debt.type.creditCard'),
        }),
        t('paymentDue.notificationBody', {
          date: formatNumericDate(notificationDetails.dueDate),
          amount: notificationAmount,
        }),
        asset.id
      )
        .then(() => {
          setState((prev) => {
            const currentAsset = prev.assets.find((item) => item.id === asset.id);
            const currentDaysLeft = getDaysUntilDate(currentAsset?.paymentDueDate);
            if (
              !currentAsset ||
              !shouldNotifyCreditCardPayment(
                currentAsset,
                currentDaysLeft,
                todayKey
              )
            ) {
              return prev;
            }
            return {
              ...prev,
              assets: prev.assets.map((item) =>
                item.id === asset.id
                  ? { ...item, lastPaymentNotificationDate: todayKey }
                  : item
              ),
            };
          });
        })
        .catch(() => {
          notificationAttemptRef.current.delete(asset.id);
          showToast(t('paymentDue.notificationFailed'));
        });
    });
  }, [assets, currency, notificationPermission, t, unlocked, usdToVnd]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.setAttribute('data-theme', 'dark');
    } else if (settings.theme === 'light') {
      root.setAttribute('data-theme', 'light');
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    }
  }, [settings.theme]);

  // Auto-import wallet from ?trackWallet=0x...&label=... sync link (e.g. copied from OKX app browser)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const addr = params.get('trackWallet');
    const lbl = params.get('label') || 'OKX Wallet';
    if (!addr || !isValidEvmAddress(addr)) return;

    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, '', cleanUrl);

    handleSyncWallet(addr.toLowerCase(), lbl, 'watch').catch(() => {
      showToast(t('wallet.errorNetwork'));
    });
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically save one snapshot per ISO week when enabled (skips demo mode)
  useEffect(() => {
    if (!unlocked) return;
    if (settings.isDemo) return;
    if (settings.autoWeeklySnapshot === false) return;
    if (assets.length === 0) return;

    const weekKey = getWeekKey(new Date());
    if (!weekKey || settings.lastAutoSnapshotWeek === weekKey) return;

    const hasSnapshotThisWeek = snapshots.some(
      (s) => (s.weekKey || getWeekKey(s.date)) === weekKey
    );
    if (hasSnapshotThisWeek) return;

    setState((prev) => {
      if (
        prev.settings.isDemo ||
        prev.settings.autoWeeklySnapshot === false ||
        prev.assets.length === 0 ||
        prev.settings.lastAutoSnapshotWeek === weekKey
      ) {
        return prev;
      }
      const alreadyExists = prev.snapshots.some(
        (s) => (s.weekKey || getWeekKey(s.date)) === weekKey
      );
      if (alreadyExists) return prev;

      const snap = {
        id: makeId(),
        date: new Date().toISOString(),
        totalVnd: computeTotalVnd(prev.assets, prev.settings.usdToVnd),
        usdToVnd: prev.settings.usdToVnd,
        auto: true,
        weekKey,
        note: t('history.autoNote', { count: prev.assets.length }),
      };
      return {
        ...prev,
        snapshots: [...prev.snapshots, snap],
        settings: {
          ...prev.settings,
          lastAutoSnapshotWeek: weekKey,
        },
      };
    });

    showToast(t('toast.weeklySnapshotSaved'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    unlocked,
    settings.isDemo,
    settings.autoWeeklySnapshot,
    settings.lastAutoSnapshotWeek,
    assets.length,
    snapshots,
  ]);

  function showToast(msg) {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2600);
  }

  const totalVnd = useMemo(
    () => computeTotalVnd(assets, usdToVnd),
    [assets, usdToVnd]
  );

  const totalDisplay = useMemo(
    () => convertCurrency(totalVnd, 'VND', currency, usdToVnd),
    [totalVnd, currency, usdToVnd]
  );

  const { grossAssetsDisplay, totalDebtDisplay } = useMemo(() => {
    let gross = 0;
    let debt = 0;
    for (const a of assets) {
      const val = getAssetValueInCurrency(a, currency, usdToVnd);
      if (a.category === 'debt') {
        debt += val;
      } else {
        gross += val;
      }
    }
    return { grossAssetsDisplay: gross, totalDebtDisplay: debt };
  }, [assets, currency, usdToVnd]);

  const categorySummary = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const items = assets.filter((a) => a.category === cat.id);
      const value = items.reduce(
        (sum, a) => sum + getAssetValueInCurrency(a, currency, usdToVnd),
        0
      );
      return {
        ...cat,
        label: t(`cat.${cat.id}.label`),
        fullLabel: t(`cat.${cat.id}.full`),
        count: items.length,
        value,
        pct: grossAssetsDisplay > 0 ? (value / grossAssetsDisplay) * 100 : 0,
      };
    });
  }, [assets, currency, usdToVnd, grossAssetsDisplay, t]);

  const assetDonutSegments = useMemo(
    () => categorySummary.filter((c) => !c.isLiability),
    [categorySummary]
  );

  const sortedSnapshots = useMemo(() => {
    return [...snapshots].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
  }, [snapshots]);

  const latestSnapshot = sortedSnapshots[sortedSnapshots.length - 1] || null;
  const deltaInfo = useMemo(() => {
    if (!latestSnapshot) return null;
    const prevDisplay = convertCurrency(
      latestSnapshot.totalVnd,
      'VND',
      currency,
      usdToVnd
    );
    const diff = totalDisplay - prevDisplay;
    const pct = prevDisplay > 0 ? (diff / prevDisplay) * 100 : 0;
    return { diff, pct, date: latestSnapshot.date };
  }, [latestSnapshot, totalDisplay, currency, usdToVnd]);

  const maturingSavings = useMemo(() => {
    return assets
      .map((asset) => {
        const isSavings = asset.category === 'bank' && asset.maturityDate;
        const isCardPayment =
          asset.category === 'debt' &&
          asset.debtType === 'credit-card' &&
          asset.paymentDueDate;
        if (!isSavings && !isCardPayment) return null;
        const dueDate = isSavings ? asset.maturityDate : asset.paymentDueDate;
        const daysLeft = getDaysUntilDate(dueDate);
        if (daysLeft === null || daysLeft > 14) return null;
        return { asset, dueDate, daysLeft, isCardPayment };
      })
      .filter(Boolean)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [assets]);

  const chartPoints = useMemo(() => {
    const now = Date.now();
    const daysMap = { '1M': 30, '6M': 185, '1Y': 365, ALL: Infinity };
    const limitDays = daysMap[chartRange] ?? Infinity;

    const historyPoints = buildHistoricalNetWorthPoints(assets, snapshots, usdToVnd);
    const filtered = historyPoints.filter((point) => {
      if (limitDays === Infinity) return true;
      return (
        (now - new Date(point.date).getTime()) / (1000 * 60 * 60 * 24) <=
        limitDays
      );
    });

    const pts = filtered.map((point) => ({
      id: point.id,
      date: point.date,
      value: convertCurrency(point.totalVnd, 'VND', currency, usdToVnd),
      source: point.source,
      isEstimated: point.isEstimated,
    }));

    if (assets.length > 0 || pts.length > 0) {
      pts.push({
        id: 'current-live',
        date: new Date().toISOString(),
        label: t('chart.today'),
        isCurrent: true,
        value: totalDisplay,
      });
    }
    return pts;
  }, [
    assets,
    snapshots,
    chartRange,
    currency,
    usdToVnd,
    totalDisplay,
    t,
  ]);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assets
      .filter((a) => (assetFilter === 'all' ? true : a.category === assetFilter))
      .filter((a) => {
        if (!q) return true;
        return (
          (a.name || '').toLowerCase().includes(q) ||
          (a.symbol || '').toLowerCase().includes(q) ||
          (a.institution || '').toLowerCase().includes(q) ||
          (a.note || '').toLowerCase().includes(q)
        );
      });
  }, [assets, assetFilter, searchQuery]);

  const groupedAssets = useMemo(() => {
    return CATEGORIES.map((cat) => ({
      ...cat,
      fullLabel: t(`cat.${cat.id}.full`),
      items: filteredAssets
        .filter((a) => a.category === cat.id)
        .sort(
          (a, b) =>
            getAssetValueInCurrency(b, currency, usdToVnd) -
            getAssetValueInCurrency(a, currency, usdToVnd)
        ),
    })).filter((group) => group.items.length > 0);
  }, [filteredAssets, currency, usdToVnd, t]);

  const filteredPnL = useMemo(() => {
    let totalCost = 0;
    let totalCurrent = 0;
    let totalRealized = 0;
    let hasRealized = false;
    let trackedCount = 0;
    let investmentCount = 0;
    for (const item of filteredAssets) {
      if (
        item.category === 'bank' ||
        item.category === 'cash' ||
        item.category === 'debt'
      ) {
        continue;
      }
      investmentCount += 1;
      const nativeCur = item.currency || 'VND';
      const costInfo = getAssetCostBasis(item);
      if (costInfo?.hasRealized) {
        totalRealized += convertCurrency(
          costInfo.realizedProfit,
          nativeCur,
          currency,
          usdToVnd
        );
        hasRealized = true;
      }
      const pnl = getAssetPnL(item);
      if (!pnl) continue;
      totalCost += convertCurrency(pnl.costBasis, nativeCur, currency, usdToVnd);
      totalCurrent += convertCurrency(
        pnl.currentValue,
        nativeCur,
        currency,
        usdToVnd
      );
      trackedCount += 1;
    }
    if ((trackedCount === 0 || totalCost <= 0) && !hasRealized) return null;
    const profit = totalCurrent - totalCost;
    return {
      totalCost,
      totalCurrent,
      profit,
      percent: totalCost > 0 ? (profit / totalCost) * 100 : null,
      totalRealized,
      hasRealized,
      totalProfit: profit + totalRealized,
      trackedCount,
      investmentCount,
    };
  }, [filteredAssets, currency, usdToVnd]);

  function openAddModal(cat = 'bank') {
    setEditingAsset(null);
    setDefaultModalCategory(cat);
    setModalOpen(true);
  }

  function openEditModal(asset) {
    setEditingAsset(asset);
    setDefaultModalCategory(asset.category);
    setModalOpen(true);
  }

  function handleSaveAsset(saved) {
    if (
      saved.category === 'debt' &&
      saved.debtType === 'credit-card' &&
      saved.paymentDueDate &&
      typeof Notification !== 'undefined'
    ) {
      if (Notification.permission === 'default') {
        try {
          Notification.requestPermission()
            .then((permission) => {
              setNotificationPermission(permission);
              if (permission === 'denied') {
                showToast(t('paymentDue.permissionDenied'));
              }
            })
            .catch(() => {
              setNotificationPermission(Notification.permission);
              showToast(t('paymentDue.notificationFailed'));
            });
        } catch {
          setNotificationPermission(Notification.permission);
          showToast(t('paymentDue.notificationFailed'));
        }
      } else {
        setNotificationPermission(Notification.permission);
        if (Notification.permission === 'denied') {
          showToast(t('paymentDue.permissionDenied'));
        }
      }
    }

    setState((prev) => {
      const exists = prev.assets.some((a) => a.id === saved.id);
      const nextAssets = exists
        ? prev.assets.map((a) => (a.id === saved.id ? saved : a))
        : [...prev.assets, saved];
      return {
        ...prev,
        assets: nextAssets,
      };
    });
    setModalOpen(false);
    showToast(editingAsset ? t('toast.updated') : t('toast.added'));
  }

  function handleQuickUpdateAsset(updated, action, stockFeeDefaultsUpdate) {
    setState((prev) => {
      const next = {
        ...prev,
        assets: prev.assets.map((a) => (a.id === updated.id ? updated : a)),
      };
      if (!stockFeeDefaultsUpdate?.symbol) return next;

      return {
        ...next,
        settings: {
          ...prev.settings,
          stockFeeDefaults: mergeStockFeeDefaults(
            prev.settings.stockFeeDefaults,
            stockFeeDefaultsUpdate.symbol,
            stockFeeDefaultsUpdate.rates
          ),
        },
      };
    });
    setEditingAsset(updated);
    if (action === 'added') {
      showToast(t('toast.historyAdded'));
    } else if (action === 'updated') {
      showToast(t('toast.historyUpdated'));
    } else if (action === 'deleted') {
      showToast(t('toast.historyDeleted'));
    }
  }

  function handleDeleteAsset(id) {
    const target = assets.find((a) => a.id === id);
    if (!target) return;
    setConfirmState({
      title: t('confirm.deleteAssetTitle'),
      message: t('confirm.deleteAssetMessage', { name: target.name }),
      confirmLabel: t('confirm.deleteAssetConfirm'),
      danger: true,
      onConfirm: async () => {
        for (const packaged of Array.isArray(parsed._attachments)
          ? parsed._attachments
          : []) {
          if (!packaged?.id || !packaged?.dataUrl) continue;
          try {
            const blob = await dataUrlToBlob(packaged.dataUrl);
            const { dataUrl: _dataUrl, ...metadata } = packaged;
            await putAttachment({ ...metadata, blob });
          } catch {
            // Invalid or unreadable attachments are skipped.
          }
        }
        setState((prev) => ({
          ...prev,
          assets: prev.assets.filter((a) => a.id !== id),
        }));
        setModalOpen(false);
        setConfirmState(null);
        showToast(t('toast.deleted'));
      },
    });
  }

  function handleSaveSnapshot() {
    const now = new Date();
    const snap = {
      id: makeId(),
      date: now.toISOString(),
      totalVnd,
      usdToVnd,
      weekKey: getWeekKey(now),
      note: t('history.snapshotNote', { count: assets.length }),
    };
    setState((prev) => ({
      ...prev,
      snapshots: [...prev.snapshots, snap],
    }));
    showToast(t('toast.snapshotSaved'));
  }

  function handleDeleteSnapshot(id) {
    setState((prev) => ({
      ...prev,
      snapshots: prev.snapshots.filter((s) => s.id !== id),
    }));
    showToast(t('toast.snapshotRemoved'));
  }

  function updateSetting(patch) {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }

  function handleSaveGeminiApiKey() {
    try {
      saveGeminiApiKey(geminiApiKeyDraft);
      setGeminiKeyState({ apiKey: geminiApiKeyDraft.trim(), storageError: false });
      setGeminiApiKeyDraft('');
    } catch {
      setGeminiKeyState((current) => ({ ...current, storageError: true }));
    }
  }

  function handleClearGeminiApiKey() {
    try {
      clearGeminiApiKey();
      setGeminiKeyState({ apiKey: '', storageError: false });
      setGeminiApiKeyDraft('');
    } catch {
      setGeminiKeyState((current) => ({ ...current, storageError: true }));
    }
  }

  async function handleRefreshLivePrices() {
    if (refreshing) return;
    setRefreshing(true);
    let nextRate = usdToVnd;
    let fxFetched = false;
    let stockDividendSync = {
      eventsBySymbol: {},
      failedSymbols: [],
    };
    let stockDividendAddedCount = 0;
    let stockDividendUnsupportedCount = 0;
    const priceChanges = [];

    const recordPriceChange = (asset, oldPrice, newPrice, extra = {}) => {
      const prevNum = Number(oldPrice);
      const nextNum = Number(newPrice);
      if (!Number.isFinite(nextNum) || nextNum <= 0) return;

      const isFx = extra.kind === 'fx';
      const isNew = extra.isNew === true || !Number.isFinite(prevNum) || prevNum <= 0;
      const itemCurrency = extra.currency || asset?.currency || 'VND';
      const diff = isNew ? 0 : nextNum - prevNum;
      const threshold =
        isFx || itemCurrency === 'VND'
          ? 0.5
          : Math.abs(prevNum) >= 1000
            ? 0.5
            : Math.abs(prevNum) >= 1
              ? 0.005
              : 0.000001;
      const direction = isNew
        ? 'up'
        : Math.abs(diff) < threshold
          ? 'same'
          : diff > 0
            ? 'up'
            : 'down';
      const pct = !isNew && prevNum > 0 ? (diff / prevNum) * 100 : null;

      priceChanges.push({
        id: extra.id || asset?.id || `${extra.kind || 'asset'}-${priceChanges.length}`,
        kind: extra.kind || 'asset',
        category: extra.category || asset?.category,
        name: extra.name || asset?.name || asset?.symbol || '',
        symbol: extra.symbol ?? asset?.symbol ?? '',
        institution: extra.institution ?? asset?.institution ?? '',
        unit: extra.unit ?? asset?.unit,
        currency: itemCurrency,
        oldPrice: isNew ? null : prevNum,
        newPrice: nextNum,
        diff,
        pct,
        direction,
        isNew,
      });
    };

    try {
      const prevAssetsById = new Map(assets.map((a) => [a.id, a]));

      try {
        nextRate = await fetchLiveExchangeRate();
        fxFetched = true;
      } catch {
        // Keep existing FX rate if unreachable
      }

      if (fxFetched) {
        recordPriceChange(null, usdToVnd, nextRate, {
          id: 'fx-usd-vnd',
          kind: 'fx',
          category: 'fx',
          name: t('priceUpdate.fxName'),
          symbol: 'USD/VND',
          institution: '',
          currency: 'VND',
        });
      }

      const cryptoSymbols = assets
        .filter((a) => a.category === 'crypto' && a.symbol)
        .map((a) => a.symbol);

      let cryptoMap = {};
      if (cryptoSymbols.length > 0) {
        try {
          cryptoMap = await fetchLiveCryptoPrices(cryptoSymbols);
        } catch {
          // Graceful fallback when offline or rate-limited
        }
      }

      const isTcbsStock = (a) =>
        a.category === 'stocks' &&
        Boolean(a.symbol) &&
        (a.institution || '').toLowerCase().includes('tcbs');

      const tcbsStockSymbols = assets.filter(isTcbsStock).map((a) => a.symbol);
      const vietnameseStockSymbols = assets
        .filter(
          (asset) =>
            asset.category === 'stocks' &&
            asset.symbol &&
            (asset.currency || 'VND') === 'VND'
        )
        .map((asset) => asset.symbol);

      let vnStockMap = {};
      if (tcbsStockSymbols.length > 0) {
        try {
          vnStockMap = await fetchLiveVnStockPrices(tcbsStockSymbols);
        } catch {
          // Graceful fallback when offline or unreachable
        }
      }

      if (vietnameseStockSymbols.length > 0) {
        stockDividendSync = await fetchTcbsDividendEvents(
          vietnameseStockSymbols
        );
      }

      const fundSymbols = assets
        .filter((a) => a.category === 'stocks' && a.symbol && !isTcbsStock(a))
        .map((a) => a.symbol);

      let fmarketMap = {};
      if (fundSymbols.length > 0) {
        try {
          fmarketMap = await fetchLiveFmarketPrices(fundSymbols);
        } catch {
          // Graceful fallback when offline or unreachable
        }
      }

      const hasAutoGold = assets.some(
        (a) => a.category === 'gold' && resolveGoldPriceType(a) !== null
      );
      const hasKimMaiGold = assets.some(
        (a) =>
          a.category === 'gold' &&
          resolveGoldPriceType(a) === 'KIMMAI9999'
      );

      let goldMap = {};
      if (hasAutoGold) {
        try {
          goldMap = await fetchLiveGoldPrices();
        } catch {
          // Graceful fallback when offline or unreachable
        }
      }
      const kimMaiQuoteMissing =
        hasKimMaiGold && !goldMap.KIMMAI9999;

      const nowIso = new Date().toISOString();

      // Re-sync any tracked on-chain wallets & OKX Exchange
      let nextAssets = assets.map((a) => {
        if (
          a.category === 'crypto' &&
          a.symbol &&
          a.source !== 'wallet' &&
          a.source !== 'okx_exchange'
        ) {
          const sym = a.symbol.toUpperCase();
          const quote = cryptoMap[sym];
          if (quote) {
            const newPrice = a.currency === 'VND' ? quote.vnd : quote.usd;
            if (typeof newPrice === 'number' && newPrice > 0) {
              recordPriceChange(a, a.unitPrice, newPrice);
              return {
                ...a,
                unitPrice: newPrice,
                updatedAt: nowIso,
              };
            }
          }
        }
        if (isTcbsStock(a)) {
          const sym = a.symbol.toUpperCase().trim();
          const quote = vnStockMap[sym];
          if (quote && typeof quote.price === 'number' && quote.price > 0) {
            const newPrice =
              a.currency === 'USD' && nextRate > 0
                ? Number((quote.price / nextRate).toFixed(4))
                : quote.price;
            recordPriceChange(a, a.unitPrice, newPrice);
            return {
              ...a,
              unitPrice: newPrice,
              updatedAt: nowIso,
            };
          }
          return a;
        }
        if (a.category === 'stocks' && a.symbol) {
          const sym = a.symbol.toUpperCase().trim();
          const quote = fmarketMap[sym];
          if (quote && typeof quote.nav === 'number' && quote.nav > 0) {
            const newPrice =
              a.currency === 'USD' && nextRate > 0
                ? Number((quote.nav / nextRate).toFixed(4))
                : quote.nav;
            recordPriceChange(a, a.unitPrice, newPrice);
            return {
              ...a,
              unitPrice: newPrice,
              updatedAt: nowIso,
            };
          }
        }
        if (a.category === 'gold') {
          const code = resolveGoldPriceType(a);
          const quote = code ? goldMap[code] : null;
          if (quote) {
            const newPrice = computeGoldUnitPrice(
              quote,
              a.unit || 'chi',
              a.currency || 'VND',
              nextRate
            );
            if (typeof newPrice === 'number' && newPrice > 0) {
              recordPriceChange(a, a.unitPrice, newPrice, {
                name: quote.name || a.name,
                symbol: a.symbol || code,
                institution: a.institution || '',
              });
              return {
                ...a,
                unitPrice: newPrice,
                updatedAt: nowIso,
              };
            }
          }
        }
        return a;
      });

      const dividendResult = applyTcbsDividendEvents(
        nextAssets,
        stockDividendSync.eventsBySymbol,
        { today: todayDateKey(), createdAt: nowIso }
      );
      nextAssets = dividendResult.assets;
      stockDividendAddedCount = dividendResult.addedCount;
      stockDividendUnsupportedCount = dividendResult.unsupportedCount;

      if (wallets.length > 0) {
        for (const w of wallets) {
          try {
            const res = await fetchWalletHoldings(w.address, w.label);
            for (const holding of res.holdings) {
              const prevHolding = prevAssetsById.get(holding.id);
              recordPriceChange(holding, prevHolding?.unitPrice, holding.unitPrice, {
                isNew: !prevHolding,
              });
            }
            nextAssets = [
              ...nextAssets.filter((a) => a.walletAddress !== res.address),
              ...res.holdings,
            ];
          } catch {
            // Keep existing balances if RPC unreachable
          }
        }
      }

      let nextOkxSyncedAt = settings.okxLastSyncedAt || null;
      if (settings.okxProxyUrl) {
        try {
          const okxRes = await fetchOkxExchangeHoldings(
            settings.okxProxyUrl,
            settings.okxProxyToken
          );
          for (const holding of okxRes.holdings) {
            const prevHolding = prevAssetsById.get(holding.id);
            recordPriceChange(holding, prevHolding?.unitPrice, holding.unitPrice, {
              isNew: !prevHolding,
            });
          }
          nextAssets = [
            ...nextAssets.filter((a) => a.source !== 'okx_exchange'),
            ...okxRes.holdings,
          ];
          nextOkxSyncedAt = okxRes.syncedAt;
        } catch {
          // Keep existing OKX Exchange balances if Worker unreachable
        }
      }

      setState((prev) => ({
        ...prev,
        assets: nextAssets,
        settings: {
          ...prev.settings,
          usdToVnd: nextRate,
          okxLastSyncedAt: nextOkxSyncedAt,
          lastRatesUpdatedAt: nowIso,
        },
      }));

      if (priceChanges.length > 0) {
        setPriceUpdateReport({
          updatedAt: nowIso,
          items: priceChanges,
        });
      }
      if (stockDividendSync.failedSymbols.length > 0) {
        showToast(
          t('toast.stockDividendUnavailable', {
            count: stockDividendSync.failedSymbols.length,
          })
        );
      } else if (stockDividendUnsupportedCount > 0) {
        showToast(
          t('toast.stockDividendReview', {
            count: stockDividendUnsupportedCount,
          })
        );
      } else if (stockDividendAddedCount > 0) {
        showToast(
          t('toast.stockDividendSynced', { count: stockDividendAddedCount })
        );
      } else if (kimMaiQuoteMissing) {
        showToast(t('toast.goldKimMaiUnavailable'));
      } else if (priceChanges.length === 0) {
        showToast(t('toast.upToDate'));
      }
    } catch {
      showToast(t('toast.offline'));
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSyncWallet(address, walletLabel, mode = 'watch') {
    const cleanLabel = (walletLabel || 'OKX Wallet').trim();
    const res = await fetchWalletHoldings(address, cleanLabel);

    setState((prev) => {
      const existingWallets = Array.isArray(prev.wallets) ? prev.wallets : [];
      const walletEntry = {
        address: res.address,
        label: cleanLabel,
        mode,
        lastSyncedAt: res.syncedAt,
      };
      const hasWallet = existingWallets.some((w) => w.address === res.address);
      const nextWallets = hasWallet
        ? existingWallets.map((w) => (w.address === res.address ? walletEntry : w))
        : [...existingWallets, walletEntry];

      const keptAssets = prev.assets.filter(
        (a) => a.walletAddress !== res.address
      );
      return {
        ...prev,
        wallets: nextWallets,
        assets: [...keptAssets, ...res.holdings],
      };
    });

    if (res.holdings.length > 0) {
      showToast(
        t('toast.walletSynced', { count: res.holdings.length, label: cleanLabel })
      );
    } else {
      showToast(t('toast.walletSyncedEmpty', { label: cleanLabel }));
    }
  }

  function handleRemoveWallet(address) {
    const clean = (address || '').toLowerCase();
    setState((prev) => ({
      ...prev,
      wallets: (prev.wallets || []).filter((w) => w.address !== clean),
      assets: prev.assets.filter((a) => a.walletAddress !== clean),
    }));
    showToast(t('toast.walletRemoved'));
  }

  async function handleSyncOkxExchange(proxyUrl, proxyToken) {
    const res = await fetchOkxExchangeHoldings(proxyUrl, proxyToken);
    setState((prev) => ({
      ...prev,
      assets: [
        ...prev.assets.filter((a) => a.source !== 'okx_exchange'),
        ...res.holdings,
      ],
      settings: {
        ...prev.settings,
        okxProxyUrl: res.baseUrl,
        okxProxyToken: proxyToken,
        okxLastSyncedAt: res.syncedAt,
      },
    }));

    if (res.holdings.length > 0) {
      showToast(t('toast.okxSynced', { count: res.holdings.length }));
    } else {
      showToast(t('toast.okxSyncedEmpty'));
    }
  }

  function handleDisconnectOkxExchange() {
    setState((prev) => ({
      ...prev,
      assets: prev.assets.filter((a) => a.source !== 'okx_exchange'),
      settings: {
        ...prev.settings,
        okxProxyUrl: '',
        okxProxyToken: '',
        okxLastSyncedAt: null,
      },
    }));
    showToast(t('toast.okxRemoved'));
  }

  async function handleExportJson() {
    const attachmentMap = new Map();
    for (const asset of Array.isArray(state.assets) ? state.assets : []) {
      for (const entry of Array.isArray(asset.history) ? asset.history : []) {
        for (const attachment of Array.isArray(entry.attachments)
          ? entry.attachments
          : []) {
          if (attachment?.id) attachmentMap.set(attachment.id, attachment);
        }
      }
    }

    const packagedAttachments = [];
    for (const [id, metadata] of attachmentMap) {
      const record = await getAttachment(id);
      if (!record?.blob) continue;
      try {
        packagedAttachments.push({
          ...metadata,
          dataUrl: await blobToDataUrl(record.blob),
        });
      } catch {
        // Export can continue with metadata only if one Blob cannot be read.
      }
    }

    const blob = new Blob([
      JSON.stringify(
        {
          ...state,
          _attachmentBackupVersion: 1,
          _attachments: packagedAttachments,
        },
        null,
        2
      ),
    ], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `real-balance-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('toast.exported'));
  }

  function handleImportJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.assets)) {
          showToast(t('toast.invalidBackup'));
          return;
        }
        const nextAssets = parsed.assets;
        const nextSnapshots = Array.isArray(parsed.snapshots)
          ? parsed.snapshots
          : [];
        setConfirmState({
          title: t('confirm.importTitle'),
          message: t('confirm.importMessage', {
            assets: nextAssets.length,
            snapshots: nextSnapshots.length,
          }),
          confirmLabel: t('confirm.importConfirm'),
          danger: true,
          onConfirm: () => {
            setState((prev) => ({
              assets: nextAssets,
              snapshots: nextSnapshots,
              wallets: Array.isArray(parsed.wallets)
                ? parsed.wallets
                : Array.isArray(prev.wallets)
                  ? prev.wallets
                  : [],
              settings: {
                ...prev.settings,
                ...(parsed.settings || {}),
                isDemo: false,
              },
            }));
            setConfirmState(null);
            showToast(t('toast.imported'));
          },
        });
      } catch {
        showToast(t('toast.readError'));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function handleStartFresh() {
    setState((prev) => buildEmptyState(prev.settings));
    setActiveTab('assets');
    showToast(t('toast.cleared'));
  }

  function handleLoadDemo() {
    setState((prev) => {
      const demo = buildDemoState();
      return {
        ...demo,
        settings: {
          ...demo.settings,
          language: prev.settings.language || 'en',
          theme: prev.settings.theme || 'system',
          currency: prev.settings.currency || 'VND',
        },
      };
    });
    showToast(t('toast.demoLoaded'));
  }

  function handleSavePin() {
    const clean = pinDraft.replace(/\D/g, '');
    if (clean.length !== 4) {
      showToast(t('toast.pinDigits'));
      return;
    }
    updateSetting({ pin: clean });
    setPinDraft('');
    showToast(t('toast.pinEnabled'));
  }

  if (settings.pin && !unlocked) {
    return (
      <PinLock
        expectedPin={settings.pin}
        onUnlock={() => setUnlocked(true)}
        t={t}
      />
    );
  }

  return (
    <div className="app-shell">
      {/* Header */}
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-group">
            <img src="./icon.svg" alt="" className="brand-mark" />
            <h1 className="brand-title">Real Balance</h1>
          </div>

          <nav className="desktop-nav" aria-label="Primary navigation">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`desktop-nav-btn ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {t(tab.labelKey)}
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="currency-pill"
              onClick={() =>
                updateSetting({ language: language === 'en' ? 'vi' : 'en' })
              }
              title={t('header.languageTitle')}
              aria-label={t('header.languageTitle')}
            >
              {language === 'en' ? 'EN' : 'VI'}
            </button>
            <button
              type="button"
              className="currency-pill"
              onClick={() =>
                updateSetting({ currency: currency === 'VND' ? 'USD' : 'VND' })
              }
              title={t('header.currencyTitle')}
              aria-label={t('header.currencyTitle')}
            >
              {currency}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => updateSetting({ privacyMode: !privacyMode })}
              aria-label={
                privacyMode ? t('header.showBalances') : t('header.hideBalances')
              }
              title={
                privacyMode ? t('header.showBalances') : t('header.hideBalances')
              }
            >
              {privacyMode ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button
              type="button"
              className="icon-btn primary"
              onClick={() =>
                openAddModal(assetFilter !== 'all' ? assetFilter : 'bank')
              }
              aria-label={t('header.addHolding')}
              title={t('header.addHolding')}
            >
              <Plus size={19} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="app-main">
        {activeTab === 'overview' && (
          <div className="view-stack">
            {settings.isDemo && (
              <div className="demo-banner">
                <span>{t('demo.banner')}</span>
                <div className="demo-banner-actions">
                  <button
                    type="button"
                    className="link-btn"
                    onClick={handleStartFresh}
                  >
                    {t('demo.startFresh')}
                  </button>
                </div>
              </div>
            )}

            {maturingSavings.length > 0 && (
              <section className="maturity-alert-card" aria-label={t('maturity.title')}>
                <div className="maturity-alert-header">
                  <Clock size={14} />
                  <span>{t('maturity.title')}</span>
                </div>
                {maturingSavings.map(({ asset, dueDate, daysLeft, isCardPayment }) => {
                  const statusText = isCardPayment
                    ? daysLeft === 0
                      ? t('paymentDue.today')
                      : daysLeft === 1
                        ? t('paymentDue.inOneDay')
                        : daysLeft > 1
                          ? t('paymentDue.inDays', { days: daysLeft })
                          : daysLeft === -1
                            ? t('paymentDue.overdueOne')
                            : t('paymentDue.overdue', {
                                days: Math.abs(daysLeft),
                              })
                    : daysLeft === 0
                      ? t('maturity.dueToday')
                      : daysLeft === 1
                        ? t('maturity.inOneDay')
                        : daysLeft > 1
                          ? t('maturity.inDays', { days: daysLeft })
                          : daysLeft === -1
                            ? t('maturity.overdueOne')
                            : t('maturity.overdue', { days: Math.abs(daysLeft) });
                  const reminderAmount = isCardPayment
                    ? asset.paymentAmount == null
                      ? null
                      : convertCurrency(
                          Number(asset.paymentAmount) || 0,
                          asset.currency || 'VND',
                          currency,
                          usdToVnd
                        )
                    : getAssetValueInCurrency(asset, currency, usdToVnd);
                  const reminderName = isCardPayment
                    ? t('debt.type.creditCard')
                    : asset.name;
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      className="maturity-alert-item"
                      onClick={() => openEditModal(asset)}
                    >
                      <div>
                        <div className="maturity-alert-item-title">
                          {asset.institution
                            ? `${asset.institution} · ${reminderName}`
                            : reminderName}
                        </div>
                        <div
                          className={`maturity-alert-item-sub ${
                            daysLeft < 0 ? 'maturity-alert-overdue' : ''
                          }`}
                        >
                          {statusText} · {formatFullDate(dueDate, language)}
                        </div>
                      </div>
                      <div className="maturity-alert-item-right tabular">
                        <span>{reminderAmount === null ? '—' : formatMoney(
                          reminderAmount,
                          currency,
                          { masked: privacyMode }
                        )}</span>
                        <ChevronRight size={15} color="var(--text-muted)" />
                      </div>
                    </button>
                  );
                })}
              </section>
            )}

            {/* Net Worth Hero */}
            <section className="hero-card" aria-label={t('hero.totalNetWorth')}>
              <div className="hero-top">
                <span className="hero-label">{t('hero.totalNetWorth')}</span>
                <span className="hero-meta tabular">
                  1 USD = {Math.round(usdToVnd).toLocaleString('en-US')} ₫
                </span>
              </div>

              <div className={`hero-amount tabular ${privacyMode ? 'masked' : ''}`}>
                {formatMoney(totalDisplay, currency, { masked: privacyMode })}
              </div>

              {totalDebtDisplay > 0 && (
                <div className="hero-meta tabular" style={{ marginBottom: 8 }}>
                  {t('hero.assets')}:{' '}
                  {formatMoney(grossAssetsDisplay, currency, { masked: privacyMode })}{' '}
                  · {t('hero.debt')}:{' '}
                  {privacyMode
                    ? '••••'
                    : `-${formatMoney(totalDebtDisplay, currency)}`}
                </div>
              )}

              <div className="hero-subrow">
                {deltaInfo ? (
                  <span
                    className={`delta-badge tabular ${
                      deltaInfo.diff >= 0 ? 'positive' : 'negative'
                    }`}
                  >
                    {deltaInfo.diff >= 0 ? (
                      <TrendingUp size={13} />
                    ) : (
                      <TrendingDown size={13} />
                    )}
                    {privacyMode
                      ? '••••'
                      : `${deltaInfo.diff >= 0 ? '+' : ''}${formatMoney(
                          deltaInfo.diff,
                          currency
                        )} (${formatSignedPercent(deltaInfo.pct)})`}
                  </span>
                ) : (
                  <span className="hero-meta">
                    {t('hero.holdingsTracked', { count: assets.length })}
                  </span>
                )}

                {deltaInfo && (
                  <span className="hero-meta">
                    {t('hero.vsDate', {
                      date: formatFullDate(deltaInfo.date, language),
                    })}
                  </span>
                )}
              </div>

              <div className="hero-actions">
                <button
                  type="button"
                  className="hero-btn solid"
                  onClick={() => openAddModal('bank')}
                >
                  <Plus size={15} strokeWidth={2.5} />
                  <span>{t('hero.addAsset')}</span>
                </button>
                <button
                  type="button"
                  className="hero-btn"
                  onClick={handleSaveSnapshot}
                >
                  <Camera size={15} />
                  <span>{t('hero.snapshot')}</span>
                </button>
                <button
                  type="button"
                  className="hero-btn"
                  onClick={handleRefreshLivePrices}
                  disabled={refreshing}
                >
                  <RefreshCw
                    size={14}
                    style={
                      refreshing
                        ? { animation: 'spin 0.9s linear infinite' }
                        : undefined
                    }
                  />
                  <span>{refreshing ? t('hero.updating') : t('hero.livePrices')}</span>
                </button>
              </div>
            </section>

            {/* Allocation Breakdown */}
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">{t('overview.allocation')}</h2>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setAssetFilter('all');
                    setActiveTab('assets');
                  }}
                >
                  {t('overview.viewAll')}
                </button>
              </div>

              <div className="allocation-layout">
                <DonutChart
                  segments={assetDonutSegments}
                  total={grossAssetsDisplay}
                  currency={currency}
                  privacyMode={privacyMode}
                  activeId={activeDonutCat}
                  onSelect={(id) => {
                    const seg = categorySummary.find((c) => c.id === id);
                    setActiveDonutCat(seg?.isLiability ? null : id);
                  }}
                  totalLabel={t('overview.donutTotal')}
                />

                <div className="category-list">
                  {categorySummary.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`category-row ${
                        activeDonutCat === cat.id ? 'highlighted' : ''
                      }`}
                      onMouseEnter={() => {
                        if (!cat.isLiability) setActiveDonutCat(cat.id);
                      }}
                      onMouseLeave={() => setActiveDonutCat(null)}
                      onClick={() => {
                        setAssetFilter(cat.id);
                        setActiveTab('assets');
                      }}
                    >
                      <div className="category-left">
                        <CategoryBadge category={cat.id} />
                        <div className="cat-info">
                          <div className="cat-name">{cat.fullLabel}</div>
                          <div className="cat-meta">
                            {t('overview.itemCount', { count: cat.count })}
                          </div>
                        </div>
                      </div>
                      <div className="category-right">
                        <div
                          className="cat-value tabular"
                          style={
                            cat.isLiability && cat.value > 0
                              ? { color: 'var(--negative)' }
                              : undefined
                          }
                        >
                          {cat.isLiability && cat.value > 0 && !privacyMode ? '-' : ''}
                          {formatMoney(cat.value, currency, {
                            masked: privacyMode,
                          })}
                        </div>
                        <div className="cat-pct tabular">
                          {privacyMode
                            ? '••%'
                            : cat.isLiability
                              ? t('overview.ofAssets', { pct: cat.pct.toFixed(1) })
                              : `${cat.pct.toFixed(1)}%`}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Trend Preview */}
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">{t('overview.trendTitle')}</h2>
                <div className="range-pills">
                  {['1M', '6M', '1Y', 'ALL'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`range-pill ${chartRange === r ? 'active' : ''}`}
                      onClick={() => setChartRange(r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <NetWorthChart
                points={chartPoints}
                currency={currency}
                privacyMode={privacyMode}
                lang={language}
                emptyText={t('chart.empty')}
                todayLabel={t('chart.today')}
                estimatedLabel={t('chart.estimated')}
                historyNote={t('chart.historyNote')}
              />
            </section>
          </div>
        )}

        {activeTab === 'assets' && (
          <div className="view-stack">
            <div className="search-bar">
              <Search size={16} color="var(--text-muted)" />
              <input
                type="search"
                placeholder={t('assets.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={t('assets.searchAria')}
              />
            </div>

            <div className="filter-chips" role="tablist" aria-label="Asset categories">
              <button
                type="button"
                className={`chip ${assetFilter === 'all' ? 'active' : ''}`}
                onClick={() => setAssetFilter('all')}
              >
                {t('assets.all')} ({assets.length})
              </button>
              {categorySummary.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`chip ${assetFilter === cat.id ? 'active' : ''}`}
                  onClick={() => setAssetFilter(cat.id)}
                >
                  {cat.label} ({cat.count})
                </button>
              ))}
            </div>

            {assetFilter === 'crypto' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>
                    {t('settings.walletsTitle')}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {wallets.length > 0
                      ? `${wallets.length} ${t('wallet.connectedTitle').toLowerCase()}`
                      : t('settings.walletsDesc')}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '8px 12px', fontSize: 13, flexShrink: 0 }}
                  onClick={() => setWalletModalOpen(true)}
                >
                  <Link2 size={14} />
                  <span>{t('wallet.openButton')}</span>
                </button>
              </div>
            )}

            {filteredPnL && (
              <div className="pnl-summary-card">
                <div className="pnl-summary-top">
                  <span className="pnl-summary-title">
                    {t('assets.pnlSummaryTitle')}
                    {filteredPnL.trackedCount > 0 &&
                    filteredPnL.trackedCount < filteredPnL.investmentCount
                      ? ` · ${filteredPnL.trackedCount}/${filteredPnL.investmentCount}`
                      : ''}
                  </span>
                  {filteredPnL.percent !== null && (
                    <span
                      className={`pnl-summary-badge tabular ${
                        filteredPnL.profit > 0.005
                          ? 'pos'
                          : filteredPnL.profit < -0.005
                            ? 'neg'
                            : 'flat'
                      }`}
                    >
                      {privacyMode
                        ? '••••'
                        : `${formatSignedMoney(filteredPnL.profit, currency, {
                            compact: true,
                          })} (${formatSignedPercent(filteredPnL.percent)})`}
                    </span>
                  )}
                </div>
                {filteredPnL.trackedCount > 0 && (
                  <div className="pnl-summary-row">
                    <div>
                      <div className="pnl-summary-label">{t('assets.pnlCost')}</div>
                      <div className="pnl-summary-value tabular">
                        {formatMoney(filteredPnL.totalCost, currency, {
                          masked: privacyMode,
                        })}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="pnl-summary-label">
                        {t('assets.pnlCurrent')}
                      </div>
                      <div className="pnl-summary-value tabular">
                        {formatMoney(filteredPnL.totalCurrent, currency, {
                          masked: privacyMode,
                        })}
                      </div>
                    </div>
                  </div>
                )}
                {filteredPnL.hasRealized && (
                  <div
                    className={`pnl-summary-row${
                      filteredPnL.trackedCount > 0 ? ' pnl-summary-divider' : ''
                    }`}
                  >
                    <div>
                      <div className="pnl-summary-label">
                        {t('assetHistory.realizedPnl')}
                      </div>
                      <div
                        className={`pnl-summary-sub tabular ${
                          filteredPnL.totalRealized > 0.005
                            ? 'pnl-pos'
                            : filteredPnL.totalRealized < -0.005
                              ? 'pnl-neg'
                              : 'pnl-flat'
                        }`}
                      >
                        {privacyMode
                          ? '••••'
                          : formatSignedMoney(filteredPnL.totalRealized, currency)}
                      </div>
                    </div>
                    {filteredPnL.trackedCount > 0 && (
                      <div style={{ textAlign: 'right' }}>
                        <div className="pnl-summary-label">
                          {t('assetHistory.totalPnl')}
                        </div>
                        <div
                          className={`pnl-summary-sub tabular ${
                            filteredPnL.totalProfit > 0.005
                              ? 'pnl-pos'
                              : filteredPnL.totalProfit < -0.005
                                ? 'pnl-neg'
                                : 'pnl-flat'
                          }`}
                        >
                          {privacyMode
                            ? '••••'
                            : formatSignedMoney(filteredPnL.totalProfit, currency)}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {groupedAssets.length === 0 ? (
              <div className="card empty-state">
                <Wallet size={28} color="var(--text-muted)" />
                <p>
                  {assets.length === 0
                    ? t('assets.emptyNone')
                    : t('assets.emptyFilter')}
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    openAddModal(assetFilter !== 'all' ? assetFilter : 'bank')
                  }
                >
                  <Plus size={16} />
                  <span>{t('assets.addHolding')}</span>
                </button>
              </div>
            ) : (
              groupedAssets.map((group) => {
                const groupTotal = group.items.reduce(
                  (sum, item) =>
                    sum + getAssetValueInCurrency(item, currency, usdToVnd),
                  0
                );
                let groupCost = 0;
                let groupCurrentTracked = 0;
                let groupTrackedCount = 0;
                for (const item of group.items) {
                  const p = getAssetPnL(item);
                  if (!p) continue;
                  const nativeCur = item.currency || 'VND';
                  groupCost += convertCurrency(
                    p.costBasis,
                    nativeCur,
                    currency,
                    usdToVnd
                  );
                  groupCurrentTracked += convertCurrency(
                    p.currentValue,
                    nativeCur,
                    currency,
                    usdToVnd
                  );
                  groupTrackedCount += 1;
                }
                const groupPnL =
                  groupTrackedCount > 0 && groupCost > 0
                    ? {
                        profit: groupCurrentTracked - groupCost,
                        percent:
                          ((groupCurrentTracked - groupCost) / groupCost) * 100,
                      }
                    : null;
                const groupPnLClass =
                  groupPnL && groupPnL.profit > 0.005
                    ? 'pnl-pos'
                    : groupPnL && groupPnL.profit < -0.005
                      ? 'pnl-neg'
                      : 'pnl-flat';
                return (
                  <section key={group.id} className="asset-group">
                    <div className="asset-group-header">
                      <span>{group.fullLabel}</span>
                      <div className="asset-group-right">
                        <span
                          className="tabular"
                          style={
                            group.isLiability && groupTotal > 0
                              ? { color: 'var(--negative)' }
                              : undefined
                          }
                        >
                          {group.isLiability && groupTotal > 0 && !privacyMode ? '-' : ''}
                          {formatMoney(groupTotal, currency, {
                            masked: privacyMode,
                          })}
                        </span>
                        {groupPnL && !privacyMode && (
                          <div className={`asset-group-pnl tabular ${groupPnLClass}`}>
                            {formatSignedMoney(groupPnL.profit, currency, {
                              compact: true,
                            })}{' '}
                            ({formatSignedPercent(groupPnL.percent)})
                          </div>
                        )}
                      </div>
                    </div>

                    {group.items.map((item) => {
                      const isDebt = item.category === 'debt';
                      const valDisplay = getAssetValueInCurrency(
                        item,
                        currency,
                        usdToVnd
                      );
                      const nativeVal = getAssetNativeValue(item);
                      const itemPnL = getAssetPnL(item);
                      const itemPnLProfitDisplay = itemPnL
                        ? convertCurrency(
                            itemPnL.profit,
                            item.currency || 'VND',
                            currency,
                            usdToVnd
                          )
                        : 0;
                      const itemPnLClass =
                        itemPnL && itemPnL.profit > 0.005
                          ? 'pnl-pos'
                          : itemPnL && itemPnL.profit < -0.005
                            ? 'pnl-neg'
                            : 'pnl-flat';
                      const detailParts = [];
                      if (
                        item.category === 'bank' ||
                        item.category === 'cash' ||
                        item.category === 'debt'
                      ) {
                        if (item.institution) detailParts.push(item.institution);
                        if (item.note) detailParts.push(item.note);
                      } else if (item.category === 'gold') {
                        detailParts.push(
                          `${formatNumber(item.quantity)} ${formatGoldUnit(item.unit)}`
                        );
                        if (item.institution) detailParts.push(item.institution);
                      } else {
                        detailParts.push(
                          `${formatNumber(item.quantity, 6)} ${item.symbol || t('assets.units')}`
                        );
                        if (item.institution) detailParts.push(item.institution);
                      }
                      if (Array.isArray(item.history) && item.history.length > 1) {
                        detailParts.push(
                          t('assets.historyCount', { count: item.history.length })
                        );
                      }

                      let maturityDaysLeft = null;
                      if (item.category === 'bank' && item.maturityDate) {
                        const parts = String(item.maturityDate).split('-').map(Number);
                        if (parts.length === 3 && !parts.some((n) => Number.isNaN(n))) {
                          const now = new Date();
                          const todayStart = new Date(
                            now.getFullYear(),
                            now.getMonth(),
                            now.getDate()
                          ).getTime();
                          const dueTime = new Date(
                            parts[0],
                            parts[1] - 1,
                            parts[2]
                          ).getTime();
                          maturityDaysLeft = Math.round(
                            (dueTime - todayStart) / 86400000
                          );
                        }
                      }
                      const isMaturingSoon =
                        maturityDaysLeft !== null &&
                        maturityDaysLeft >= 0 &&
                        maturityDaysLeft <= 14;
                      const isMaturityOverdue =
                        maturityDaysLeft !== null && maturityDaysLeft < 0;
                      const maturityStatusText =
                        maturityDaysLeft === 0
                          ? t('maturity.dueToday')
                          : maturityDaysLeft === 1
                            ? t('maturity.inOneDay')
                            : maturityDaysLeft > 1 && maturityDaysLeft <= 14
                              ? t('maturity.inDays', { days: maturityDaysLeft })
                              : maturityDaysLeft === -1
                                ? t('maturity.overdueOne')
                                : isMaturityOverdue
                                  ? t('maturity.overdue', {
                                      days: Math.abs(maturityDaysLeft),
                                    })
                                  : '';
                      const paymentDaysLeft =
                        isDebt &&
                        item.debtType === 'credit-card' &&
                        item.paymentDueDate
                          ? getDaysUntilDate(item.paymentDueDate)
                          : null;
                      const isPaymentOverdue =
                        paymentDaysLeft !== null && paymentDaysLeft < 0;
                      const paymentStatusText =
                        paymentDaysLeft === 0
                          ? t('paymentDue.today')
                          : paymentDaysLeft === 1
                            ? t('paymentDue.inOneDay')
                            : paymentDaysLeft > 1 && paymentDaysLeft <= 14
                              ? t('paymentDue.inDays', {
                                  days: paymentDaysLeft,
                                })
                              : paymentDaysLeft === -1
                                ? t('paymentDue.overdueOne')
                                : isPaymentOverdue
                                  ? t('paymentDue.overdue', {
                                      days: Math.abs(paymentDaysLeft),
                                    })
                                  : '';
                      const debtTypeLabel =
                        item.debtType === 'credit-card'
                          ? t('debt.type.creditCard')
                          : item.debtType === 'cash'
                            ? t('debt.type.cash')
                            : item.debtType === 'other'
                              ? t('debt.type.other')
                              : item.name;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`asset-card${
                            isMaturityOverdue
                              ? ' asset-card-overdue'
                              : isMaturingSoon
                                ? ' asset-card-maturing'
                                : ''
                          }`}
                          onClick={() => openEditModal(item)}
                        >
                          <div className="asset-card-left">
                            <CategoryBadge category={item.category} />
                            <div className="asset-card-body">
                              <div className="asset-name">
                                {isDebt ? debtTypeLabel : item.name}
                              </div>
                              <div className="asset-detail">
                                {detailParts.join(' • ') || t(`cat.${item.category}.label`)}
                              </div>
                              {item.category === 'bank' && item.maturityDate && (
                                <div
                                  className={`asset-detail${
                                    isMaturityOverdue
                                      ? ' asset-maturity-overdue'
                                      : isMaturingSoon
                                        ? ' asset-maturity-soon'
                                        : ''
                                  }`}
                                >
                                  {t('assets.maturityPrefix')}:{' '}
                                  {formatNumericDate(item.maturityDate)}
                                  {maturityStatusText ? ` · ${maturityStatusText}` : ''}
                                </div>
                              )}
                              {isDebt &&
                                item.debtType === 'credit-card' &&
                                item.paymentDueDate && (
                                  <div
                                    className={`asset-detail${
                                      isPaymentOverdue
                                        ? ' asset-maturity-overdue'
                                        : paymentDaysLeft <= 14
                                          ? ' asset-maturity-soon'
                                          : ''
                                    }`}
                                  >
                                    {formatNumericDate(item.paymentDueDate)}
                                    {paymentStatusText
                                      ? ` · ${paymentStatusText}`
                                      : ''}
                                    {item.paymentAmount != null
                                      ? ` · ${t('paymentDue.amount')}: ${formatMoney(
                                          convertCurrency(
                                            Number(item.paymentAmount) || 0,
                                            item.currency || 'VND',
                                            currency,
                                            usdToVnd
                                          ),
                                          currency,
                                          { masked: privacyMode }
                                        )}`
                                      : ''}
                                  </div>
                                )}
                            </div>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                            }}
                          >
                            <div className="asset-card-right">
                              <div
                                className="asset-value tabular"
                                style={
                                  isDebt && valDisplay > 0
                                    ? { color: 'var(--negative)' }
                                    : undefined
                                }
                              >
                                {isDebt && valDisplay > 0 && !privacyMode ? '-' : ''}
                                {formatMoney(valDisplay, currency, {
                                  masked: privacyMode,
                                })}
                              </div>
                              {item.currency !== currency && !privacyMode && (
                                <div className="asset-native tabular">
                                  {isDebt && nativeVal > 0 ? '-' : ''}
                                  {formatMoney(nativeVal, item.currency)}
                                </div>
                              )}
                              {itemPnL && !privacyMode && (
                                <div className={`asset-pnl tabular ${itemPnLClass}`}>
                                  {formatSignedMoney(
                                    itemPnLProfitDisplay,
                                    currency,
                                    { compact: true }
                                  )}{' '}
                                  ({formatSignedPercent(itemPnL.percent)})
                                </div>
                              )}
                            </div>
                            <ChevronRight size={16} color="var(--text-muted)" />
                          </div>
                        </button>
                      );
                    })}
                  </section>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="view-stack">
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('history.title')}</h2>
                  <div className="card-subtitle">{t('history.subtitle')}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '8px 12px', fontSize: 13 }}
                  onClick={handleSaveSnapshot}
                >
                  <Camera size={14} />
                  <span>{t('history.save')}</span>
                </button>
              </div>

              <div style={{ marginBottom: 12 }}>
                <div className="range-pills">
                  {['1M', '6M', '1Y', 'ALL'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`range-pill ${chartRange === r ? 'active' : ''}`}
                      onClick={() => setChartRange(r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <NetWorthChart
                points={chartPoints}
                currency={currency}
                privacyMode={privacyMode}
                lang={language}
                emptyText={t('chart.empty')}
                todayLabel={t('chart.today')}
                estimatedLabel={t('chart.estimated')}
                historyNote={t('chart.historyNote')}
              />
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">{t('history.savedTitle')}</h2>
                <span className="card-subtitle">
                  {t('history.totalCount', { count: snapshots.length })}
                </span>
              </div>

              {sortedSnapshots.length === 0 ? (
                <div className="empty-state" style={{ padding: '20px 10px' }}>
                  <p>{t('history.empty')}</p>
                </div>
              ) : (
                <div className="snapshot-list">
                  {[...sortedSnapshots].reverse().map((snap, revIdx, arr) => {
                    const prev = arr[revIdx + 1];
                    const curVal = convertCurrency(
                      snap.totalVnd,
                      'VND',
                      currency,
                      usdToVnd
                    );
                    const prevVal = prev
                      ? convertCurrency(prev.totalVnd, 'VND', currency, usdToVnd)
                      : null;
                    const diff = prevVal !== null ? curVal - prevVal : null;
                    return (
                      <div key={snap.id} className="snapshot-row">
                        <div>
                          <div className="snapshot-date">
                            {formatFullDate(snap.date, language)}
                          </div>
                          <div className="snapshot-note">
                            {snap.note || t('history.manualNote')}
                          </div>
                        </div>
                        <div className="snapshot-right">
                          <div>
                            <div className="snapshot-value tabular">
                              {formatMoney(curVal, currency, {
                                masked: privacyMode,
                              })}
                            </div>
                            {diff !== null && !privacyMode && (
                              <div
                                className={`snapshot-delta tabular ${
                                  diff >= 0 ? 'positive-text' : 'negative-text'
                                }`}
                              >
                                {diff >= 0 ? '+' : ''}
                                {formatMoney(diff, currency)}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 32, height: 32 }}
                            onClick={() => handleDeleteSnapshot(snap.id)}
                            aria-label={t('history.deleteAria')}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'assistant' && (
          <AssistantChat
            apiKey={geminiApiKey}
            assets={assets}
            snapshots={snapshots}
            currency={currency}
            usdToVnd={usdToVnd}
            privacyMode={privacyMode}
            onOpenSettings={() => setActiveTab('settings')}
            t={t}
          />
        )}

        {activeTab === 'settings' && (
          <div className="view-stack">
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">{t('settings.preferences')}</h2>
              </div>
              <div className="settings-group">
                <div className="setting-row">
                  <div>
                    <div className="setting-label">{t('settings.language')}</div>
                    <div className="setting-desc">{t('settings.languageDesc')}</div>
                  </div>
                  <div className="segmented">
                    {LANGUAGES.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={language === opt.id ? 'active' : ''}
                        onClick={() => updateSetting({ language: opt.id })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="setting-row">
                  <div>
                    <div className="setting-label">
                      {t('settings.displayCurrency')}
                    </div>
                    <div className="setting-desc">
                      {t('settings.displayCurrencyDesc')}
                    </div>
                  </div>
                  <div className="segmented">
                    {['VND', 'USD'].map((cur) => (
                      <button
                        key={cur}
                        type="button"
                        className={currency === cur ? 'active' : ''}
                        onClick={() => updateSetting({ currency: cur })}
                      >
                        {cur}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="setting-row">
                  <div>
                    <div className="setting-label">{t('settings.fxRate')}</div>
                    <div className="setting-desc">{t('settings.fxRateDesc')}</div>
                  </div>
                  <input
                    className="input-inline tabular"
                    type="number"
                    value={usdToVnd}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val) && val > 0) {
                        updateSetting({ usdToVnd: val });
                      }
                    }}
                    aria-label={t('settings.fxRateAria')}
                  />
                </div>

                <div className="setting-row">
                  <div>
                    <div className="setting-label">
                      {t('settings.autoWeeklySnapshot')}
                    </div>
                    <div className="setting-desc">
                      {t('settings.autoWeeklySnapshotDesc')}
                    </div>
                  </div>
                  <div className="segmented">
                    {[
                      { value: true, label: t('settings.on') },
                      { value: false, label: t('settings.off') },
                    ].map((opt) => (
                      <button
                        key={String(opt.value)}
                        type="button"
                        className={
                          (settings.autoWeeklySnapshot !== false) === opt.value
                            ? 'active'
                            : ''
                        }
                        onClick={() =>
                          updateSetting({ autoWeeklySnapshot: opt.value })
                        }
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="setting-row">
                  <div>
                    <div className="setting-label">{t('settings.appearance')}</div>
                    <div className="setting-desc">
                      {t('settings.appearanceDesc')}
                    </div>
                  </div>
                  <div className="segmented">
                    {[
                      { id: 'system', label: t('settings.themeAuto') },
                      { id: 'light', label: t('settings.themeLight') },
                      { id: 'dark', label: t('settings.themeDark') },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={settings.theme === opt.id ? 'active' : ''}
                        onClick={() => updateSetting({ theme: opt.id })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('settings.aiTitle')}</h2>
                  <div className="card-subtitle">{t('settings.aiDescription')}</div>
                </div>
                <KeyRound size={18} color="var(--accent)" />
              </div>
              <p className="setting-desc" style={{ lineHeight: 1.5, marginBottom: 12 }}>
                {t('settings.aiPrivacy')}
              </p>
              <p className="setting-desc" style={{ lineHeight: 1.5, marginBottom: 12 }}>
                {t('settings.aiFreeTier')}
              </p>
              <div className="setting-row">
                <div>
                  <div className="setting-label">
                    {geminiApiKey ? t('settings.aiConfigured') : t('settings.aiMissing')}
                  </div>
                  {geminiStorageError && (
                    <div className="assistant-error" role="alert">
                      {t('ai.storageError')}
                    </div>
                  )}
                </div>
                {geminiApiKey && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ padding: '8px 12px', fontSize: 13 }}
                    onClick={handleClearGeminiApiKey}
                  >
                    <Trash2 size={14} />
                    <span>{t('settings.aiRemoveKey')}</span>
                  </button>
                )}
              </div>
              <div className="btn-row" style={{ marginTop: 12 }}>
                <input
                  className="input-inline"
                  style={{ flex: '1 1 260px', minWidth: 0 }}
                  type="password"
                  autoComplete="new-password"
                  value={geminiApiKeyDraft}
                  onChange={(event) => setGeminiApiKeyDraft(event.target.value)}
                  placeholder={t('settings.aiKeyPlaceholder')}
                  aria-label={t('settings.aiKeyPlaceholder')}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveGeminiApiKey}
                  disabled={!geminiApiKeyDraft.trim()}
                >
                  {t('settings.aiSaveKey')}
                </button>
                <a
                  className="btn btn-secondary"
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                >
                  <span>{t('settings.aiGetKey')}</span>
                </a>
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">{t('settings.walletsTitle')}</h2>
              </div>
              <div className="setting-row">
                <div>
                  <div className="setting-label">
                    {wallets.length > 0
                      ? `${t('wallet.connectedTitle')} (${wallets.length})`
                      : t('wallet.openButton')}
                  </div>
                  <div className="setting-desc">{t('settings.walletsDesc')}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '8px 12px', fontSize: 13 }}
                  onClick={() => setWalletModalOpen(true)}
                >
                  <Link2 size={14} />
                  <span>{t('settings.manageWallets')}</span>
                </button>
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">{t('settings.privacyTitle')}</h2>
              </div>
              <div className="setting-row">
                <div>
                  <div className="setting-label">{t('settings.pinTitle')}</div>
                  <div className="setting-desc">
                    {settings.pin
                      ? t('settings.pinEnabledDesc')
                      : t('settings.pinDisabledDesc')}
                  </div>
                </div>
                {settings.pin ? (
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ padding: '8px 12px', fontSize: 13 }}
                    onClick={() => {
                      updateSetting({ pin: '' });
                      showToast(t('toast.pinDisabled'));
                    }}
                  >
                    <Lock size={14} />
                    <span>{t('settings.disable')}</span>
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="input-inline tabular"
                      style={{ width: 78, textAlign: 'center' }}
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="••••"
                      value={pinDraft}
                      onChange={(e) =>
                        setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      aria-label={t('settings.pinAria')}
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: '8px 12px', fontSize: 13 }}
                      onClick={handleSavePin}
                    >
                      {t('settings.set')}
                    </button>
                  </div>
                )}
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">{t('settings.dataTitle')}</h2>
              </div>
              <p
                style={{
                  fontSize: 13,
                  color: 'var(--text-secondary)',
                  margin: '0 0 12px',
                  lineHeight: 1.5,
                }}
              >
                {t('settings.dataDesc')}
              </p>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleExportJson}
                >
                  <Download size={15} />
                  <span>{t('settings.exportJson')}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>{t('settings.importJson')}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  style={{ display: 'none' }}
                  onChange={handleImportJson}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleLoadDemo}
                >
                  <RotateCcw size={15} />
                  <span>{t('settings.loadSample')}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleStartFresh}
                >
                  <Trash2 size={15} />
                  <span>{t('settings.clearAll')}</span>
                </button>
              </div>
            </section>

            <section className="card">
              <div className="card-header" style={{ marginBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Smartphone size={18} color="var(--accent)" />
                  <h2 className="card-title">{t('settings.installTitle')}</h2>
                </div>
              </div>
              <ol className="install-steps">
                <li>{t('settings.installStep1')}</li>
                <li>{t('settings.installStep2')}</li>
                <li>{t('settings.installStep3')}</li>
                <li>{t('settings.installStep4')}</li>
              </ol>
            </section>
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="bottom-nav" aria-label="Bottom navigation">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`tab-btn ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={21} strokeWidth={isActive ? 2.3 : 1.9} />
              <span>{t(tab.labelKey)}</span>
            </button>
          );
        })}
      </nav>

      {/* Add / Edit Asset Modal */}
      <AssetModal
        open={modalOpen}
        asset={editingAsset}
        defaultCategory={defaultModalCategory}
        displayCurrency={currency}
        usdToVnd={usdToVnd}
        stockFeeDefaults={settings.stockFeeDefaults}
        t={t}
        onSave={handleSaveAsset}
        onQuickUpdate={handleQuickUpdateAsset}
        onDelete={handleDeleteAsset}
        onClose={() => setModalOpen(false)}
      />

      {/* Connect / Track Crypto Wallet Modal */}
      <WalletModal
        open={walletModalOpen}
        wallets={wallets}
        okxProxyUrl={settings.okxProxyUrl}
        okxProxyToken={settings.okxProxyToken}
        okxLastSyncedAt={settings.okxLastSyncedAt}
        t={t}
        onSyncAddress={handleSyncWallet}
        onRemoveWallet={handleRemoveWallet}
        onSyncOkxExchange={handleSyncOkxExchange}
        onDisconnectOkxExchange={handleDisconnectOkxExchange}
        onClose={() => setWalletModalOpen(false)}
      />

      {/* Live Price Update Summary Modal */}
      <PriceUpdateModal
        open={Boolean(priceUpdateReport)}
        report={priceUpdateReport}
        t={t}
        onClose={() => setPriceUpdateReport(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || t('confirm.deleteAssetConfirm')}
        cancelLabel={t('confirm.cancel')}
        danger={Boolean(confirmState?.danger)}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => setConfirmState(null)}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
