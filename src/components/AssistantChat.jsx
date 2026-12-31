import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  LoaderCircle,
  Paperclip,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  buildRelevantContext,
  getAssistantImageChoices,
  GEMINI_QUOTA_URL,
  GEMINI_RATE_LIMIT_DOCS_URL,
  hasAiDataConsent,
  sendGeminiMessage,
  setAiDataConsent,
} from '../lib/assistant';
import { blobToDataUrl, getAttachment } from '../lib/attachments';
import './AssistantChat.css';

export function AssistantChat({
  apiKey,
  assets,
  snapshots,
  currency,
  usdToVnd,
  privacyMode,
  onOpenSettings,
  t,
}) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [selectedImages, setSelectedImages] = useState([]);
  const [imagePickerOpen, setImagePickerOpen] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(() => {
    try {
      return hasAiDataConsent();
    } catch {
      return false;
    }
  });
  const [privacyExpanded, setPrivacyExpanded] = useState(false);
  const [storageUnavailable, setStorageUnavailable] = useState(() => {
    try {
      hasAiDataConsent();
      return false;
    } catch {
      return true;
    }
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errorDetail, setErrorDetail] = useState('');
  const [loadingImage, setLoadingImage] = useState('');
  const bottomRef = useRef(null);
  const imageChoices = useMemo(() => getAssistantImageChoices(assets), [assets]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busy]);

  useEffect(() => {
    if (!privacyMode) return;
    // Clear potentially sensitive images immediately when privacy mode is enabled.
    // oxlint-disable-next-line react/set-state-in-effect
    setSelectedImages([]);
    // oxlint-disable-next-line react/set-state-in-effect
    setImagePickerOpen(false);
  }, [privacyMode]);

  function handleConsentChange(event) {
    const accepted = event.target.checked;
    try {
      setAiDataConsent(accepted);
      setConsentAccepted(accepted);
      setPrivacyExpanded(!accepted);
      setStorageUnavailable(false);
    } catch {
      setStorageUnavailable(true);
    }
  }

  async function toggleImage(image) {
    if (privacyMode) return;
    const selected = selectedImages.some((item) => item.id === image.id);
    if (selected) {
      setSelectedImages((current) =>
        current.filter((item) => item.id !== image.id)
      );
      return;
    }
    if (selectedImages.length >= 3) {
      setError(t('ai.imageLimit'));
      return;
    }
    setLoadingImage(image.id);
    setError('');
    try {
      const attachment = await getAttachment(image.id);
      if (!attachment?.blob) throw new Error(t('ai.imageUnavailable'));
      const dataUrl = await blobToDataUrl(attachment.blob);
      const separator = dataUrl.indexOf(',');
      if (separator < 0) throw new Error(t('ai.imageUnavailable'));
      setSelectedImages((current) => [
        ...current,
        {
          ...image,
          mimeType: attachment.type || attachment.blob.type || 'image/jpeg',
          data: dataUrl.slice(separator + 1),
        },
      ]);
    } catch (caught) {
      setError(caught.message || t('ai.imageUnavailable'));
    } finally {
      setLoadingImage('');
    }
  }

  async function handleSend(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    if (!apiKey) {
      setError(t('ai.missingKey'));
      return;
    }
    if (!consentAccepted) {
      setError(t('ai.consentRequired'));
      return;
    }

    const images = selectedImages.map(({ mimeType, data }) => ({
      mimeType,
      data,
    }));
    const nextMessages = [
      ...messages,
      {
        role: 'user',
        text,
        images: selectedImages.map(({ id, name }) => ({ id, name })),
      },
    ];
    setMessages(nextMessages);
    setDraft('');
    setSelectedImages([]);
    setBusy(true);
    setError('');
    setErrorDetail('');

    try {
      const context = buildRelevantContext(text, {
        assets,
        snapshots,
        currency,
        usdToVnd,
        privacyMode,
      });
      const answer = await sendGeminiMessage(
        apiKey,
        nextMessages.map(({ role, text: messageText }) => ({
          role: role === 'assistant' ? 'model' : role,
          text: messageText,
        })),
        context,
        images
      );
      setMessages((current) => [
        ...current,
        { role: 'assistant', text: answer.text },
      ]);
    } catch (caught) {
      setError(caught.code || 'request_failed');
      setErrorDetail(caught.detail || '');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="assistant-chat card">
      <header className="assistant-header">
        <div>
          <h2 className="card-title">{t('ai.title')}</h2>
          <p className="card-subtitle">{t('ai.subtitle')}</p>
        </div>
        {!apiKey && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onOpenSettings}
          >
            {t('ai.configure')}
          </button>
        )}
      </header>

      {consentAccepted && !privacyExpanded ? (
        <button
          type="button"
          className="assistant-privacy-compact"
          aria-expanded="false"
          aria-controls="assistant-privacy-details"
          aria-label={t('ai.privacyToggleExpand')}
          onClick={() => setPrivacyExpanded(true)}
        >
          <span className="assistant-privacy-summary">
            <ShieldCheck size={14} aria-hidden="true" />
            <span>
              {t(privacyMode ? 'ai.privacySummaryMasked' : 'ai.privacySummary')}
            </span>
          </span>
          <ChevronDown size={15} aria-hidden="true" />
        </button>
      ) : (
        <div
          id="assistant-privacy-details"
          className="assistant-privacy"
          role="note"
        >
          <div className="assistant-privacy-head">
            <strong>{t('ai.privacyTitle')}</strong>
            {consentAccepted && (
              <button
                type="button"
                className="assistant-privacy-collapse"
                aria-expanded="true"
                aria-controls="assistant-privacy-details"
                aria-label={t('ai.privacyToggleCollapse')}
                onClick={() => setPrivacyExpanded(false)}
              >
                <ChevronUp size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <p>{t(privacyMode ? 'ai.privacyMasked' : 'ai.privacyDetails')}</p>
          <p>{t('ai.freeTierNotice')}</p>
          <label className="assistant-consent">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={handleConsentChange}
            />
            <span>{t('ai.consent')}</span>
          </label>
        </div>
      )}

      <div className="assistant-messages" aria-live="polite">
        {messages.length === 0 ? (
          <div className="assistant-empty">
            <p>{t('ai.emptyTitle')}</p>
            <span>{t('ai.emptyDescription')}</span>
          </div>
        ) : (
          messages.map((message, index) => (
            <article
              className={`assistant-message ${message.role}`}
              key={`${message.role}-${index}`}
            >
              <div className="assistant-message-content">{message.text}</div>
              {message.images?.length > 0 && (
                <div className="assistant-message-images">
                  {message.images.map((image) => (
                    <span key={image.id}>{image.name}</span>
                  ))}
                </div>
              )}
            </article>
          ))
        )}
        {busy && (
          <div className="assistant-loading" role="status">
            <LoaderCircle size={16} className="assistant-spinner" />
            <span>{t('ai.thinking')}</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {imagePickerOpen && (
        <div className="assistant-image-picker">
          <div className="assistant-image-picker-head">
            <strong>{t('ai.attachments')}</strong>
            <button
              type="button"
              className="icon-btn"
              aria-label={t('ai.closeAttachments')}
              onClick={() => setImagePickerOpen(false)}
            >
              <X size={16} />
            </button>
          </div>
          {imageChoices.length === 0 ? (
            <p className="assistant-hint">{t('ai.noAttachments')}</p>
          ) : (
            <div className="assistant-image-list">
              {imageChoices.map((image) => {
                const selected = selectedImages.some(
                  (item) => item.id === image.id
                );
                return (
                  <label key={image.id} className="assistant-image-option">
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={loadingImage === image.id || (!selected && selectedImages.length >= 3)}
                      onChange={() => toggleImage(image)}
                    />
                    <span>
                      <strong>{image.name}</strong>
                      <small>
                        {image.assetName}
                        {image.date ? ` · ${image.date}` : ''}
                      </small>
                    </span>
                    {loadingImage === image.id && (
                      <LoaderCircle size={14} className="assistant-spinner" />
                    )}
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

      {selectedImages.length > 0 && (
        <div className="assistant-selected-images">
          {selectedImages.map((image) => (
            <span key={image.id}>
              {image.name}
              <button
                type="button"
                onClick={() => toggleImage(image)}
                aria-label={t('ai.removeAttachment', { name: image.name })}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {(storageUnavailable || error) && (
        <div className="assistant-error" role="alert">
          {storageUnavailable ? (
            t('ai.storageError')
          ) : (
            <>
              <div>{t(`ai.error.${error}`) || t('ai.error.request_failed')}</div>
              {errorDetail && <div className="assistant-error-detail">{errorDetail}</div>}
              {(error === 'quota_exceeded' || error === 'rate_limited') && (
                <div className="assistant-error-links">
                  <a href={GEMINI_QUOTA_URL} target="_blank" rel="noreferrer">
                    {t('ai.checkQuota')}
                  </a>
                  <a
                    href={GEMINI_RATE_LIMIT_DOCS_URL}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t('ai.freeTierLimits')}
                  </a>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <form className="assistant-compose" onSubmit={handleSend}>
        <div className="assistant-compose-actions">
          <button
            type="button"
            className={`icon-btn ${imagePickerOpen ? 'active' : ''}`}
            aria-label={t('ai.attachments')}
            title={t('ai.attachments')}
            onClick={() => setImagePickerOpen((open) => !open)}
            disabled={busy || imageChoices.length === 0 || privacyMode}
          >
            <Paperclip size={17} />
          </button>
        </div>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={t('ai.inputPlaceholder')}
          aria-label={t('ai.inputPlaceholder')}
          rows={2}
          disabled={busy}
        />
        <button
          type="submit"
          className="btn btn-primary assistant-send"
          disabled={busy || !draft.trim() || !consentAccepted || !apiKey}
          aria-label={t('ai.send')}
        >
          <Send size={16} />
          <span>{t('ai.send')}</span>
        </button>
      </form>
      <div className="assistant-footer">
        <span>{t('ai.financialDisclaimer')}</span>
        {messages.length > 0 && (
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setMessages([]);
              setSelectedImages([]);
              setError('');
            }}
          >
            <Check size={13} />
            {t('ai.newChat')}
          </button>
        )}
      </div>
    </section>
  );
}
