#!/bin/sh
# Prints the port the make commands use: the first one from 3000 that Fun Day is already on, or that no other app
# uses in WSL or Windows. A Windows app on a port takes localhost:<port> in the browser, so both sides are checked.
win=$(powershell.exe -NoProfile -Command '(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue).LocalPort' 2>/dev/null | tr -d '\r')
wsl=$(ss -Hltn 2>/dev/null | awk '{ n = split($4, a, ":"); print a[n] }')
p=3000
while [ "$p" -lt 3100 ]; do
  curl -fs -m 2 "http://localhost:$p/api/games" 2>/dev/null | grep -q '"games"' && break
  printf '%s\n%s\n' "$win" "$wsl" | grep -qx "$p" || break
  p=$((p + 1))
done
echo "$p"
