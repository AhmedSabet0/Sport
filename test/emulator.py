"""Walks through the app on a running emulator and saves screenshots plus the logs that matter.

python3 test/emulator.py APP.apk OUT_DIR
"""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

apk, out = sys.argv[1], Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
PACKAGE = "com.ahmedsabet.sport"
report = []


def adb(*args, binary=False, check=False):
    r = subprocess.run(["adb", *args], capture_output=True, timeout=120, check=check)
    return r.stdout if binary else r.stdout.decode(errors="replace")


def note(text):
    print(text, flush=True)
    report.append(text)


def nodes():
    for _ in range(4):
        adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
        xml = adb("exec-out", "cat", "/sdcard/ui.xml")
        try:
            return list(ET.fromstring(xml[xml.index("<") :]).iter("node"))
        except (ValueError, ET.ParseError):
            time.sleep(1)
    return []


def find(text, exact=True):
    for n in nodes():
        for key in ("text", "content-desc"):
            v = n.get(key) or ""
            if v == text or (not exact and text in v):
                x0, y0, x1, y1 = map(int, re.findall(r"\d+", n.get("bounds")))
                return (x0 + x1) // 2, (y0 + y1) // 2
    return None


def tap(text, exact=True, wait=1.5, tries=6, optional=False):
    for i in range(tries):
        p = find(text, exact)
        if p:
            adb("shell", "input", "tap", str(p[0]), str(p[1]))
            time.sleep(wait)
            return True
        time.sleep(1)
        if i == 3:
            adb("shell", "input", "swipe", "500", "1700", "500", "900", "300")
    note(f"{'skipped' if optional else 'NOT FOUND'}: {text}")
    return False


def shot(name, wait=1.0):
    time.sleep(wait)
    (out / f"{name}.png").write_bytes(adb("exec-out", "screencap", "-p", binary=True))


def link(path, wait=3.0):
    adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", f"sport://{path}", PACKAGE)
    time.sleep(wait)


def notifications():
    text = adb("shell", "dumpsys", "notification", "--noredact")
    found = []
    for block in text.split("NotificationRecord(")[1:]:
        if f"pkg={PACKAGE}" in block[:400] or PACKAGE in block[:400]:
            title = re.search(r"android\.title=(?:String|SpannableString)? ?\(?([^)\n]*)", block)
            body = re.search(r"android\.text=(?:String|SpannableString)? ?\(?([^)\n]*)", block)
            found.append(f"{title.group(1) if title else '?'} | {body.group(1) if body else '?'}")
    return sorted(set(found))


try:
    adb("wait-for-device")
    adb("install", "-r", "-g", apk, check=True)
    # -g also grants notifications; the app asks for them itself on a real phone.
    adb("logcat", "-c")
    adb("shell", "am", "start", "-W", "-n", f"{PACKAGE}/.MainActivity")
    time.sleep(12)
    shot("01-first-start")
    tap("Choose the machines in your gym")
    shot("02-one-by-one", 2)
    tap("All machines")
    shot("03-all-machines", 2)
    for name in ("Dumbbells", "Barbell & Plates", "Adjustable Bench"):
        tap(name, wait=1.0)
    shot("04-ticked")
    tap("Cables")
    tap("Cable Station", wait=1.0)
    link("gym")
    shot("06-gym", 2)
    link("start?focus=chest")
    shot("07-start", 2)
    tap("Quick build", wait=2, tries=2, optional=True) or tap("Build my workout", wait=2)
    shot("08-plan", 2)
    tap("Swap")
    shot("09-swap", 2)
    adb("shell", "input", "keyevent", "4")
    time.sleep(1)
    tap("How to")
    shot("10-how-to", 2)
    tap("Muscles it works", wait=2)
    shot("10b-muscles", 1)
    adb("shell", "input", "swipe", "500", "1900", "500", "700", "400")
    shot("10c-muscle-list", 2)
    tap("Show Triceps", wait=2)
    adb("shell", "input", "swipe", "500", "900", "500", "1900", "400")
    shot("10d-triceps", 2)
    adb("shell", "input", "keyevent", "4")
    time.sleep(1)
    tap("Start workout", wait=5)
    shot("11-workout", 2)
    tap("Show the muscles of", exact=False, wait=2)
    shot("11b-muscles-in-workout", 2)
    adb("shell", "input", "keyevent", "4")
    time.sleep(1)
    note("after start: " + " || ".join(notifications()))
    tap("Log set 1", wait=2)
    shot("12-rest", 1)
    note("resting: " + " || ".join(notifications()))
    adb("shell", "input", "keyevent", "3")
    adb("shell", "cmd", "statusbar", "expand-notifications")
    shot("13-notification-shade", 2)
    adb("shell", "cmd", "statusbar", "collapse")
    service = adb("shell", "dumpsys", "activity", "services", PACKAGE)
    note("foreground service: " + ("yes" if "isForeground=true" in service else "NO"))
    note("alarms: " + str(len(re.findall(rf"\b{re.escape(PACKAGE)}\b", adb("shell", "dumpsys", "alarm")))))
    # The rest is at most 150 s: wait for the real alarm with the app in the background.
    for _ in range(18):
        time.sleep(10)
        if any("Rest is over" in n for n in notifications()):
            break
    note("rest over: " + " || ".join(notifications()))
    adb("shell", "cmd", "statusbar", "expand-notifications")
    shot("14-rest-over", 2)
    adb("shell", "cmd", "statusbar", "collapse")

    # Forgotten workout: jump three hours ahead and open the app again.
    adb("root")
    time.sleep(3)
    adb("shell", "settings", "put", "global", "auto_time", "0")
    ahead = adb("shell", "date", "-d", "@$(( $(date +%s) + 10800 ))", "+%m%d%H%M%Y.%S").strip()
    adb("shell", "date", ahead)
    time.sleep(8)
    note("three hours later: " + " || ".join(notifications()))
    adb("shell", "cmd", "statusbar", "expand-notifications")
    shot("15-forgotten", 2)
    adb("shell", "cmd", "statusbar", "collapse")
    adb("shell", "am", "start", "-W", "-n", f"{PACKAGE}/.MainActivity")
    time.sleep(4)
    link("")
    shot("16-ended-by-itself", 2)
    note("after ending: " + " || ".join(notifications()))
    for name in ("watch", "notifications", "settings", "train", "progress"):
        link(name)
        shot(f"17-{name}", 1.5)
    link("watch")
    tap("Find my watch", wait=4)
    shot("18-find-watch")
finally:
    log = adb("logcat", "-d", "-v", "time")
    keep = [l for l in log.splitlines() if re.search(r"AndroidRuntime|ReactNativeJS|WorkoutLive|FATAL|ForegroundService|BleManager", l)]
    (out / "log.txt").write_text("\n".join(keep[-400:]))
    (out / "report.txt").write_text("\n".join(report))
    note(f"alive: {adb('shell', 'pidof', PACKAGE).strip() or 'NO'}")
    (out / "report.txt").write_text("\n".join(report))
