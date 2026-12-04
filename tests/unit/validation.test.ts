import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  sanitizeFilename,
  assertInsideDirectory,
  verifyFileMagicSignature,
  parsePageRanges,
  parseSplitGroups,
  isPrivateIpAddress,
  validateSafePublicUrl,
} from '@pdf-platform/validation';

test('sanitizeFilename strips traversal and hazardous characters', () => {
  assert.equal(sanitizeFilename('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeFilename('C:\\temp\\my<bad>:doc?.pdf'), 'my_bad__doc_.pdf');
  assert.equal(sanitizeFilename('...'), 'document.pdf');
});

test('assertInsideDirectory blocks directory escape', () => {
  const base = path.resolve('/tmp/vault');
  assert.throws(() => assertInsideDirectory(base, '../../secret.txt'), /SECURITY_PATH_TRAVERSAL_BLOCKED/);
  const ok = assertInsideDirectory(base, 'uploads/abc.bin');
  assert.ok(ok.startsWith(base));
});

test('verifyFileMagicSignature validates PDF, PNG, JPG and rejects spoofed MZ executables', () => {
  const validPdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF');
  assert.equal(verifyFileMagicSignature(validPdf, '.pdf').valid, true);

  const spoofedExe = Buffer.from('MZ\x90\x00This is an executable masquerading as pdf');
  const resExe = verifyFileMagicSignature(spoofedExe, '.pdf');
  assert.equal(resExe.valid, false);
  assert.match(resExe.reason || '', /forbidden/i);

  const empty = Buffer.alloc(0);
  assert.equal(verifyFileMagicSignature(empty, '.pdf').valid, false);

  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  assert.equal(verifyFileMagicSignature(png, '.png').valid, true);
});

test('parsePageRanges & parseSplitGroups enforce bounds cleanly', () => {
  assert.deepEqual(parsePageRanges('1, 3-5, 2', 6), [1, 3, 4, 5, 2]);
  assert.deepEqual(parseSplitGroups('1-2, 3-4', 5), [[1, 2], [3, 4]]);
  assert.throws(() => parsePageRanges('99', 5), /out of bounds/i);
  assert.throws(() => parsePageRanges('', 5), /empty/i);
});

test('SSRF blocker catches loopback, link-local metadata, private RFC1918, and file:// schemes', async () => {
  assert.equal(isPrivateIpAddress('127.0.0.1'), true);
  assert.equal(isPrivateIpAddress('169.254.169.254'), true);
  assert.equal(isPrivateIpAddress('10.20.0.1'), true);
  assert.equal(isPrivateIpAddress('192.168.1.5'), true);
  assert.equal(isPrivateIpAddress('::1'), true);
  assert.equal(isPrivateIpAddress('93.184.216.34'), false);

  assert.equal((await validateSafePublicUrl('file:///etc/passwd')).ok, false);
  assert.equal((await validateSafePublicUrl('http://127.0.0.1:4000/api')).ok, false);
  assert.equal((await validateSafePublicUrl('http://localhost:3000')).ok, false);
  assert.equal((await validateSafePublicUrl('http://169.254.169.254/latest')).ok, false);
});
