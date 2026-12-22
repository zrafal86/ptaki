#!/bin/bash
# Użycie: ios.sh <UDID> <katalog wyjściowy>
set -e
U=$1; OUT=$(cd "$(dirname "$2")" && pwd)/$(basename "$2"); SH=$(cd "$(dirname "$0")" && pwd)
cd "$SH/../.."
npm run sync >/dev/null 2>&1
P=ios/App/App/public
cp $SH/seed.js $SH/tour.js $P/js/
sed -i '' 's|<script src="js/app.js"></script>|<script src="js/seed.js"></script><script src="js/app.js"></script><script src="js/tour.js"></script>|' $P/index.html
xcrun simctl boot $U 2>/dev/null || true
xcrun simctl bootstatus $U -b >/dev/null
xcrun simctl status_bar $U override --time "9:41" --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularMode active --cellularBars 4
npx cap run ios --target $U --no-sync >/dev/null 2>&1
xcrun simctl terminate $U pl.inzordaz.rafal.ptaki 2>/dev/null || true
mkdir -p $OUT; LOG=$OUT/console.txt; : > $LOG
xcrun simctl launch --console-pty $U pl.inzordaz.rafal.ptaki > $LOG 2>&1 &
seen=""
for i in $(seq 1 240); do
  sleep 0.5
  for name in $(grep -o "SHOT [0-9a-z-]*" $LOG | awk '{print $2}'); do
    case " $seen " in *" $name "*) continue;; esac
    seen="$seen $name"
    [ "$name" = "done" ] && break 3
    sleep 0.8; xcrun simctl io $U screenshot $OUT/$name.png >/dev/null 2>&1; echo "zrzut $name"
  done
done
xcrun simctl terminate $U pl.inzordaz.rafal.ptaki 2>/dev/null || true
xcrun simctl status_bar $U clear
npm run sync >/dev/null 2>&1   # usuwa skrypty z kopii w projekcie
