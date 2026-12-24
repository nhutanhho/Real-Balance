import { useState } from 'react';
import { ExternalLink, RefreshCw, ShieldCheck, Trash2, Wallet, X } from 'lucide-react';
import {
  connectEvmWallet,
  detectWalletProvider,
  EVM_CHAINS,
  getOkxDappDeepLink,
  isMobileDevice,
  isValidEvmAddress,
  shortenAddress,
} from '../lib/wallet';

export function WalletModal({
  open,
  wallets,
  t,
  onSyncAddress,
  onRemoveWallet,
  onClose,
}) {
  const [label, setLabel] = useState('OKX Wallet');
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const detected = detectWalletProvider();
  const isMobile = isMobileDevice();
  const okxDeepLink = getOkxDappDeepLink();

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

          {!detected && isMobile ? (
            <a
              href={okxDeepLink}
              className="btn btn-primary"
              style={{ width: '100%', textDecoration: 'none' }}
            >
              <ExternalLink size={16} />
              <span>{t('wallet.openInOkxApp')}</span>
            </a>
          ) : (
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

          {!detected && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.45 }}>
              {t('wallet.safariHint')}
            </div>
          )}

          <div
            style={{
              borderTop: '1px solid var(--border)',
              paddingTop: 14,
            }}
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
                className="btn btn-secondary"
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
              {wallets.map((w) => (
                <div key={w.address} className="snapshot-row">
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
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
