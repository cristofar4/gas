#!/usr/bin/env bash
# Mux the rendered frames with the audio mix.
#   ./encode.sh FRAMES_DIR MIX_WAV OUT_DIR
set -euo pipefail
FR=${1:?frames dir}; WAV=${2:?mix.wav}; OUT=${3:?out dir}
mkdir -p "$OUT"
ffmpeg -y -loglevel error -stats -framerate 30 -i "$FR/%05d.jpg" -i "$WAV" \
  -map 0:v -map 1:a -c:v libx264 -preset slow -crf 20 -maxrate 10M -bufsize 20M -pix_fmt yuv420p -profile:v high -level 4.2 \
  -x264-params "keyint=60:min-keyint=30:aq-mode=3" -c:a aac -b:a 320k -ar 48000 \
  -movflags +faststart -shortest "$OUT/petronova-promo-1080p.mp4"
ffmpeg -y -loglevel error -stats -i "$OUT/petronova-promo-1080p.mp4" \
  -vf "scale=1280:720:flags=lanczos" -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -movflags +faststart "$OUT/petronova-promo-720p.mp4"
