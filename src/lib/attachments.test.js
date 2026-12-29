import assert from 'node:assert/strict';
import test from 'node:test';
import { formatAttachmentSize } from './attachments.js';

test('formats attachment sizes for history previews', () => {
  assert.equal(formatAttachmentSize(512), '512 B');
  assert.equal(formatAttachmentSize(2048), '2.0 KB');
  assert.equal(formatAttachmentSize(2 * 1024 * 1024), '2.0 MB');
});
