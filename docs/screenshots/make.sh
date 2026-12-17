#!/bin/zsh
# Makes the screenshots of this folder from the phone mockup, with headless Chrome:
# one WebP per scene (the phone alone, on a transparent ground, 2x) and the README's banner.
# Run it from the repo's root after the mockup changes: docs/screenshots/make.sh
set -e
here=${0:A:h}; root=${here:h:h}
chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
shot() {  # shot <url> <width> <height> <scale> <out.png>
  "$chrome" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$tmp/profile" --default-background-color=00000000 \
    --force-device-scale-factor=$4 --window-size=$2,$3 --virtual-time-budget=5000 --screenshot="$5" "$1" >/dev/null 2>&1
}
for scene in welcome today quest ready reward character examday levelup lock; do
  shot "file://$root/docs/design/phone-mockup.html?shot#$scene" 800 872 2 "$tmp/$scene.png"
  sips -c 1744 836 "$tmp/$scene.png" >/dev/null          # the phone and its frame, cut from the centre
  cwebp -quiet -q 90 -alpha_q 100 "$tmp/$scene.png" -o "$here/$scene.webp"
done
shot "file://$here/banner.html" 1600 760 1 "$tmp/banner.png"
cwebp -quiet -q 92 "$tmp/banner.png" -o "$here/banner.webp"
ls -1 "$here"/*.webp | wc -l | xargs echo "screenshots:"
