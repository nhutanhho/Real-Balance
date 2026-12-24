import { fetchLiveCryptoPrices } from './storage';

const RPC_TIMEOUT_MS = 9000;

export const EVM_CHAINS = [
  {
    id: 'ethereum',
    name: 'Ethereum',
    shortName: 'ETH',
    symbol: 'ETH',
    coinName: 'Ethereum',
    rpc: 'https://ethereum-rpc.publicnode.com',
    tokens: [
      { symbol: 'USDT', name: 'Tether USD', address: '0xdac17f958d2ee523a2206206994597c13d831ec7', decimals: 6 },
      { symbol: 'USDC', name: 'USD Coin', address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', decimals: 6 },
      { symbol: 'WBTC', name: 'Wrapped Bitcoin', address: '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599', decimals: 8, priceSymbol: 'BTC' },
    ],
  },
  {
    id: 'bsc',
    name: 'BNB Smart Chain',
    shortName: 'BSC',
    symbol: 'BNB',
    coinName: 'BNB',
    rpc: 'https://bsc-rpc.publicnode.com',
    tokens: [
      { symbol: 'USDT', name: 'Tether USD', address: '0x55d398326f99059ff775485246999027b3197955', decimals: 18 },
      { symbol: 'USDC', name: 'USD Coin', address: '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d', decimals: 18 },
    ],
  },
  {
    id: 'arbitrum',
    name: 'Arbitrum',
    shortName: 'ARB',
    symbol: 'ETH',
    coinName: 'Ethereum',
    rpc: 'https://arbitrum-one-rpc.publicnode.com',
    tokens: [
      { symbol: 'USDT', name: 'Tether USD', address: '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9', decimals: 6 },
      { symbol: 'USDC', name: 'USD Coin', address: '0xaf88d065e77c8cc2239327c5edb3a432268e5831', decimals: 6 },
    ],
  },
  {
    id: 'base',
    name: 'Base',
    shortName: 'BASE',
    symbol: 'ETH',
    coinName: 'Ethereum',
    rpc: 'https://base-rpc.publicnode.com',
    tokens: [
      { symbol: 'USDC', name: 'USD Coin', address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', decimals: 6 },
    ],
  },
  {
    id: 'polygon',
    name: 'Polygon',
    shortName: 'POL',
    symbol: 'POL',
    coinName: 'Polygon',
    rpc: 'https://polygon-rpc.publicnode.com',
    tokens: [
      { symbol: 'USDT', name: 'Tether USD', address: '0xc2132d05d31c914a87c6611c10748aeb04b58e8f', decimals: 6 },
      { symbol: 'USDC', name: 'USD Coin', address: '0x3c499c542cef5e3811e1192ce70d8cc03d5c3359', decimals: 6 },
    ],
  },
  {
    id: 'optimism',
    name: 'Optimism',
    shortName: 'OP',
    symbol: 'ETH',
    coinName: 'Ethereum',
    rpc: 'https://optimism-rpc.publicnode.com',
    tokens: [
      { symbol: 'USDT', name: 'Tether USD', address: '0x94b008aa00579c1307b0ef2c499ad98a8ce58e58', decimals: 6 },
      { symbol: 'USDC', name: 'USD Coin', address: '0x0b2c639c533813f4aa9d7837caf62653d097ff85', decimals: 6 },
    ],
  },
  {
    id: 'avalanche',
    name: 'Avalanche',
    shortName: 'AVAX',
    symbol: 'AVAX',
    coinName: 'Avalanche',
    rpc: 'https://avalanche-c-chain-rpc.publicnode.com',
    tokens: [
      { symbol: 'USDT', name: 'Tether USD', address: '0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7', decimals: 6 },
      { symbol: 'USDC', name: 'USD Coin', address: '0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e', decimals: 6 },
    ],
  },
];

export function isValidEvmAddress(address) {
  return /^0x[a-fA-F0-9]{40}$/.test((address || '').trim());
}

export function shortenAddress(address) {
  const clean = (address || '').trim();
  if (clean.length < 12) return clean;
  return `${clean.slice(0, 6)}…${clean.slice(-4)}`;
}

export function detectWalletProvider() {
  if (typeof window === 'undefined') return null;
  if (window.okxwallet && typeof window.okxwallet.request === 'function') {
    return { name: 'OKX Wallet', provider: window.okxwallet, isOkx: true };
  }
  if (window.ethereum && typeof window.ethereum.request === 'function') {
    const isOkx = Boolean(window.ethereum.isOkxWallet);
    return {
      name: isOkx ? 'OKX Wallet' : 'Web3 Wallet',
      provider: window.ethereum,
      isOkx,
    };
  }
  return null;
}

export function isMobileDevice() {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
}

export function getOkxDappDeepLink(targetUrl) {
  const url = targetUrl || (typeof window !== 'undefined' ? window.location.href : '');
  const inner = `okx://wallet/dapp/url?dappUrl=${encodeURIComponent(url)}`;
  return `https://www.okx.com/download?deeplink=${encodeURIComponent(inner)}`;
}

export async function connectEvmWallet() {
  const detected = detectWalletProvider();
  if (!detected) {
    throw new Error('NO_PROVIDER');
  }
  const accounts = await detected.provider.request({
    method: 'eth_requestAccounts',
  });
  const address = accounts?.[0];
  if (!isValidEvmAddress(address)) {
    throw new Error('NO_ACCOUNT');
  }
  return {
    address: address.toLowerCase(),
    providerName: detected.name,
  };
}

async function rpcCall(rpcUrl, method, params) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RPC_TIMEOUT_MS);
  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error.message || 'RPC error');
    return data.result;
  } finally {
    clearTimeout(timer);
  }
}

