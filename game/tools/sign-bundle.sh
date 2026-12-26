#!/bin/sh
# Fetches the bundle the workflow built and signs it with the upload key.
# Usage: tools/sign-bundle.sh <key.jks> <file with the password> <out.aab>
set -eu
key=$1 pass=$2 out=$3
dir=$(mktemp -d)
git fetch -q origin game-bundle
for f in $(git ls-tree --name-only FETCH_HEAD); do git show "FETCH_HEAD:$f" > "$dir/$f"; done
cat "$dir/built-from.txt"
cat "$dir"/tipatip.aab.* > "$out"
# Gradle signs with the public debug key. Play wants one signature only.
zip -qd "$out" 'META-INF/*.SF' 'META-INF/*.RSA' 'META-INF/MANIFEST.MF' || true
jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore "$key" -storepass:file "$pass" "$out" upload > /dev/null
jarsigner -verify "$out" | head -2
rm -r "$dir"
