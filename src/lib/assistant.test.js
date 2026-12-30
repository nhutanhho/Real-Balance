import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGeminiRequest,
  buildRelevantContext,
  classifyGeminiError,
  clearGeminiApiKey,
  GEMINI_MODEL,
  getAssistantImageChoices,
  getGeminiApiKey,
  parseGeminiResponse,
  saveGeminiApiKey,
  sendGeminiMessage,
} from './assistant.js';

const assets = [
  {
    id: 'bank-1',
    name: 'Emergency savings',
    category: 'bank',
    currency: 'VND',
    balance: 50000000,
    note: 'Rainy day',
    history: [{ date: '2025-01-01', delta: 40000000 }],
  },
  {
    id: 'btc-1',
    name: 'Bitcoin',
    symbol: 'BTC',
    category: 'crypto',
    currency: 'USD',
    quantity: 0.1,
    unitPrice: 60000,
  },
];

test('context selects matching records and masks values in privacy mode', () => {
  const result = JSON.parse(
    buildRelevantContext('Tell me about Bitcoin', {
      assets,
      privacyMode: true,
    })
  );
  assert.deepEqual(result.assets.map((asset) => asset.name), ['Bitcoin']);
  assert.equal('currentValue' in result.assets[0], false);
  assert.equal('quantity' in result.assets[0], false);
  assert.equal(
    JSON.stringify(
      JSON.parse(
        buildRelevantContext('Show my portfolio history', {
          assets,
          snapshots: [{ date: '2025-01-01', totalVnd: 40000000 }],
          privacyMode: true,
        })
      )
    ).includes('40000000'),
    false
  );
});

test('unrelated web questions do not include local portfolio records', () => {
  const result = JSON.parse(
    buildRelevantContext('What is the tallest mountain?', { assets })
  );
  assert.deepEqual(result.assets, []);
});

test('Vietnamese questions match local category and history terms', () => {
  const goldAssets = [
    { name: 'SJC', category: 'gold', quantity: 2, unitPrice: 8000000 },
    { name: 'FPT', category: 'stocks', quantity: 10, unitPrice: 100000 },
  ];
  const gold = JSON.parse(
    buildRelevantContext('Tôi có bao nhiêu vàng?', { assets: goldAssets })
  );
  assert.deepEqual(gold.assets.map((asset) => asset.name), ['SJC']);
  const history = JSON.parse(
    buildRelevantContext('Xem lịch sử tài sản', {
      assets: goldAssets,
      snapshots: [{ date: '2025-01-01', totalVnd: 100 }],
    })
  );
  assert.equal(history.assets.length, 2);
  assert.equal(history.snapshots.length, 1);
  const overview = JSON.parse(
    buildRelevantContext('Tổng tài sản của tôi', { assets: goldAssets })
  );
  assert.equal(overview.summary.assetCount, 2);
});

test('broad and history questions include summaries and snapshots', () => {
  const broad = JSON.parse(
    buildRelevantContext('Show my total portfolio', {
      assets,
      snapshots: [{ date: '2025-01-01', totalVnd: 40000000 }],
    })
  );
  assert.equal(broad.assets.length, 2);
  assert.equal(broad.summary.netWorth, 50000000 + 0.1 * 60000 * 25400);

  const history = JSON.parse(
    buildRelevantContext('Show my portfolio history', {
      assets,
      snapshots: [{ date: '2025-01-01', totalVnd: 40000000 }],
    })
  );
  assert.equal(history.snapshots.length, 1);
  assert.equal(history.assets[0].history.length, 1);
  assert.equal(history.assets[0].history[0].delta, 40000000);
});

test('chat image choices include only saved image attachment metadata', () => {
  assert.deepEqual(
    getAssistantImageChoices([
      {
        name: 'VCB',
        history: [
          {
            date: '2025-02-01',
            attachments: [{ id: 'receipt-1', name: 'receipt.jpg', type: 'image/jpeg' }],
          },
        ],
      },
    ]),
    [
      {
        id: 'receipt-1',
        name: 'receipt.jpg',
        assetName: 'VCB',
        date: '2025-02-01',
        type: 'image/jpeg',
      },
    ]
  );
});

