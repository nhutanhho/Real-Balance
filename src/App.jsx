import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronRight,
  Clock,
  Download,
  Eye,
  EyeOff,
  Home,
  Lock,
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
import { CATEGORIES, CATEGORY_MAP } from './lib/constants';
import {
  convertCurrency,
  formatFullDate,
  formatMoney,
  formatNumber,
  formatSignedPercent,
  getAssetNativeValue,
  getAssetValueInCurrency,
  makeId,
} from './lib/format';
import {
  buildDemoState,
  buildEmptyState,
  computeTotalVnd,
  fetchLiveCryptoPrices,
  fetchLiveExchangeRate,
  loadState,
  saveState,
} from './lib/storage';
import { CategoryBadge } from './components/CategoryIcon';
import { DonutChart } from './components/DonutChart';
import { NetWorthChart } from './components/NetWorthChart';
import { AssetModal } from './components/AssetModal';
import { PinLock } from './components/PinLock';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'assets', label: 'Assets', icon: Wallet },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [activeTab, setActiveTab] = useState('overview');
  const [assetFilter, setAssetFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDonutCat, setActiveDonutCat] = useState(null);
  const [chartRange, setChartRange] = useState('6M');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [defaultModalCategory, setDefaultModalCategory] = useState('bank');

  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState('');
  const [unlocked, setUnlocked] = useState(() => {
    const initial = loadState();
    return !initial.settings.pin;
  });
  const [pinDraft, setPinDraft] = useState('');

  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  const { assets, snapshots, settings } = state;
  const currency = settings.currency;
  const usdToVnd = settings.usdToVnd;
  const privacyMode = settings.privacyMode;

  useEffect(() => {
    saveState(state);
  }, [state]);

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

  const categorySummary = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const items = assets.filter((a) => a.category === cat.id);
      const value = items.reduce(
        (sum, a) => sum + getAssetValueInCurrency(a, currency, usdToVnd),
        0
      );
      return {
        ...cat,
        count: items.length,
        value,
        pct: totalDisplay > 0 ? (value / totalDisplay) * 100 : 0,
      };
    });
  }, [assets, currency, usdToVnd, totalDisplay]);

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

  const chartPoints = useMemo(() => {
    const now = Date.now();
    const daysMap = { '1M': 30, '6M': 185, '1Y': 365, ALL: Infinity };
    const limitDays = daysMap[chartRange] ?? Infinity;

    const filtered = sortedSnapshots.filter((s) => {
      if (limitDays === Infinity) return true;
      return (now - new Date(s.date).getTime()) / (1000 * 60 * 60 * 24) <= limitDays;
    });

    const pts = filtered.map((s) => ({
      id: s.id,
      date: s.date,
      value: convertCurrency(s.totalVnd, 'VND', currency, usdToVnd),
    }));

    if (assets.length > 0 || pts.length > 0) {
      pts.push({
        id: 'current-live',
        date: new Date().toISOString(),
        label: 'Today',
        value: totalDisplay,
      });
    }
    return pts;
  }, [sortedSnapshots, chartRange, currency, usdToVnd, totalDisplay, assets.length]);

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
      items: filteredAssets
        .filter((a) => a.category === cat.id)
        .sort(
          (a, b) =>
            getAssetValueInCurrency(b, currency, usdToVnd) -
            getAssetValueInCurrency(a, currency, usdToVnd)
        ),
    })).filter((group) => group.items.length > 0);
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
    showToast(editingAsset ? 'Holding updated' : 'Holding added');
  }

  function handleDeleteAsset(id) {
    setState((prev) => ({
      ...prev,
      assets: prev.assets.filter((a) => a.id !== id),
    }));
    setModalOpen(false);
    showToast('Holding deleted');
  }

  function handleSaveSnapshot() {
    const snap = {
      id: makeId(),
      date: new Date().toISOString(),
      totalVnd,
      usdToVnd,
      note: `${assets.length} holding${assets.length === 1 ? '' : 's'}`,
    };
    setState((prev) => ({
      ...prev,
      snapshots: [...prev.snapshots, snap],
    }));
    showToast('Snapshot saved');
  }

  function handleDeleteSnapshot(id) {
    setState((prev) => ({
      ...prev,
      snapshots: prev.snapshots.filter((s) => s.id !== id),
    }));
    showToast('Snapshot removed');
  }

  function updateSetting(patch) {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }

  async function handleRefreshLivePrices() {
    if (refreshing) return;
    setRefreshing(true);
    let updatedCount = 0;
    let nextRate = usdToVnd;

    try {
      try {
        nextRate = await fetchLiveExchangeRate();
      } catch {
        // Keep existing FX rate if unreachable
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

      const nextAssets = assets.map((a) => {
        if (a.category === 'crypto' && a.symbol) {
          const sym = a.symbol.toUpperCase();
          const quote = cryptoMap[sym];
          if (quote) {
            const newPrice = a.currency === 'VND' ? quote.vnd : quote.usd;
            if (typeof newPrice === 'number' && newPrice > 0) {
              updatedCount += 1;
              return {
                ...a,
                unitPrice: newPrice,
                updatedAt: new Date().toISOString(),
              };
            }
          }
        }
        return a;
      });

      setState((prev) => ({
        ...prev,
        assets: nextAssets,
        settings: {
          ...prev.settings,
          usdToVnd: nextRate,
          lastRatesUpdatedAt: new Date().toISOString(),
        },
      }));

      const parts = [];
      if (nextRate !== usdToVnd) parts.push(`FX ${nextRate.toLocaleString('en-US')}`);
      if (updatedCount > 0) parts.push(`${updatedCount} crypto updated`);
      showToast(parts.length > 0 ? parts.join(' • ') : 'Prices are up to date');
    } catch {
      showToast('Offline — using saved prices');
    } finally {
      setRefreshing(false);
    }
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `real-balance-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exported');
  }

  function handleImportJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.assets)) {
          showToast('Invalid backup file');
          return;
        }
        setState({
          assets: parsed.assets,
          snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
          settings: {
            ...state.settings,
            ...(parsed.settings || {}),
            isDemo: false,
          },
        });
        showToast('Backup imported');
      } catch {
        showToast('Could not read JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function handleStartFresh() {
    setState((prev) => buildEmptyState(prev.settings));
    setActiveTab('assets');
    showToast('Cleared — ready for your real balances');
  }

  function handleLoadDemo() {
    setState(buildDemoState());
    showToast('Sample data loaded');
  }

  function handleSavePin() {
    const clean = pinDraft.replace(/\D/g, '');
    if (clean.length !== 4) {
      showToast('Enter exactly 4 digits');
      return;
    }
    updateSetting({ pin: clean });
    setPinDraft('');
    showToast('PIN lock enabled');
  }

  if (settings.pin && !unlocked) {
    return <PinLock expectedPin={settings.pin} onUnlock={() => setUnlocked(true)} />;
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
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="currency-pill"
              onClick={() =>
                updateSetting({ currency: currency === 'VND' ? 'USD' : 'VND' })
              }
              title="Switch display currency"
            >
              {currency}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => updateSetting({ privacyMode: !privacyMode })}
              aria-label={privacyMode ? 'Show balances' : 'Hide balances'}
              title={privacyMode ? 'Show balances' : 'Hide balances'}
            >
              {privacyMode ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button
              type="button"
              className="icon-btn primary"
              onClick={() =>
                openAddModal(assetFilter !== 'all' ? assetFilter : 'bank')
              }
              aria-label="Add holding"
              title="Add holding"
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
                <span>Viewing sample portfolio data.</span>
                <div className="demo-banner-actions">
                  <button
                    type="button"
                    className="link-btn"
                    onClick={handleStartFresh}
                  >
                    Start fresh
                  </button>
                </div>
              </div>
            )}

            {/* Net Worth Hero */}
            <section className="hero-card" aria-label="Total net worth">
              <div className="hero-top">
                <span className="hero-label">Total Net Worth</span>
                <span className="hero-meta tabular">
                  1 USD = {Math.round(usdToVnd).toLocaleString('en-US')} ₫
                </span>
              </div>

              <div className={`hero-amount tabular ${privacyMode ? 'masked' : ''}`}>
                {formatMoney(totalDisplay, currency, { masked: privacyMode })}
              </div>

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
                    {assets.length} holding{assets.length === 1 ? '' : 's'} tracked
                  </span>
                )}

                {deltaInfo && (
                  <span className="hero-meta">
                    vs {formatFullDate(deltaInfo.date)}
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
                  <span>Add asset</span>
                </button>
                <button
                  type="button"
                  className="hero-btn"
                  onClick={handleSaveSnapshot}
                >
                  <Camera size={15} />
                  <span>Snapshot</span>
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
                  <span>{refreshing ? 'Updating…' : 'Live prices'}</span>
                </button>
              </div>
            </section>

            {/* Allocation Breakdown */}
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Allocation</h2>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setAssetFilter('all');
                    setActiveTab('assets');
                  }}
                >
                  View all
                </button>
              </div>

              <div className="allocation-layout">
                <DonutChart
                  segments={categorySummary}
                  total={totalDisplay}
                  currency={currency}
                  privacyMode={privacyMode}
                  activeId={activeDonutCat}
                  onSelect={setActiveDonutCat}
                />

                <div className="category-list">
                  {categorySummary.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`category-row ${
                        activeDonutCat === cat.id ? 'highlighted' : ''
                      }`}
                      onMouseEnter={() => setActiveDonutCat(cat.id)}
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
                            {cat.count} item{cat.count === 1 ? '' : 's'}
                          </div>
                        </div>
                      </div>
                      <div className="category-right">
                        <div className="cat-value tabular">
                          {formatMoney(cat.value, currency, {
                            masked: privacyMode,
                          })}
                        </div>
                        <div className="cat-pct tabular">
                          {privacyMode ? '••%' : `${cat.pct.toFixed(1)}%`}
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
                <h2 className="card-title">Net Worth Trend</h2>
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
                placeholder="Search bank, stock, crypto, gold…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search assets"
              />
            </div>

            <div className="filter-chips" role="tablist" aria-label="Asset categories">
              <button
                type="button"
                className={`chip ${assetFilter === 'all' ? 'active' : ''}`}
                onClick={() => setAssetFilter('all')}
              >
                All ({assets.length})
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

            {groupedAssets.length === 0 ? (
              <div className="card empty-state">
                <Wallet size={28} color="var(--text-muted)" />
                <p>
                  {assets.length === 0
                    ? 'No holdings yet. Add your first bank account, cash wallet, stock, crypto, or gold.'
                    : 'No holdings match your current filter.'}
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    openAddModal(assetFilter !== 'all' ? assetFilter : 'bank')
                  }
                >
                  <Plus size={16} />
                  <span>Add Holding</span>
                </button>
              </div>
            ) : (
              groupedAssets.map((group) => {
                const groupTotal = group.items.reduce(
                  (sum, item) =>
                    sum + getAssetValueInCurrency(item, currency, usdToVnd),
                  0
                );
                return (
                  <section key={group.id} className="asset-group">
                    <div className="asset-group-header">
                      <span>{group.fullLabel}</span>
                      <span className="tabular">
                        {formatMoney(groupTotal, currency, {
                          masked: privacyMode,
                        })}
                      </span>
                    </div>

                    {group.items.map((item) => {
                      const valDisplay = getAssetValueInCurrency(
                        item,
                        currency,
                        usdToVnd
                      );
                      const nativeVal = getAssetNativeValue(item);
                      const detailParts = [];
                      if (item.category === 'bank' || item.category === 'cash') {
                        if (item.institution) detailParts.push(item.institution);
                        if (item.note) detailParts.push(item.note);
                      } else if (item.category === 'gold') {
                        detailParts.push(
                          `${formatNumber(item.quantity)} ${item.unit || 'chi'}`
                        );
                        if (item.institution) detailParts.push(item.institution);
                      } else {
                        detailParts.push(
                          `${formatNumber(item.quantity, 6)} ${item.symbol || 'units'}`
                        );
                        if (item.institution) detailParts.push(item.institution);
                      }

                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="asset-card"
                          onClick={() => openEditModal(item)}
                        >
                          <div className="asset-card-left">
                            <CategoryBadge category={item.category} />
                            <div className="asset-card-body">
                              <div className="asset-name">{item.name}</div>
                              <div className="asset-detail">
                                {detailParts.join(' • ') || CATEGORY_MAP[item.category]?.label}
                              </div>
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
                              <div className="asset-value tabular">
                                {formatMoney(valDisplay, currency, {
                                  masked: privacyMode,
                                })}
                              </div>
                              {item.currency !== currency && !privacyMode && (
                                <div className="asset-native tabular">
                                  {formatMoney(nativeVal, item.currency)}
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
                  <h2 className="card-title">Net Worth History</h2>
                  <div className="card-subtitle">
                    Tap Snapshot whenever you update your balances
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '8px 12px', fontSize: 13 }}
                  onClick={handleSaveSnapshot}
                >
                  <Camera size={14} />
                  <span>Save</span>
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
              />
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Saved Snapshots</h2>
                <span className="card-subtitle">{snapshots.length} total</span>
              </div>

              {sortedSnapshots.length === 0 ? (
                <div className="empty-state" style={{ padding: '20px 10px' }}>
                  <p>No snapshots saved yet.</p>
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
                            {formatFullDate(snap.date)}
                          </div>
                          <div className="snapshot-note">
                            {snap.note || 'Manual snapshot'}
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
                            aria-label="Delete snapshot"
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

        {activeTab === 'settings' && (
          <div className="view-stack">
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Preferences</h2>
              </div>
              <div className="settings-group">
                <div className="setting-row">
                  <div>
                    <div className="setting-label">Display Currency</div>
                    <div className="setting-desc">
                      Totals convert using your USD/VND rate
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
                    <div className="setting-label">USD → VND Rate</div>
                    <div className="setting-desc">
                      Editable anytime or refresh live
                    </div>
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
                    aria-label="USD to VND exchange rate"
                  />
                </div>

                <div className="setting-row">
                  <div>
                    <div className="setting-label">Appearance</div>
                    <div className="setting-desc">Light, dark, or match phone</div>
                  </div>
                  <div className="segmented">
                    {[
                      { id: 'system', label: 'Auto' },
                      { id: 'light', label: 'Light' },
                      { id: 'dark', label: 'Dark' },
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
                <h2 className="card-title">Privacy & Lock</h2>
              </div>
              <div className="setting-row">
                <div>
                  <div className="setting-label">4-Digit PIN Lock</div>
                  <div className="setting-desc">
                    {settings.pin
                      ? 'Enabled — required when reopening app'
                      : 'Optional passcode for checking in public'}
                  </div>
                </div>
                {settings.pin ? (
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ padding: '8px 12px', fontSize: 13 }}
                    onClick={() => {
                      updateSetting({ pin: '' });
                      showToast('PIN lock removed');
                    }}
                  >
                    <Lock size={14} />
                    <span>Disable</span>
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
                      aria-label="New 4-digit PIN"
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: '8px 12px', fontSize: 13 }}
                      onClick={handleSavePin}
                    >
                      Set
                    </button>
                  </div>
                )}
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Data & Backup</h2>
              </div>
              <p
                style={{
                  fontSize: 13,
                  color: 'var(--text-secondary)',
                  margin: '0 0 12px',
                  lineHeight: 1.5,
                }}
              >
                All data stays privately on your device in local storage. Export
                a JSON backup periodically so you never lose your history.
              </p>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleExportJson}
                >
                  <Download size={15} />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>Import JSON</span>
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
                  <span>Load Sample</span>
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleStartFresh}
                >
                  <Trash2 size={15} />
                  <span>Clear All</span>
                </button>
              </div>
            </section>

            <section className="card">
              <div className="card-header" style={{ marginBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Smartphone size={18} color="var(--accent)" />
                  <h2 className="card-title">Install on iPhone</h2>
                </div>
              </div>
              <ol className="install-steps">
                <li>Open your deployed Real Balance link in <strong>Safari</strong>.</li>
                <li>Tap the <strong>Share</strong> icon at the bottom of Safari.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> — it launches full-screen like a native app.</li>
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
              <span>{tab.label}</span>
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
        onSave={handleSaveAsset}
        onDelete={handleDeleteAsset}
        onClose={() => setModalOpen(false)}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
