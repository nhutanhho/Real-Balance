import assert from 'node:assert/strict';
import test from 'node:test';
import { compressAttachment, formatAttachmentSize } from './attachments.js';

test('formats attachment sizes for history previews', () => {
  assert.equal(formatAttachmentSize(512), '512 B');
  assert.equal(formatAttachmentSize(2048), '2.0 KB');
  assert.equal(formatAttachmentSize(2 * 1024 * 1024), '2.0 MB');
});

test('reports original and stored sizes after image compression', async (t) => {
  const previousCreateImageBitmap = globalThis.createImageBitmap;
  const previousDocument = globalThis.document;
  t.after(() => {
    if (previousCreateImageBitmap === undefined) {
      delete globalThis.createImageBitmap;
    } else {
      globalThis.createImageBitmap = previousCreateImageBitmap;
    }
    if (previousDocument === undefined) {
      delete globalThis.document;
    } else {
      globalThis.document = previousDocument;
    }
  });

  globalThis.createImageBitmap = async () => ({
    width: 800,
    height: 600,
    close() {},
  });
  globalThis.document = {
    createElement() {
      return {
        getContext: () => ({ drawImage() {} }),
        toBlob(callback, type) {
          callback(new Blob([new Uint8Array(1000)], { type }));
        },
      };
    },
  };
  const file = new Blob([new Uint8Array(4000)], { type: 'image/jpeg' });
  Object.defineProperty(file, 'name', { value: 'receipt.jpg' });

  const attachment = await compressAttachment(file);

  assert.equal(attachment.originalSize, 4000);
  assert.equal(attachment.compressedSize, attachment.blob.size);
  assert.equal(attachment.compressedSize, 1000);
  assert.equal(attachment.name, 'receipt.jpg');
});

test('uses the original image size when compression would increase it', async (t) => {
  const previousCreateImageBitmap = globalThis.createImageBitmap;
  const previousDocument = globalThis.document;
  t.after(() => {
    if (previousCreateImageBitmap === undefined) {
      delete globalThis.createImageBitmap;
    } else {
      globalThis.createImageBitmap = previousCreateImageBitmap;
    }
    if (previousDocument === undefined) {
      delete globalThis.document;
    } else {
      globalThis.document = previousDocument;
    }
  });

  globalThis.createImageBitmap = async () => ({
    width: 800,
    height: 600,
    close() {},
  });
  globalThis.document = {
    createElement() {
      return {
        getContext: () => ({ drawImage() {} }),
        toBlob(callback, type) {
          callback(new Blob([new Uint8Array(4000)], { type }));
        },
      };
    },
  };
  const file = new Blob([new Uint8Array(1000)], { type: 'image/jpeg' });

  const attachment = await compressAttachment(file);

  assert.equal(attachment.originalSize, 1000);
  assert.equal(attachment.compressedSize, 1000);
  assert.equal(attachment.blob, file);
});
