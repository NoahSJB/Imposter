#!/bin/sh
# Erzeugt die PNG-Icons der PWA aus den SVG-Vorlagen in design/.
# Benötigt rsvg-convert (Paket „librsvg2-bin“ bzw. „librsvg“).
set -eu
cd "$(dirname "$0")/.."
mkdir -p public/icons
rsvg-convert -w 192 -h 192 design/icon.svg -o public/icons/icon-192.png
rsvg-convert -w 512 -h 512 design/icon.svg -o public/icons/icon-512.png
rsvg-convert -w 512 -h 512 design/icon-maskable.svg -o public/icons/icon-maskable-512.png
rsvg-convert -w 180 -h 180 design/icon.svg -o public/apple-touch-icon.png
echo "Icons erzeugt."
