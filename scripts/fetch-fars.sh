#!/usr/bin/env bash
# Downloads and unzips the NHTSA FARS national CSV files into ../rawdata/<year>/.
# Usage: scripts/fetch-fars.sh [first-year] [last-year]   (default 2020 2024)
set -euo pipefail
first="${1:-2020}"; last="${2:-2024}"
root="$(cd "$(dirname "$0")/.." && pwd)/../rawdata"
for y in $(seq "$first" "$last"); do
  mkdir -p "$root/$y"
  zip="$root/$y/FARS${y}NationalCSV.zip"
  [ -f "$zip" ] || curl -fL --retry 3 -o "$zip" "https://static.nhtsa.gov/nhtsa/downloads/FARS/${y}/National/FARS${y}NationalCSV.zip"
  unzip -oq "$zip" -d "$root/$y"   # the zip holds a FARS<year>NationalCSV folder
done
echo "FARS ${first}-${last} ready in $root"
