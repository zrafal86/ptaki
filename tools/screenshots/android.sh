#!/bin/bash
# Użycie: android.sh <urządzenie adb> <katalog wyjściowy>
set -e
export PATH=~/Library/Android/sdk/platform-tools:$PATH ANDROID_HOME=~/Library/Android/sdk
D=$1; OUT=$(cd "$(dirname "$2")" && pwd)/$(basename "$2"); SH=$(cd "$(dirname "$0")" && pwd)
cd "$SH/../.."
npm run sync >/dev/null 2>&1
P=android/app/src/main/assets/public
cp $SH/seed.js $SH/tour.js $P/js/
sed -i '' 's|<script src="js/app.js"></script>|<script src="js/seed.js"></script><script src="js/app.js"></script><script src="js/tour.js"></script>|' $P/index.html
(cd android && ./gradlew -q assembleDebug >/dev/null 2>&1)
adb -s $D wait-for-device
until [ "$(adb -s $D shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; do sleep 3; done
sleep 5
adb -s $D shell input keyevent KEYCODE_WAKEUP; adb -s $D shell wm dismiss-keyguard || true
adb -s $D shell settings put global sysui_demo_allowed 1
for c in "enter" "clock -e hhmm 0941" "battery -e level 100 -e plugged false" "network -e wifi show -e level 4 -e mobile show -e datatype none -e level 4" "notifications -e visible false"; do
  set -- $c; cmd=$1; shift
  adb -s $D shell am broadcast -a com.android.systemui.demo -e command $cmd "$@" >/dev/null
done
adb -s $D uninstall pl.inzordaz.rafal.ptaki >/dev/null 2>&1 || true
adb -s $D install android/app/build/outputs/apk/debug/app-debug.apk >/dev/null
mkdir -p $OUT
adb -s $D logcat -c
adb -s $D shell am start -n pl.inzordaz.rafal.ptaki/.MainActivity >/dev/null
seen=""
for i in $(seq 1 240); do
  sleep 0.5
  for name in $(adb -s $D logcat -d | grep -o "SHOT [0-9a-z-]*" | awk '{print $2}'); do
    case " $seen " in *" $name "*) continue;; esac
    seen="$seen $name"
    [ "$name" = "done" ] && break 3
    sleep 0.8; adb -s $D exec-out screencap -p > $OUT/$name.png; echo "zrzut $name"
  done
done
adb -s $D shell am broadcast -a com.android.systemui.demo -e command exit >/dev/null
npm run sync >/dev/null 2>&1
