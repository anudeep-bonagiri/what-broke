#!/bin/sh
# Keep the Vercel project disconnected from GitHub: a push would deploy the raw repo, which has no page at this path.
# Copies site/ to the path it is served from and deploys it. anudeepb.tech forwards /hackathon/sentry-devto here.
set -e
cd "$(dirname "$0")/.."
P=/hackathon/sentry-devto
mkdir -p dist$P
rsync -a --delete --exclude build.py site/ dist$P/
perl -pi -e 's#(href|src)="(?!https?:|\#)([a-z./0-9-]+\.(?:css|js|svg|woff2))"#$1="'$P'/$2"#g; s#content="og\.png"#content="https://anudeepb.tech'$P'/og.png"#' dist$P/index.html
cat > dist/vercel.json <<J
{ "cleanUrls": true, "redirects": [{ "source": "/", "destination": "$P", "permanent": false }],
  "headers": [{ "source": "$P/fonts/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] }] }
J
[ "$1" = "--build-only" ] || (cd dist && vercel deploy --prod --yes)
