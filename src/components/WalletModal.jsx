import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  connectEvmWallet,
  detectWalletProvider,
  EVM_CHAINS,
  getOkxDappDeepLink,
  isMobileDevice,
  isValidEvmAddress,
  shortenAddress,
} from '../lib/wallet';
import { normalizeProxyUrl } from '../lib/okxExchange';

export function WalletModal({
  open,
  wallets,
  okxProxyUrl = '',
  okxProxyToken = '',
  okxLastSyncedAt = null,
  t,
  onSyncAddress,
  onRemoveWallet,
  onSyncOkxExchange,
  onDisconnectOkxExchange,
  onClose,
}) {
  const [mode, setMode] = useState('web3');
  const [label, setLabel] = useState('OKX Wallet');
  const [address, setAddress] = useState('');
  const [proxyUrl, setProxyUrl] = useState(okxProxyUrl);
  const [proxyToken, setProxyToken] = useState(okxProxyToken);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setProxyUrl(okxProxyUrl || '');
    setProxyToken(okxProxyToken || '');
  }, [open, okxProxyUrl, okxProxyToken]);

  if (!open) return null;

  const detected = detectWalletProvider();
  const isMobile = isMobileDevice();
  const okxDeepLink = getOkxDappDeepLink();
  const hasOkxConnected = Boolean(okxProxyUrl);

  function buildPwaSyncLink(wallet) {
    const base = window.location.href.split('?')[0].split('#')[0];
    const params = new URLSearchParams({
      trackWallet: wallet.address,
      label: wallet.label || 'OKX Wallet',
    });
    return `${base}?${params.toString()}`;
  }

  async function copyText(text, key) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2000);
  }

  async function handleConnectDirect() {
    setError('');
    setBusy(true);
    try {
      const { address: connectedAddress, providerName } = await connectEvmWallet();
      await onSyncAddress(connectedAddress, label.trim() || providerName, 'connected');
      setAddress('');
    } catch (err) {
      if (err?.message === 'NO_PROVIDER') {
        setError(t('wallet.errorNoProvider'));
      } else if (err?.code === 4001) {
        setError(t('wallet.errorRejected'));
      } else if (err?.message === 'NETWORK_ERROR') {
        setError(t('wallet.errorNetwork'));
      } else {
        setError(t('wallet.errorGeneric'));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTrackAddress(e) {
    e.preventDefault();
    setError('');
    const clean = address.trim();
    if (!isValidEvmAddress(clean)) {
      setError(t('wallet.errorInvalidAddress'));
      return;
    }
    setBusy(true);
    try {
      await onSyncAddress(clean.toLowerCase(), label.trim() || 'OKX Wallet', 'watch');
      setAddress('');
    } catch (err) {
      if (err?.message === 'NETWORK_ERROR') {
        setError(t('wallet.errorNetwork'));
      } else {
        setError(t('wallet.errorGeneric'));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleResync(wallet) {
    setError('');
    setBusy(true);
    try {
      await onSyncAddress(wallet.address, wallet.label, wallet.mode || 'watch');
    } catch {
      setError(t('wallet.errorNetwork'));
    } finally {
      setBusy(false);
    }
  }

  async function handleOkxSubmit(e) {
    e.preventDefault();
    setError('');
    const clean = normalizeProxyUrl(proxyUrl);
    if (!clean || !/^https?:\/\//i.test(clean)) {
      setError(t('okx.errorInvalidUrl'));
      return;
    }
    setBusy(true);
    try {
      await onSyncOkxExchange(clean, proxyToken.trim());
    } catch (err) {
      if (err?.message === 'UNAUTHORIZED') {
        setError(t('okx.errorUnauthorized'));
      } else if (err?.message === 'INVALID_URL') {
        setError(t('okx.errorInvalidUrl'));
      } else {
        setError(err?.message || t('okx.errorGeneric'));
      }
    } finally {
      setBusy(false);
    }
  }

  const preferPastePrimary = !detected && isMobile;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="sheet-handle" />
        <div className="modal-header">
          <h2 id="wallet-modal-title" className="modal-title">
            {t('wallet.modalTitle')}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={t('modal.closeAria')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Mode Switcher: Web3 Wallet vs OKX Exchange */}
        <div
          className="segmented"
          style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', marginBottom: 14 }}
        >
          <button
            type="button"
            className={mode === 'web3' ? 'active' : ''}
            onClick={() => {
              setMode('web3');
              setError('');
            }}
          >
            {t('okx.tabWeb3')}
          </button>
          <button
            type="button"
            className={mode === 'okx' ? 'active' : ''}
            onClick={() => {
              setMode('okx');
              setError('');
            }}
          >
            {t('okx.tabExchange')}
          </button>
        </div>

        {mode === 'web3' ? (
          <div className="form-grid">
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 9,
                padding: '10px 12px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--accent-soft)',
                fontSize: 12,
                lineHeight: 1.45,
                color: 'var(--text-primary)',
              }}
            >
              <ShieldCheck
                size={16}
                color="var(--accent)"
                style={{ flexShrink: 0, marginTop: 1 }}
              />
              <span>{t('wallet.readOnlyNote')}</span>
            </div>

            {!preferPastePrimary && (
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={handleConnectDirect}
                disabled={busy}
              >
                <Wallet size={16} />
                <span>
                  {detected
                    ? t('wallet.connectDetected', { name: detected.name })
                    : t('wallet.connectOkx')}
                </span>
              </button>
            )}

            {preferPastePrimary && (
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                {t('wallet.safariHint')}
              </div>
            )}

            <div
              style={
                preferPastePrimary
                  ? undefined
                  : { borderTop: '1px solid var(--border)', paddingTop: 14 }
              }
            >
              <form className="form-grid" onSubmit={handleTrackAddress}>
                <div className="field">
                  <label htmlFor="wallet-label">{t('wallet.labelField')}</label>
                  <input
                    id="wallet-label"
                    type="text"
                    placeholder="OKX Wallet"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="wallet-address">{t('wallet.addressField')}</label>
                  <input
                    id="wallet-address"
                    type="text"
                    placeholder="0x..."
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck="false"
                    style={{ fontFamily: 'ui-monospace, SFMono-Regular, monospace', fontSize: 13 }}
                  />
                </div>

                <button
                  type="submit"
                  className={preferPastePrimary ? 'btn btn-primary' : 'btn btn-secondary'}
                  disabled={busy}
                  style={{ width: '100%' }}
                >
                  <RefreshCw
                    size={15}
                    style={busy ? { animation: 'spin 0.9s linear infinite' } : undefined}
                  />
                  <span>{busy ? t('wallet.syncing') : t('wallet.trackButton')}</span>
                </button>
              </form>
            </div>

            {preferPastePrimary && (
              <a
                href={okxDeepLink}
                className="btn btn-secondary"
                style={{ width: '100%', textDecoration: 'none' }}
              >
                <ExternalLink size={15} />
                <span>{t('wallet.openInOkxApp')}</span>
              </a>
            )}

            <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.45 }}>
              {t('wallet.supportedChains', {
                chains: EVM_CHAINS.map((c) => c.shortName).join(', '),
              })}
            </div>

            {error && (
              <div style={{ color: 'var(--negative)', fontSize: 13, fontWeight: 500 }}>
                {error}
              </div>
            )}

            {wallets.length > 0 && (
              <div
                style={{
                  borderTop: '1px solid var(--border)',
                  paddingTop: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  {t('wallet.connectedTitle')} ({wallets.length})
                </div>

                {detected && isMobile && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                    {t('wallet.isolatedNote')}
                  </div>
                )}

                {wallets.map((w) => {
                  const addrKey = `addr_${w.address}`;
                  const linkKey = `link_${w.address}`;
                  return (
                    <div
                      key={w.address}
                      className="snapshot-row"
                      style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div className="snapshot-date">{w.label}</div>
                          <div
                            className="snapshot-note"
                            style={{ fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
                          >
                            {shortenAddress(w.address)}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 32, height: 32 }}
                            onClick={() => handleResync(w)}
                            disabled={busy}
                            aria-label={t('wallet.resyncAria')}
                            title={t('wallet.resyncAria')}
                          >
                            <RefreshCw size={14} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 32, height: 32 }}
                            onClick={() => onRemoveWallet(w.address)}
                            disabled={busy}
                            aria-label={t('wallet.removeAria')}
                            title={t('wallet.removeAria')}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '6px 10px', fontSize: 12, borderRadius: 8 }}
                          onClick={() => copyText(w.address, addrKey)}
                        >
                          {copiedKey === addrKey ? <Check size={13} /> : <Copy size={13} />}
                          <span>
                            {copiedKey === addrKey
                              ? t('wallet.copiedAddress')
                              : t('wallet.copyAddress')}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '6px 10px', fontSize: 12, borderRadius: 8 }}
                          onClick={() => copyText(buildPwaSyncLink(w), linkKey)}
                        >
                          {copiedKey === linkKey ? <Check size={13} /> : <Link2 size={13} />}
                          <span>
                            {copiedKey === linkKey
                              ? t('wallet.copiedLink')
                              : t('wallet.copyPwaLink')}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="form-grid">
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 9,
                padding: '10px 12px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--accent-soft)',
                fontSize: 12,
                lineHeight: 1.45,
                color: 'var(--text-primary)',
              }}
            >
              <ShieldCheck
                size={16}
                color="var(--accent)"
                style={{ flexShrink: 0, marginTop: 1 }}
              />
              <span>{t('okx.securityNote')}</span>
            </div>

            <form className="form-grid" onSubmit={handleOkxSubmit}>
              <div className="field">
                <label htmlFor="okx-proxy-url">{t('okx.workerUrlLabel')}</label>
                <input
                  id="okx-proxy-url"
                  type="url"
                  placeholder="https://real-balance-okx-proxy.you.workers.dev"
                  value={proxyUrl}
                  onChange={(e) => setProxyUrl(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  style={{ fontSize: 13 }}
                />
              </div>

              <div className="field">
                <label htmlFor="okx-proxy-token">{t('okx.tokenLabel')}</label>
                <input
                  id="okx-proxy-token"
                  type="password"
                  placeholder={t('okx.tokenPlaceholder')}
                  value={proxyToken}
                  onChange={(e) => setProxyToken(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  style={{ fontSize: 13 }}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy}
                style={{ width: '100%' }}
              >
                <RefreshCw
                  size={15}
                  style={busy ? { animation: 'spin 0.9s linear infinite' } : undefined}
                />
                <span>{busy ? t('okx.syncing') : t('okx.syncButton')}</span>
              </button>
            </form>

            {error && (
              <div style={{ color: 'var(--negative)', fontSize: 13, fontWeight: 500 }}>
                {error}
              </div>
            )}

            {hasOkxConnected && (
              <div className="snapshot-row">
                <div style={{ minWidth: 0 }}>
                  <div className="snapshot-date">{t('okx.connectedLabel')}</div>
                  <div className="snapshot-note">
                    {okxLastSyncedAt
                      ? new Date(okxLastSyncedAt).toLocaleString()
                      : okxProxyUrl}
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 32, height: 32 }}
                  onClick={onDisconnectOkxExchange}
                  disabled={busy}
                  aria-label={t('okx.disconnectAria')}
                  title={t('okx.disconnectAria')}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )}

            <a
              href="https://github.com/nhutanhho/Real-Balance/tree/main/cloudflare-worker/okx-proxy"
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary"
              style={{ width: '100%', textDecoration: 'none', fontSize: 13 }}
            >
              <ExternalLink size={14} />
              <span>{t('okx.setupGuide')}</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
