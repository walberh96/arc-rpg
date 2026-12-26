#!/bin/zsh
# Makes the README's pictures from the app itself, on the booted "Rankborn" simulator with the stack up. It starts the demo
# character over and plays its day (app.yaml), frames what it took, draws the moving figures and builds the banner.
#   docs/screenshots/make.sh             everything
#   docs/screenshots/make.sh frame <png> <name> [radius]    only frames a picture taken by hand: the Lock Screen, the watches (a round one: 200), Android
set -e
here=${0:A:h}; root=${here:h:h}
chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

shot() {  # shot <page> <width> <height> <scale> <out.png>
  "$chrome" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files --user-data-dir="$tmp/profile" --default-background-color=00000000 \
    --force-device-scale-factor=$4 --window-size=$2,$3 --virtual-time-budget=5000 --screenshot="$5" "$1" >/dev/null 2>&1
}
frame() {  # frame <in.png> <name> [radius]: 400 wide at 2x, in the line of the design's panels
  local w h; w=$(sips -g pixelWidth "$1" | awk 'END{print $2}'); h=$(sips -g pixelHeight "$1" | awk 'END{print $2}')
  print -r -- "<body style='margin:0'><img src='file://${1:A}' style='display:block;box-sizing:border-box;width:400px;border:3px solid #4f6fae;border-radius:${3:-54}px'>" > "$tmp/frame.html"
  shot "file://$tmp/frame.html" 400 $(( (394 * h + w / 2) / w + 6 )) 2 "$tmp/$2.png"
  cwebp -quiet -q 88 -alpha_q 100 "$tmp/$2.png" -o "$here/$2.webp"
}
if [[ $1 == frame ]]; then frame "$2" "$3" "$4"; exit; fi

phone=$(xcrun simctl list devices booted -j | python3 -c "import json,sys; print(next(d['udid'] for v in json.load(sys.stdin)['devices'].values() for d in v if d['name']=='Rankborn'))")
cd "$root"; pnpm -s demo
xcrun simctl status_bar $phone override --time 9:41 --batteryState discharging --batteryLevel 100 --cellularBars 4 --wifiBars 3
maestro --udid $phone test --test-output-dir "$tmp/run" "$here/app.yaml"
xcrun simctl status_bar $phone clear
for png in "$tmp"/run/**/takeScreenshot/*.png; do frame "$png" "${png:t:r}"; done
node "$here/figures.ts"
shot "file://$here/banner.html" 1600 760 1 "$tmp/banner.png"
cwebp -quiet -q 92 "$tmp/banner.png" -o "$here/banner.webp"
