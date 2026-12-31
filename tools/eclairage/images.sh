#!/bin/sh
# Les planches du banc en PNG : images.sh <dossier> [zoom]
for f in "$1"/*.svg; do rsvg-convert -z "${2:-1}" "$f" -o "${f%.svg}.png"; done
