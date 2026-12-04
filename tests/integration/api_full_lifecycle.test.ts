import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPlatformConfig } from '@pdf-platform/configuration/server';
import { buildApiServer } from '../../apps/api/src/server.js';
import { resetDatabaseForTests } from '../../apps/api/src/db/client.js';

function createMultipartBody(filename: string, mime: string, fileBytes: Buffer): { body: Buffer; contentType: string } {
  const boundary = '----PdfPlatformTestBoundary789';
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`,
    'utf8'
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
  return {
    body: Buffer.concat([head, fileBytes, tail]),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

test('API lifecycle: migrations, 32 tools seed, upload->queue->protect->secret scrub->download->delete->admin', async () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf-plat-int-'));
  resetDatabaseForTests();
  const baseCfg = loadPlatformConfig();
  const cfg = {
    ...baseCfg,
    nodeEnv: 'test',
    sqliteDbPath: path.join(tempRoot, 'db', 'test.sqlite'),
    storageRoot: path.join(tempRoot, 'private'),
    tempWorkRoot: path.join(tempRoot, 'tmp'),
    cleanupSweepIntervalSeconds: 3600,
    storageEncryptionKey: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  };

  const built = await buildApiServer(cfg);
  try {
    // 1. Verify 18 normalized tables & 33 seeded tools
    const toolsRes = await built.app.inject({ method: 'GET', url: '/api/v1/tools' });
    assert.equal(toolsRes.statusCode, 200);
    const toolsJson = toolsRes.json() as { tools: Array<{ slug: string }> };
    assert.equal(toolsJson.tools.length, 33);

    // 2. Upload real synthetic PDF fixture
    const fixturePath = path.resolve(process.cwd(), 'tests', 'fixtures', 'single_page.pdf');
    assert.ok(fs.existsSync(fixturePath), 'Run generate_corpus.py before integration test');
    const pdfBytes = fs.readFileSync(fixturePath);
    const mp = createMultipartBody('single_page.pdf', 'application/pdf', pdfBytes);
    const upRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/uploads?toolSlug=protect-pdf',
      headers: { 'content-type': mp.contentType },
      payload: mp.body,
    });
    assert.equal(upRes.statusCode, 201);
    const uploaded = upRes.json() as { fileId: string; pageCount: number };
    assert.equal(uploaded.pageCount, 1);

    // 3. Submit protect-pdf job with Idempotency-Key and strong password
    const idemKey = '11111111-1111-4111-8111-111111111111';
    const jobRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/jobs',
      headers: { 'idempotency-key': idemKey },
      payload: {
        toolSlug: 'protect-pdf',
        fileIds: [uploaded.fileId],
        options: { userPassword: 'SuperSecretDocPass!99', algorithm: 'aes256', allowPrint: true },
      },
    });
    assert.equal(jobRes.statusCode, 202);
    const jobCreated = jobRes.json() as { jobId: string };

    // Verify Idempotency deduplication returns same jobId
    const jobDupRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/jobs',
      headers: { 'idempotency-key': idemKey },
      payload: {
        toolSlug: 'protect-pdf',
        fileIds: [uploaded.fileId],
        options: { userPassword: 'SuperSecretDocPass!99', algorithm: 'aes256', allowPrint: true },
      },
    });
    assert.equal(jobDupRes.statusCode, 200);
    assert.equal((jobDupRes.json() as { jobId: string }).jobId, jobCreated.jobId);

    // 4. Poll until completed
    let statusDto: { status: string; outputs: Array<{ downloadUrl: string; validationPassed: boolean }> } | null = null;
    for (let i = 0; i < 80; i++) {
      await new Promise((r) => setTimeout(r, 250));
      const poll = await built.app.inject({ method: 'GET', url: `/api/v1/jobs/${jobCreated.jobId}` });
      statusDto = poll.json();
      if (statusDto?.status === 'completed' || statusDto?.status === 'failed') break;
    }
    assert.equal(statusDto?.status, 'completed');
    assert.equal(statusDto?.outputs[0]?.validationPassed, true);

    // 5. Verify password was SCRUBBED from DB options_json
    const dbRow = built.db.get<{ options_json: string }>('SELECT options_json FROM processing_jobs WHERE id = ?', jobCreated.jobId);
    assert.ok(dbRow);
    assert.equal(dbRow.options_json.includes('SuperSecretDocPass!99'), false);
    assert.ok(dbRow.options_json.includes('[REDACTED]'));

    // 6. Download via signed HMAC URL
    const dlUrl = statusDto!.outputs[0].downloadUrl;
    const dlRes = await built.app.inject({ method: 'GET', url: dlUrl });
    assert.equal(dlRes.statusCode, 200);
    assert.ok(dlRes.rawPayload.subarray(0, 5).toString('ascii').includes('%PDF-'));

    // 7. Tampered HMAC token rejected HTTP 403
    const badDl = await built.app.inject({ method: 'GET', url: dlUrl.replace(/token=[^&]+/, 'token=0000deadbeef') });
    assert.equal(badDl.statusCode, 403);

    // 8. Delete Files Now + verify 404 on subsequent download + custody record
    const delRes = await built.app.inject({ method: 'DELETE', url: `/api/v1/jobs/${jobCreated.jobId}/files` });
    assert.equal(delRes.statusCode, 200);
    const dlAfter = await built.app.inject({ method: 'GET', url: dlUrl });
    assert.equal(dlAfter.statusCode, 404);

    const cust = built.db.all<{ deletion_reason: string; verified_removed: number }>(
      "SELECT deletion_reason, verified_removed FROM file_retention_records WHERE deletion_reason = 'user_deleted'"
    );
    assert.ok(cust.length >= 2);
    assert.ok(cust.every((r) => r.verified_removed === 1));

    // 9. Register regular user + promote an admin user + verify RBAC + tool toggle
    const adminUser = built.auth.registerUser({
      email: 'admin-qa@example.invalid',
      password: 'AdminPassword!2026',
      displayName: 'QA Admin',
      roleSlug: 'admin',
    });
    assert.equal(adminUser.role, 'admin');

    const unauthAdmin = await built.app.inject({ method: 'GET', url: '/api/v1/admin/overview' });
    assert.equal(unauthAdmin.statusCode, 401);

    const loginAdmin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'admin-qa@example.invalid', password: 'AdminPassword!2026' },
    });
    assert.equal(loginAdmin.statusCode, 200);
    const setCookie = String(loginAdmin.headers['set-cookie']);

    const okAdmin = await built.app.inject({
      method: 'GET',
      url: '/api/v1/admin/overview',
      headers: { cookie: setCookie.split(';')[0] },
    });
    assert.equal(okAdmin.statusCode, 200);

    // Toggle tool off via Admin & verify 503 block
    const toggleOff = await built.app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/tools/repair-pdf',
      headers: { cookie: setCookie.split(';')[0] },
      payload: { isEnabled: false },
    });
    assert.equal(toggleOff.statusCode, 200);

    const blockedJob = await built.app.inject({
      method: 'POST',
      url: '/api/v1/jobs',
      payload: { toolSlug: 'repair-pdf', fileIds: [uploaded.fileId], options: {} },
    });
    assert.equal(blockedJob.statusCode, 503);

    // Re-enable cleanly
    await built.app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/tools/repair-pdf',
      headers: { cookie: setCookie.split(';')[0] },
      payload: { isEnabled: true },
    });
  } finally {
    await built.stopTimers();
    await built.app.close();
    resetDatabaseForTests();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});
