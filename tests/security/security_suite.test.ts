import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPlatformConfig } from '@pdf-platform/configuration/server';
import { buildApiServer } from '../../apps/api/src/server.js';
import { resetDatabaseForTests } from '../../apps/api/src/db/client.js';

function makeForm(filename: string, mime: string, bytes: Buffer) {
  const b = '----SecBoundary999';
  return {
    contentType: `multipart/form-data; boundary=${b}`,
    body: Buffer.concat([
      Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`),
      bytes,
      Buffer.from(`\r\n--${b}--\r\n`),
    ]),
  };
}

test('Security Suite: spoofed binary, path traversal, SSRF, AI consent, CSRF Origin, brute-force lock, TTL purge', async () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf-plat-sec-'));
  resetDatabaseForTests();
  const base = loadPlatformConfig();
  const cfg = {
    ...base,
    nodeEnv: 'test',
    sqliteDbPath: path.join(tempRoot, 'db', 'sec.sqlite'),
    storageRoot: path.join(tempRoot, 'private'),
    tempWorkRoot: path.join(tempRoot, 'tmp'),
    cleanupSweepIntervalSeconds: 3600,
    enableExternalAi: true,
  };

  const built = await buildApiServer(cfg);
  try {
    // 1. Spoofed EXE renamed as .pdf must be rejected
    const fakePdf = makeForm('trojan.pdf', 'application/pdf', Buffer.from('MZ\x90\x00FakeExecutablePayload'));
    const rFake = await built.app.inject({
      method: 'POST',
      url: '/api/v1/uploads?toolSlug=merge-pdf',
      headers: { 'content-type': fakePdf.contentType },
      payload: fakePdf.body,
    });
    assert.equal(rFake.statusCode, 400);
    assert.equal((rFake.json() as { error: string }).error, 'UPLOAD_INVALID_SIGNATURE');

    // 2. Path traversal + shell metacharacters in filename sanitized safely
    const validPdf = fs.readFileSync(path.resolve(process.cwd(), 'tests', 'fixtures', 'single_page.pdf'));
    const travForm = makeForm('../../../evil;whoami|cat.pdf', 'application/pdf', validPdf);
    const rTrav = await built.app.inject({
      method: 'POST',
      url: '/api/v1/uploads?toolSlug=ai-pdf-summarizer',
      headers: { 'content-type': travForm.contentType },
      payload: travForm.body,
    });
    assert.equal(rTrav.statusCode, 201);
    const travDto = rTrav.json() as { fileId: string; filename: string };
    assert.equal(travDto.filename.includes('..'), false);
    assert.equal(travDto.filename.includes('/'), false);

    // 3. SSRF blocking on HTML-to-PDF URLs
    for (const ssrfTarget of ['http://127.0.0.1:4000/api/v1/health', 'http://169.254.169.254/latest', 'http://localhost:3000', 'file:///etc/passwd']) {
      const rSsrf = await built.app.inject({
        method: 'POST',
        url: '/api/v1/jobs',
        payload: { toolSlug: 'html-to-pdf', fileIds: [], options: { sourceType: 'url', url: ssrfTarget } },
      });
      assert.equal(rSsrf.statusCode, 400);
      assert.equal((rSsrf.json() as { error: string }).error, 'SSRF_BLOCKED');
    }

    // 4. External AI call without explicit user consent rejected
    const rAiNoConsent = await built.app.inject({
      method: 'POST',
      url: '/api/v1/jobs',
      payload: {
        toolSlug: 'ai-pdf-summarizer',
        fileIds: [travDto.fileId],
        options: { engine: 'external_ai', aiConsentAccepted: false },
      },
    });
    assert.equal(rAiNoConsent.statusCode, 400);
    assert.equal((rAiNoConsent.json() as { error: string }).error, 'AI_CONSENT_REQUIRED');

    // 5. CSRF Origin mismatch rejected HTTP 403
    const rCsrf = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: { origin: 'https://attacker.example.com' },
    });
    assert.equal(rCsrf.statusCode, 403);

    // 6. Auth brute-force lockout after 5 wrong login attempts
    built.auth.registerUser({ email: 'victim@example.invalid', password: 'StrongPassword#1', displayName: 'Victim' });
    for (let i = 0; i < 5; i++) {
      await built.app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'victim@example.invalid', password: 'WrongPassword' },
      });
    }
    const lockedLogin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'victim@example.invalid', password: 'StrongPassword#1' },
    });
    assert.equal(lockedLogin.statusCode, 423);

    // 7. Automatic TTL retention sweep purges expired uploads
    built.db.run("UPDATE uploaded_files SET expires_at = '2020-01-01T00:00:00.000Z' WHERE id = ?", travDto.fileId);
    const swept = built.vault.sweepExpired(built.db);
    assert.ok(swept.deletedUploads >= 1);
  } finally {
    await built.stopTimers();
    await built.app.close();
    resetDatabaseForTests();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});
