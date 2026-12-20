# Reproducing the silent walkthrough

Use **`demo/Counterpath-Short.mp4`** for the 2:50 submission. The original 4:30 version remains in `demo/Counterpath.mp4`. Both edits have English captions burned into the picture and no audio track. They use still frames from actual Firefox runs, with a cropped hosted Jira example from 0:05 to 0:12 in the short cut and through 0:18 in the long cut. Source labels identify local examples and synthetic imports. The signed-in import flow and agent invocations remain unrecorded.

Run from the repository root with Node 24, Firefox, Python 3, Pycairo, PyGObject and GStreamer with GstPbutils, VP9 and MP4 plugins. The owner must supply the private 1920 × 1080 PNG from the original Jira view. The crop coordinates in timeline.py assume the app starts at (395, 213). For a new layout, adjust both hosted crops and inspect every proof frame before encoding. Never commit the full desktop screenshot. Keep the private file outside Git.

```sh
npm run build
python3 demo/capture.py
python3 demo/capture.py --readme
python3 demo/render.py --short --hosted "$HOME/private/hosted.png" --proof
# Review demo/assets/local/short-*.png for framing and privacy first.
python3 demo/render.py --short --hosted "$HOME/private/hosted.png" --out demo/Counterpath-review.mp4
python3 demo/check.py --short demo/Counterpath-review.mp4
```

The capture driver clicks the local build in a temporary profile and extracts the evidence download for a real CLI replay. The renderer writes submission.srt and refuses to overwrite existing video. Timings measured inside the workbench can vary. For the existing submission file run `python3 demo/check.py --short` and `xdg-open demo/Counterpath-Short.mp4`. The checker compares the subtitle file against the edit, checks stream metadata and decodes all 4,080 frames with timestamp checks. Omit --short from the render and check commands to reproduce the original 44-shot cut and walkthrough.srt. Its 6,480 frames are a separate edit. Use [the upload copy](youtube.md) after final review.

## Optional nine-clip hosted cut

The alternate editor writes Counterpath-live.mp4. See [the separate storyboard](storyboard.md) and [capture checklist](recording-guide.md).

FFmpeg and ffprobe were absent in the development sandbox. On Linux Mint, after authorizing system installation, use `sudo apt update` and `sudo apt install ffmpeg`. Verify the build includes libass subtitles and libx264. Review captions.srt against every clip. If both agent paths are verified, use agents.srt with scene 6. The default edit omits agent claims.

Run `bash demo/edit.sh` from the repository root or `bash demo/edit.sh agents.srt` for the verified agent cut. Clips are trimmed, letterboxed if necessary, normalized to 30 fps and separated by short fades. The script burns in English subtitles, drops audio, refuses to overwrite and checks the output with ffprobe. Review the resulting file at normal speed for legibility and source labels. Do not upload until separately authorized.
