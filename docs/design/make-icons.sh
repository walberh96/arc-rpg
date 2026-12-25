#!/bin/zsh
# Makes the app's icons and splash from the mark (an open arc in the ramp's colours), with headless Chrome.
# Run it from the repo's root after the mark or its colours change: docs/design/make-icons.sh
set -e
here=${0:A:h}; out=${here:h:h}/apps/mobile/assets
chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

# icon <out.png> <size> <share of the size the arc takes> <ground: css background or none> <stroke>
icon() {
  local ramp='<linearGradient id="r" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3f7bff"/><stop offset=".5" stop-color="#d44fb0"/><stop offset="1" stop-color="#ffb02e"/></linearGradient>'
  local stroke=${5:-url(#r)} side=$(( $2 * $3 ))
  # The arc's own box is 53 wide, stroke included, centred on 44, 49 of its 88 grid.
  cat > "$tmp/icon.html" <<HTML
<!doctype html><style>html,body{position:relative;margin:0;width:$2px;height:$2px;${4:+background:$4}}svg{position:absolute;left:50%;top:50%;width:${side}px;height:${side}px;transform:translate(-50%,-50%);${6:-}}</style>
<svg viewBox="17 22 54 54" fill="none"><defs>$ramp</defs><path d="M22 50A22 22 0 1 1 46 71" stroke="$stroke" stroke-width="9" stroke-linecap="round"/></svg>
HTML
  "$chrome" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$tmp/profile" --default-background-color=00000000 \
    --force-device-scale-factor=1 --window-size=$2,$2 --screenshot="$out/$1" "file://$tmp/icon.html" >/dev/null 2>&1
}
ground='radial-gradient(circle at 50% 118%,#1c2d52,#0b1326 62%,#060b17)'
glow='filter:drop-shadow(0 0 46px rgba(212,79,176,.45))'
icon icon.png 1024 0.58 "$ground" '' "$glow"
icon icon-tinted.png 1024 0.58 '#000' '#fff'
icon splash-icon.png 512 0.9
icon android-icon-foreground.png 1024 0.4
icon android-icon-monochrome.png 1024 0.4 '' '#fff'
icon notification-icon.png 96 0.9 '' '#fff'    # Android draws it as a silhouette
icon favicon.png 64 0.9
rm -f "$out/android-icon-background.png"    # a flat colour in app.json
ls -1 "$out"
