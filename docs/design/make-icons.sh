#!/bin/zsh
# Makes the app's icons and splash from the logo of brand.mjs, with headless Chrome.
# Run it from the repo's root after the logo or its colours change: docs/design/make-icons.sh
set -e
here=${0:A:h}; out=${here:h:h}/apps/mobile/assets
node "$here/brand.mjs"
chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

# icon <out.png> <size> <share of the size the logo takes> <ground: css background or none> <logo's file> <css>
icon() {
  local side=$(( $2 * $3 )) page="$tmp/${1:r}.html"
  cat > "$page" <<HTML
<!doctype html><style>html,body{position:relative;margin:0;width:$2px;height:$2px;${4:+background:$4}}img{position:absolute;left:50%;top:50%;width:${side}px;height:${side}px;transform:translate(-50%,-50%);${6:-}}</style>
<img src="file://$here/brand/${5:-logo}.svg">
HTML
  "$chrome" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files --user-data-dir="$tmp/${1:r}" --default-background-color=00000000 \
    --force-device-scale-factor=1 --window-size=$2,$2 --screenshot="$out/$1" "file://$page" >/dev/null 2>&1
}
ground='radial-gradient(circle at 50% 118%,#1c2d52,#0b1326 62%,#060b17)'
glow='filter:drop-shadow(0 0 40px rgba(212,79,176,.32))'
icon icon.png 1024 0.86 "$ground" '' "$glow" &
icon icon-tinted.png 1024 0.86 '#000' logo-one-colour &
icon splash-icon.png 512 1 &
icon android-icon-foreground.png 1024 0.54 &
icon android-icon-monochrome.png 1024 0.54 '' logo-one-colour &
wait
icon notification-icon.png 96 1 '' logo-one-colour &    # Android draws it as a silhouette
icon favicon.png 64 1 &
wait
ls -1 "$out"
