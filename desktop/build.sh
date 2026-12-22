#!/bin/sh
# Builds ../download/NightOwl.exe from ../play. Needs Go; works on Linux, Mac or Windows (Git Bash).
set -e
cd "$(dirname "$0")"
rm -rf game
cp -r ../play game
cp -r lib game/lib
# Use the built-in copies of the 3D engine and fonts, so the game runs offline.
sed -e 's|https://cdn.jsdelivr.net/npm/three@0.170.0/|./lib/three/|g' \
    -e '/rel="preconnect"/d' \
    -e 's|https://fonts.googleapis.com/css2[^"]*|lib/fonts/fonts.css|' ../play/index.html > game/index.html
! grep -n 'https://' game/index.html
go run github.com/tc-hib/go-winres@v0.3.3 make --arch amd64
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui" -o ../download/NightOwl.exe .
ls -l ../download/NightOwl.exe
