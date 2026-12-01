#!/usr/bin/env bash
# Kör en gång (Git Bash). Skapar nyckeln som signerar varje APK och sparar den som GitHub-hemligheter.
# En kopia sparas i ~/min-vag-signering – behåll den; utan samma nyckel kan uppdateringar inte installeras över den gamla appen.
set -e
GH="${GH:-gh}"; command -v "$GH" >/dev/null || GH="/c/Program Files/GitHub CLI/gh.exe"
D="$HOME/min-vag-signering"; mkdir -p "$D"
command -v cygpath >/dev/null && D="$(cygpath -m "$D")"  # Windows-openssl vill ha C:/…-sökvägar
if [ ! -f "$D/minvag.p12" ]; then
  PW=$(openssl rand -hex 24)
  MSYS_NO_PATHCONV=1 openssl req -x509 -newkey rsa:2048 -nodes -keyout "$D/key.pem" -out "$D/cert.pem" -days 10950 -subj "/CN=Min vag"
  openssl pkcs12 -export -inkey "$D/key.pem" -in "$D/cert.pem" -name minvag -out "$D/minvag.p12" -passout "pass:$PW" -keypbe AES-256-CBC -certpbe AES-256-CBC -macalg sha256
  rm "$D/key.pem" "$D/cert.pem"; printf '%s' "$PW" > "$D/losenord.txt"
fi
cd "$(dirname "$0")/.."
base64 -w0 "$D/minvag.p12" | "$GH" secret set KEYSTORE_BASE64
"$GH" secret set KEYSTORE_PASSWORD < "$D/losenord.txt"
"$GH" workflow run apk.yml
echo "Klart. APK:n byggs nu – om ett par minuter: https://github.com/Boogeydaman/min-vag/releases/download/apk/min-vag.apk"