function hexToFloat(hex, decimals = 18) {
  if (!hex || hex === '0x') return 0;
  try {
    const raw = BigInt(hex);
    if (raw === 0n) return 0;
    const base = 10n ** BigInt(decimals);
    const whole = raw / base;
    const frac = raw % base;
    const fracStr = frac.toString().padStart(decimals, '0').slice(0, 8);
    return Number(`${whole.toString()}.${fracStr}`);
  } catch {
    return 0;
  }
}

function encodeBalanceOf(address) {
  const stripped = address.toLowerCase().replace(/^0x/, '');
  return `0x70a08231${stripped.padStart(64, '0')}`;
}

export async function fetchWalletHoldings(address, walletLabel = 'OKX Wallet') {
  const cleanAddress = (address || '').trim().toLowerCase();
  if (!isValidEvmAddress(cleanAddress)) {
    throw new Error('INVALID_ADDRESS');
  }

  const tasks = [];
  for (const chain of EVM_CHAINS) {
    tasks.push(
      rpcCall(chain.rpc, 'eth_getBalance', [cleanAddress, 'latest']).then(
        (hex) => ({
          chain,
          symbol: chain.symbol,
          priceSymbol: chain.symbol,
          name: `${chain.coinName} (${chain.shortName})`,
          quantity: hexToFloat(hex, 18),
          isNative: true,
        })
      )
    );

    const data = encodeBalanceOf(cleanAddress);
    for (const token of chain.tokens) {
      tasks.push(
        rpcCall(chain.rpc, 'eth_call', [{ to: token.address, data }, 'latest']).then(
          (hex) => ({
            chain,
            symbol: token.symbol,
            priceSymbol: token.priceSymbol || token.symbol,
            name: `${token.name} (${chain.shortName})`,
            quantity: hexToFloat(hex, token.decimals),
            isNative: false,
          })
        )
      );
    }
  }

  const results = await Promise.allSettled(tasks);
  const nonZero = [];
  let succeededCalls = 0;

  for (const r of results) {
    if (r.status === 'fulfilled') {
      succeededCalls += 1;
      const item = r.value;
      // Ignore microscopic dust
      const minThreshold = item.symbol === 'USDT' || item.symbol === 'USDC' ? 0.01 : 0.0001;
      if (item.quantity >= minThreshold) {
        nonZero.push(item);
      }
    }
  }

  if (succeededCalls === 0) {
    throw new Error('NETWORK_ERROR');
  }

  // Fetch live USD prices for discovered symbols
  const symbols = [...new Set(nonZero.map((x) => x.priceSymbol))];
  let priceMap = {};
  if (symbols.length > 0) {
    try {
      priceMap = await fetchLiveCryptoPrices(symbols);
    } catch {
      // Fallback: stablecoins stay $1, others 0 until user refreshes
    }
  }

  const now = new Date().toISOString();
  const holdings = nonZero.map((item) => {
    const quote = priceMap[item.priceSymbol];
    let unitPrice = 0;
    if (quote && typeof quote.usd === 'number') {
      unitPrice = quote.usd;
    } else if (item.symbol === 'USDT' || item.symbol === 'USDC') {
      unitPrice = 1;
    }

    return {
      id: `wallet_${cleanAddress.slice(2, 10)}_${item.chain.id}_${item.symbol.toLowerCase()}`,
      category: 'crypto',
      name: item.name,
      symbol: item.symbol,
      institution: `${walletLabel} · ${shortenAddress(cleanAddress)}`,
      currency: 'USD',
      quantity: Number(item.quantity.toFixed(6)),
      unitPrice,
      note: item.chain.name,
      source: 'wallet',
      walletAddress: cleanAddress,
      chainId: item.chain.id,
      updatedAt: now,
    };
  });

  return {
    address: cleanAddress,
    holdings,
    syncedAt: now,
  };
}
