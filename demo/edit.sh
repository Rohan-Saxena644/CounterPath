#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
captions=${1:-captions.srt}
[[ "$captions" == captions.srt || "$captions" == agents.srt ]] || exit 2
for cmd in ffmpeg ffprobe; do command -v "$cmd" >/dev/null || { echo "Missing $cmd. See demo/edit-plan.md"; exit 1; }; done
lengths=(25 30 35 30 45 35 25 30 15)
inputs=()
filters=""
streams=""
for i in "${!lengths[@]}"; do
  file=$(printf 'assets/%02d.mp4' "$((i+1))")
  seconds=${lengths[i]}
  actual=$(ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "$file")
  awk -v a="$actual" -v b="$seconds" 'BEGIN{exit !(a+0>=b)}' || { echo "$file too short"; exit 1; }
  inputs+=(-i "$file")
  filters+="[$i:v]trim=duration=$seconds,setpts=PTS-STARTPTS,fps=30,scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p,fade=in:d=0.16,fade=out:st=$((seconds-1)).80:d=0.2[v$i];"
  streams+="[v$i]"
done
filters+="${streams}concat=n=9:v=1:a=0,subtitles=$captions:force_style='FontName=DejaVu Sans,FontSize=16,BorderStyle=3,Outline=1,Shadow=0,MarginV=18,BackColour=&H40000000'[out]"
ffmpeg -n "${inputs[@]}" -filter_complex "$filters" -map '[out]' -an -c:v libx264 -crf 18 -movflags +faststart Counterpath-live.mp4
ffprobe -v error -show_streams -show_format -of json Counterpath-live.mp4 | node -e '
const {streams,format}=JSON.parse(require("fs").readFileSync(0,"utf8"))
const [v]=streams
if(streams.length!==1||v.codec_type!=="video"||v.width!==1920||v.height!==1080||!(format.duration>=269&&format.duration<271))process.exit(1)
console.log("Silent 1080p video verified",format.duration)'
