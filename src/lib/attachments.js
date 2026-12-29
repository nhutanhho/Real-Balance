const DB_NAME = 'real-balance-attachments';
const DB_VERSION = 1;
const STORE_NAME = 'attachments';

function openAttachmentDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function makeAttachmentId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `attachment-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function formatAttachmentSize(bytes) {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export async function compressAttachment(file) {
  if (!file || !String(file.type || '').startsWith('image/')) {
    throw new Error('Only image files are supported');
  }

  const bitmap = await createImageBitmap(file);
  const maxWidth = 1600;
  const maxHeight = 1600;
  const scale = Math.min(
    1,
    maxWidth / bitmap.width,
    maxHeight / bitmap.height
  );
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.drawImage(bitmap, 0, 0, width, height);
  if (typeof bitmap.close === 'function') bitmap.close();

  const preferJpeg =
    file.type === 'image/jpeg' ||
    file.type === 'image/webp' ||
    file.type === 'image/heic';
  const type = preferJpeg ? 'image/jpeg' : 'image/webp';
  let blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, type, 0.82)
  );

  if (!blob) {
    blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.82)
    );
  }
  if (!blob) throw new Error('Could not compress image');

  if (blob.size >= file.size) blob = file;
  return {
    id: makeAttachmentId(),
    name: file.name || 'image',
    type: blob.type || file.type || 'application/octet-stream',
    originalSize: file.size,
    compressedSize: blob.size,
    width,
    height,
    blob,
  };
}

export async function putAttachment(attachment) {
  const db = await openAttachmentDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(attachment);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function getAttachment(id) {
  const db = await openAttachmentDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteAttachment(id) {
  const db = await openAttachmentDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteAttachments(ids = []) {
  await Promise.all(
    [...new Set(ids.filter(Boolean))]
      .map((id) => deleteAttachment(id))
  );
}

export function attachmentMetadata(attachment) {
  const { blob: _blob, ...metadata } = attachment;
  return metadata;
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl) {
  const response = await fetch(dataUrl);
  return response.blob();
}
