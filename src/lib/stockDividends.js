const TCBS_EVENTS_URL =
  'https://apipubaws.tcbs.com.vn/tcanalysis/v1/ticker';
const VNDIRECT_EVENTS_URL = 'https://api-finfo.vndirect.com.vn/v4/events';

function normalizeText(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function toDateKey(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

function parsePercentage(text) {
  const match = text.match(
    /(?:ty le[^.]{0,40}?|phan phoi[^.]{0,30}?)(\d+(?:[.,]\d+)?)\s*%/
  );
  if (!match) return null;
  const percentage = Number(match[1].replace(',', '.'));
  return percentage > 0 ? percentage : null;
}

function parseDistributionRatio(text) {
  const explicitShareRatio = text.match(
    /(?:so huu|nam giu|sở hữu|nắm giữ)?\s*(\d+(?:[.,]\d+)?)\s*(?:co phieu|cp)[^.]{0,100}?(?:nhan|duoc nhan|duoc phan phoi|nhan them)\s*(\d+(?:[.,]\d+)?)\s*(?:co phieu|cp)/
  );
  if (explicitShareRatio) {
    const held = Number(explicitShareRatio[1].replace(',', '.'));
    const received = Number(explicitShareRatio[2].replace(',', '.'));
    if (held > 0 && received > 0) return received / held;
  }

  const percentage = parsePercentage(text);
  if (percentage !== null) return percentage / 100;

  const ratio = text.match(
    /(?:ty le[^.]{0,40}?)(\d+(?:[.,]\d+)?)\s*[:/]\s*(\d+(?:[.,]\d+)?)/
  );
  if (!ratio) return null;

  const first = Number(ratio[1].replace(',', '.'));
  const second = Number(ratio[2].replace(',', '.'));
  if (first <= 0 || second <= 0) return null;
  return Math.min(first, second) / Math.max(first, second);
}

function parseCashPerShare(text) {
  const amountMatches = [
    ...text.matchAll(
      /(\d[\d.,]*)\s*(?:dong|vnd)\s*(?:\/|moi)\s*(?:co phieu|cp)/g
    ),
  ];
  const directAmount = amountMatches.reverse().find((match) => {
    const prefix = text.slice(Math.max(0, match.index - 80), match.index);
    return (
      /co tuc|chi tra|muc chi tra|tien mat|nhan/.test(prefix) &&
      !/menh gia[^.;,]*$/.test(prefix)
    );
  });
  if (directAmount) {
    const amount = Number(directAmount[1].replace(/[.,]/g, ''));
    if (amount > 0) return amount;
  }

  const percentMatch = text.match(/(\d+(?:[.,]\d+)?)\s*%/);
  const percentage =
    parsePercentage(text) ??
    (percentMatch ? Number(percentMatch[1].replace(',', '.')) : null);
  return percentage !== null && Number.isFinite(percentage) && percentage > 0
    ? (percentage / 100) * 10000
    : null;
}

function hashText(value) {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function parseTcbsDividendEvent(symbol, row) {
  if (!row || typeof row !== 'object') return null;

  const eventName = String(row.eventName || row.title || '').trim();
  const eventDescription = String(row.eventDesc || row.description || '').trim();
  const eventCode = String(row.eventCode || '').trim();
  const eventText = normalizeText(
    `${eventName} ${eventDescription} ${eventCode}`
  ).replace(/[_-]+/g, ' ');
  const isRightsIssue = /quyen mua|rights issue|subscription right/.test(
    eventText
  );
  const isShareDistribution =
    /co tuc bang co phieu|co tuc co phieu|co phieu thuong|thuong co phieu|phat hanh co phieu de tang von co phan tu nguon von chu so huu|stock dividend|share dividend|bonus shares|dividend in shares/.test(
      eventText
    ) && !isRightsIssue;
  const isCashDistribution =
    /co tuc.{0,40}(?:tien mat|tien|cash)|cash dividend|dividend in cash/.test(
      eventText
    );
  const mentionsDividend = /co tuc|dividend/.test(eventText);
  const hasExplicitCashAmount =
    /(\d[\d.,]*)\s*(?:dong|vnd)\s*(?:\/|moi)\s*(?:co phieu|cp)/.test(
      eventText
    );
  const hasPercentage =
    parsePercentage(eventText) !== null ||
    /\d+(?:[.,]\d+)?\s*%/.test(eventText);
  const inferredCashDistribution =
    mentionsDividend &&
    !isShareDistribution &&
    !isRightsIssue &&
    (hasPercentage || hasExplicitCashAmount);
  if (
    isRightsIssue ||
    (!mentionsDividend && !isShareDistribution && !isCashDistribution)
  ) {
    return null;
  }

  const eventDate = toDateKey(
    row.exRigthDate || row.exRightDate || row.exRightDateKey
  );
  const eventType =
    isCashDistribution && isShareDistribution
      ? 'unsupported'
      : isCashDistribution || inferredCashDistribution
      ? 'cash'
      : isShareDistribution
        ? 'shares'
        : 'unsupported';
  const distributionRatio =
    eventType === 'shares' ? parseDistributionRatio(eventText) : null;
  const cashPerShare =
    eventType === 'cash' ? parseCashPerShare(eventText) : null;
  const cashDividendRatePercent =
    eventType === 'cash'
      ? (parsePercentage(eventText) ??
        (cashPerShare === null ? null : (cashPerShare / 10000) * 100))
      : null;
  const code = String(row.eventCode || row.id || '').trim();
  const identity = [
    String(symbol || '').trim().toUpperCase(),
    code,
    eventDate || '',
    normalizeText(eventName),
  ].join('|');

  return {
    eventKey: `tcbs:${hashText(identity)}`,
    source: 'tcbs',
    eventCode: code,
    eventName,
    eventDate,
    eventType,
    distributionRatio,
    cashPerShare,
    cashDividendRatePercent,
  };
}

function parseVnDirectDividendEvent(symbol, row) {
  if (!row || typeof row !== 'object') return null;
  if (row.locale && String(row.locale).toUpperCase() !== 'VN') return null;

  const type = String(row.type || '').toUpperCase();
  const eventDate = toDateKey(row.effectiveDate);
  const eventCode = String(row.id || type).trim();
  const eventName = String(row.note || '').trim();
  const identity = [
    String(symbol || '').trim().toUpperCase(),
    eventCode,
    eventDate || '',
    type,
  ].join('|');

  if (type === 'DIVIDEND') {
    const cashPerShare = Number(row.dividend);
    return {
      eventKey: `vndirect:${hashText(identity)}`,
      source: 'vndirect',
      eventCode,
      eventName,
      eventDate,
      eventType: 'cash',
      distributionRatio: null,
      cashPerShare: cashPerShare > 0 ? cashPerShare : null,
      cashDividendRatePercent:
        cashPerShare > 0 ? (cashPerShare / 10000) * 100 : null,
    };
  }

  if (type === 'STOCKDIV' || type === 'KINDDIV') {
    const ratioPercent = Number(row.ratio);
    return {
      eventKey: `vndirect:${hashText(identity)}`,
      source: 'vndirect',
      eventCode,
      eventName,
      eventDate,
      eventType: 'shares',
      distributionRatio:
        ratioPercent > 0 ? ratioPercent / 100 : null,
      cashPerShare: null,
      cashDividendRatePercent: null,
    };
  }

  return null;
}

async function fetchVnDirectDividendEvents(symbol) {
  const url =
    `${VNDIRECT_EVENTS_URL}?q=code:${encodeURIComponent(symbol)}` +
    '~group:investorRight&size=200&sort=effectiveDate:desc';
  const response = await fetch(url);
  if (!response.ok) throw new Error('VNDirect event request failed');
  const data = await response.json();
  if (!Array.isArray(data?.data)) {
    throw new Error('Unexpected VNDirect event response');
  }
  return data.data
    .map((event) => parseVnDirectDividendEvent(symbol, event))
    .filter(Boolean);
}

export async function fetchTcbsDividendEvents(symbols) {
  const codes = [
    ...new Set(
      (Array.isArray(symbols) ? symbols : [])
        .map((symbol) => String(symbol || '').trim().toUpperCase())
        .filter(Boolean)
    ),
  ];
  const eventsBySymbol = {};
  const failedSymbols = [];

  await Promise.all(
    codes.map(async (symbol) => {
      const controller = new AbortController();
      const requestTimeout = setTimeout(() => controller.abort(), 10000);
      try {
        try {
          const response = await fetch(
            `${TCBS_EVENTS_URL}/${encodeURIComponent(symbol)}/events-news?page=0&size=100`,
            { signal: controller.signal }
          );
          if (!response.ok) throw new Error('TCBS event request failed');
          const data = await response.json();
          if (!Array.isArray(data?.listEventNews)) {
            throw new Error('Unexpected TCBS event response');
          }
          eventsBySymbol[symbol] = data.listEventNews
            .map((event) => parseTcbsDividendEvent(symbol, event))
            .filter(Boolean);
          return;
        } catch {
          eventsBySymbol[symbol] = await fetchVnDirectDividendEvents(symbol);
        }
      } catch {
        failedSymbols.push(symbol);
      } finally {
        clearTimeout(requestTimeout);
      }
    })
  );

  return { eventsBySymbol, failedSymbols };
}

function getSharesHeldBeforeDate(asset, dateKey) {
  if (!Array.isArray(asset?.history) || asset.history.length === 0) return null;
  const priorEntries = asset.history
    .filter((entry) => {
      const entryDate = toDateKey(entry?.date);
      return entryDate && entryDate < dateKey;
    })
    .sort((a, b) => {
      const dateDiff = toDateKey(a.date).localeCompare(toDateKey(b.date));
      if (dateDiff !== 0) return dateDiff;
      return String(a.createdAt || '').localeCompare(
        String(b.createdAt || '')
      );
    });
  if (priorEntries.length === 0) return null;

  let shares = 0;
  let hasKnownHolding = false;
  for (const entry of priorEntries) {
    const delta = Number(entry.delta) || 0;
    if (entry.type === 'stock-dividend-cash') continue;
    const bonusShares =
      entry.type === 'stock-bonus' && delta <= 0
        ? Math.abs(Number(entry.bonusShares) || 0)
        : 0;
    const quantityChange = bonusShares || delta;
    if (quantityChange > 0) hasKnownHolding = true;
    shares += quantityChange;
  }

  return hasKnownHolding ? Math.max(0, shares) : null;
}

export function applyTcbsDividendEvents(
  assets,
  eventsBySymbol,
  { today, createdAt = new Date().toISOString() } = {}
) {
  const todayKey = toDateKey(today || new Date());
  let addedCount = 0;
  let unsupportedCount = 0;
  const nextAssets = assets.map((asset) => {
    if (asset.category !== 'stocks' || (asset.currency || 'VND') !== 'VND') {
      return asset;
    }
    const symbol = String(asset.symbol || '').trim().toUpperCase();
    const events = eventsBySymbol?.[symbol];
    if (!symbol || !Array.isArray(events) || events.length === 0) return asset;

    let quantity = Number(asset.quantity) || 0;
    let history = Array.isArray(asset.history) ? [...asset.history] : [];
    let changed = false;

    const chronologicalEvents = [...events].sort((a, b) =>
      String(a?.eventDate || '').localeCompare(String(b?.eventDate || ''))
    );
    for (const event of chronologicalEvents) {
      const isCashDividend = event?.eventType === 'cash';
      const isShareDividend = event?.eventType === 'shares';
      if (
        !event?.eventDate ||
        !event?.eventKey ||
        (isCashDividend
          ? !(Number(event.cashPerShare) > 0)
          : !isShareDividend || !(Number(event.distributionRatio) > 0))
      ) {
        unsupportedCount += 1;
        continue;
      }
      if (event.eventDate > todayKey) continue;
      if (
        history.some(
          (entry) =>
            entry.tcbsEventKey === event.eventKey ||
            entry.sourceEventKey === event.eventKey
        )
      ) {
        continue;
      }

      const eventSource = event.source || 'tcbs';
      const eventId = event.eventKey.split(':').at(-1);
      const sourceMetadata =
        eventSource === 'tcbs'
          ? {
              tcbsEventKey: event.eventKey,
              tcbsEventCode: event.eventCode,
            }
          : {
              sourceEventKey: event.eventKey,
              sourceEventCode: event.eventCode,
            };
      const heldShares = getSharesHeldBeforeDate(
        { ...asset, history },
        event.eventDate
      );
      if (heldShares === null || heldShares <= 0) continue;

      if (isCashDividend) {
        const cashDividendAmount = Math.round(
          heldShares * event.cashPerShare
        );
        if (cashDividendAmount <= 0) continue;
        history.push({
          id: `${eventSource}-dividend-${eventId}`,
          date: event.eventDate,
          delta: 0,
          type: 'stock-dividend-cash',
          cashDividendAmount,
          cashDividendTaxRate: 5,
          cashDividendTaxAmount: Math.round(cashDividendAmount * 0.05),
          cashDividendNetAmount: Math.round(
            cashDividendAmount - cashDividendAmount * 0.05
          ),
          cashPerShare: event.cashPerShare,
          cashDividendRatePercent: event.cashDividendRatePercent,
          ...sourceMetadata,
          source: eventSource,
          eligibleShares: heldShares,
          note: `${event.eventName || `${eventSource} cash dividend`} · ${
            event.cashDividendRatePercent != null
              ? `${event.cashDividendRatePercent}% · `
              : ''
          }${event.cashPerShare} VND/share`,
          createdAt,
        });
      } else {
        const bonusShares = Math.floor(
          heldShares * event.distributionRatio + 1e-9
        );
        if (bonusShares <= 0) continue;

        const ratioPercent = Number(
          (event.distributionRatio * 100).toFixed(4)
        );
        history.push({
          id: `${eventSource}-dividend-${eventId}`,
          date: event.eventDate,
          delta: bonusShares,
          type: 'stock-bonus',
          bonusShares,
          ...sourceMetadata,
          source: eventSource,
          distributionRatio: event.distributionRatio,
          eligibleShares: heldShares,
          note: `${event.eventName || `${eventSource} stock dividend`} · ${ratioPercent}%`,
          createdAt,
        });
        quantity += bonusShares;
      }
      changed = true;
      addedCount += 1;
    }

    return changed
      ? { ...asset, quantity, history, updatedAt: createdAt }
      : asset;
  });

  return { assets: nextAssets, addedCount, unsupportedCount };
}