test('API key helpers keep credentials in isolated local storage', () => {
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  saveGeminiApiKey('  test-key  ');
  assert.equal(getGeminiApiKey(), 'test-key');
  assert.equal(JSON.stringify({ settings: {} }).includes('test-key'), false);
  clearGeminiApiKey();
  assert.equal(getGeminiApiKey(), '');
  delete globalThis.localStorage;
});

test('Gemini requests include web grounding and parse secure source links', () => {
  const request = buildGeminiRequest(
    [{ role: 'user', text: 'Question' }],
    '{}'
  );
  assert.deepEqual(request.tools, [{ google_search: {} }]);
  assert.deepEqual(
    parseGeminiResponse({
      candidates: [
        {
          content: { parts: [{ text: 'Answer' }] },
          groundingMetadata: {
            groundingChunks: [
              { web: { uri: 'https://example.com/source', title: 'Source' } },
              { web: { uri: 'javascript:alert(1)', title: 'Unsafe' } },
            ],
          },
        },
      ],
    }),
    {
      text: 'Answer',
      sources: [{ uri: 'https://example.com/source', title: 'Source' }],
    }
  );
});

test('Gemini request attaches explicitly selected images to the current turn', () => {
  const request = buildGeminiRequest(
    [
      { role: 'user', text: 'Previous question' },
      { role: 'model', text: 'Previous answer' },
      { role: 'user', text: 'Read this receipt' },
    ],
    '{}',
    [{ mimeType: 'image/jpeg', data: 'base64-image' }]
  );
  assert.deepEqual(request.contents.at(-1), {
    role: 'user',
    parts: [
      { text: 'Read this receipt' },
      {
        inlineData: {
          mimeType: 'image/jpeg',
          data: 'base64-image',
        },
      },
    ],
  });
  assert.equal(request.contents[0].parts[0].text, 'Previous question');
  assert.equal(request.contents[1].role, 'model');
});

test('Gemini client sends credentials in a header and reports API errors', async () => {
  let requestOptions;
  let requestUrl;
  await assert.rejects(
    sendGeminiMessage(
      'test-key',
      [{ role: 'user', text: 'Question' }],
      '{}',
      [],
      async (url, options) => {
        requestUrl = url;
        requestOptions = options;
        return {
          ok: false,
          status: 403,
          json: async () => ({ error: { message: 'API key denied' } }),
        };
      }
    ),
    (error) => error.code === 'access_denied'
  );
  assert.match(requestUrl, new RegExp(`/models/${GEMINI_MODEL}:generateContent$`));
  assert.equal(GEMINI_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(requestOptions.headers['x-goog-api-key'], 'test-key');
  assert.equal(requestOptions.body.includes('test-key'), false);
});

test('Gemini classifies exhausted free quota separately from temporary rate limits', () => {
  assert.deepEqual(
    classifyGeminiError(
      {
        error: {
          status: 'RESOURCE_EXHAUSTED',
          message: 'You exceeded your current quota.',
        },
      },
      429
    ),
    { code: 'quota_exceeded', detail: '' }
  );
  assert.deepEqual(
    classifyGeminiError(
      { error: { status: 'TOO_MANY_REQUESTS', message: 'Too many requests.' } },
      429
    ),
    { code: 'rate_limited', detail: '' }
  );
});

test('Gemini classifies invalid credentials and unavailable models without exposing API errors', () => {
  assert.equal(
    classifyGeminiError({ error: { message: 'API key not valid' } }, 400).code,
    'invalid_api_key'
  );
  assert.equal(
    classifyGeminiError({ error: { message: 'models/not-found was not found' } }, 404)
      .code,
    'model_unavailable'
  );
  assert.deepEqual(
    classifyGeminiError({ error: { message: 'internal details' } }, 500),
    { code: 'request_failed', detail: '' }
  );
});
