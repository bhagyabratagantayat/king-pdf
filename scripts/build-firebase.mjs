import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const env = {
  ...process.env,
  NODE_ENV: 'production',
  NEXT_OUTPUT_MODE: 'export',
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME || 'KING PDF',
  NEXT_PUBLIC_APP_TAGLINE: process.env.NEXT_PUBLIC_APP_TAGLINE || 'Free Online PDF Tools, Converter and Editor',
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || 'https://kingpdf.web.app',
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL || '',
  NEXT_PUBLIC_CLARITY_PROJECT_ID: process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID || 'znwza9zcym',
};

for (const cmd of [
  'npm run build --workspace=@pdf-platform/shared',
  'npm run build --workspace=@pdf-platform/configuration',
  'npm run build --workspace=@pdf-platform/validation',
  'npm run build --workspace=@pdf-platform/web',
]) {
  console.log(`> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', env });
}

const exportSrc = path.resolve(process.cwd(), 'apps', 'web', '.next-export');
const outDest = path.resolve(process.cwd(), 'apps', 'web', 'out');
if (!fs.existsSync(exportSrc)) {
  throw new Error(`Expected static export output directory not found: ${exportSrc}`);
}
fs.rmSync(outDest, { recursive: true, force: true });
fs.cpSync(exportSrc, outDest, { recursive: true });
console.log(`Synced static export cleanly to ${outDest}`);
