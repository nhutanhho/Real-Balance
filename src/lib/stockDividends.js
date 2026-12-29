const TCBS_EVENTS_URL =
  'https://apipubaws.tcbs.com.vn/tcanalysis/v1/ticker';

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

function parseDistributionRatio(text) {
  const explicitShareRatio = text.match(
    /(?:so huu|nam giu|sở hữu|nắm giữ)?\s*(\d+(?:[.,]\d+)?)\s*(?:co phieu|cp)[^.]{0,100}?(?:nhan|duoc nhan|duoc phan phoi|nhan them)\s*(\d+(?:[.,]\d+)?)\s*(?:co phieu|cp)/
  );
  if (explicitShareRatio) {
    const held = Number(explicitShareRatio[1].replace(',', '.'));
    const received = Number(explicitShareRatio[2].replace(',', '.'));
    if (held > 0 && received > 0) return received / held;
  }

  const percent = text.match(
    /(?:ty le[^.]{0,40}?|phan phoi[^.]{0,30}?)(\d+(?:[.,]\d+)?)\s*%/
  );
  if (percent) {
    const ratio = Number(percent[1].replace(',', '.')) / 100;
    if (ratio > 0) return ratio;
  }

  const ratio = text.match(
    /(?:ty le[^.]{0,40}?)(\d+(?:[.,]\d+)?)\s*[:/]\s*(\d+(?:[.,]\d+)?)/
  );
  if (!ratio) return null;

  const first = Number(ratio[1].replace(',', '.'));
  const second = Number(ratio[2].replace(',', '.'));
  if (first <= 0 || second <= 0) return null;
  return Math.min(first, second) / Math.max(first, second);
}

function hashText(value) {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function parseTcbsStockDividendEvent(symbol, row) {
  if (!row || typeof row !== 'object') return null;

  const eventName = String(row.eventName || row.title || '').trim();
  const eventDescription = String(row.eventDesc || row.description || '').trim();
  const eventText = normalizeText(`${eventName} ${eventDescription}`);
  const isShareDistribution =
    /co tuc bang co phieu|co tuc co phieu|co phieu thuong|thuong co phieu|phat hanh co phieu de tang von co phan tu nguon von chu so huu/.test(
      eventText
    ) && !/quyen mua/.test(eventText);
  if (!isShareDistribution) return null;

  const eventDate = toDateKey(
    row.exRigthDate || row.exRightDate || row.exRightDateKey
  );
  const distributionRatio = parseDistributionRatio(eventText);
  const code = String(row.eventCode || row.id || '').trim();
  const identity = [
    String(symbol || '').trim().toUpperCase(),
    code,
    eventDate || '',
    normalizeText(eventName),
  ].join('|');

  return {
    eventKey: `tcbs:${hashText(identity)}`,
    eventCode: code,
    eventName,
    eventDate,
    distributionRatio,
  };
}

export async function fetchTcbsStockDividendEvents(symbols) {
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
          .map((event) => parseTcbsStockDividendEvent(symbol, event))
          .filter(Boolean);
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

export function applyTcbsStockDividendEvents(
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
      if (!event?.eventDate || !event?.eventKey || !event.distributionRatio) {
        unsupportedCount += 1;
        continue;
      }
      if (event.eventDate > todayKey) continue;
      if (history.some((entry) => entry.tcbsEventKey === event.eventKey)) {
        continue;
      }

      const heldShares = getSharesHeldBeforeDate(
        { ...asset, history },
        event.eventDate
      );
      if (heldShares === null || heldShares <= 0) continue;

      const bonusShares = Math.floor(
        heldShares * event.distributionRatio + 1e-9
      );
      if (bonusShares <= 0) continue;

      const ratioPercent = Number(
        (event.distributionRatio * 100).toFixed(4)
      );
      history.push({
        id: `tcbs-dividend-${event.eventKey.slice(5)}`,
        date: event.eventDate,
        delta: bonusShares,
        type: 'stock-bonus',
        bonusShares,
        tcbsEventKey: event.eventKey,
        tcbsEventCode: event.eventCode,
        source: 'tcbs',
        distributionRatio: event.distributionRatio,
        eligibleShares: heldShares,
        note: `${event.eventName || 'TCBS stock dividend'} · ${ratioPercent}%`,
        createdAt,
      });
      quantity += bonusShares;
      changed = true;
      addedCount += 1;
    }

    return changed
      ? { ...asset, quantity, history, updatedAt: createdAt }
      : asset;
  });

  return { assets: nextAssets, addedCount, unsupportedCount };
}
