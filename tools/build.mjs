// Vercel runs this on every push. It copies site/ to the path the page is served from: anudeepb.tech forwards /hackathon/sentry-devto here.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const path = '/hackathon/sentry-devto', out = 'dist' + path;
rmSync('dist/hackathon', { recursive: true, force: true });
cpSync('site', out, { recursive: true, filter: f => !f.endsWith('build.py') });
const page = readFileSync(out + '/index.html', 'utf8')
  .replace(/(href|src)="([a-z./0-9-]+\.(?:css|js|svg|woff2))"/g, `$1="${path}/$2"`)
  .replace('content="og.png"', `content="https://anudeepb.tech${path}/og.png"`);
writeFileSync(out + '/index.html', page);
