#!/bin/bash
# VW-08 Part 4: the walks' recordings as the three films in design/audits/vw/films/. Run after the walks, with PV_FILM_DIR set for them:
#   PV_FILM_DIR=/tmp/films npx playwright test e2e/viewers && e2e/viewers/films.sh
# Each film is the desktop walks, then the phone's, one after another. 30 frames a second, H.264 `-preset veryfast`.
set -euo pipefail
at=design/audits/vw
film() {
  local out=$1; shift
  local inputs=() chain="" joined="" n=0
  for part in "$@"; do
    inputs+=(-i "$part")
    chain+="[$n:v]fps=30,scale=1440:900:force_original_aspect_ratio=decrease,pad=1440:900:-1:-1:black,setsar=1[v$n];"
    joined+="[v$n]"
    n=$((n + 1))
  done
  ffmpeg -y -loglevel error "${inputs[@]}" -filter_complex "$chain${joined}concat=n=$n:v=1[out]" -map "[out]" -c:v libx264 -preset veryfast -crf 28 -pix_fmt yuv420p -movflags +faststart "$at/films/$out.mp4"
  rm "$@"
}
film suggestions $at/films/suggestions/{desktop,phone}.mp4
film five-viewers $at/films/[1-5]-*/desktop.mp4 $at/films/[1-5]-*/phone.mp4
film panels $at/panels/*/desktop.mp4 $at/panels/*/phone.mp4
rmdir $at/panels/*/
