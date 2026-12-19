# Edit gate

FFmpeg and ffprobe were absent in the development sandbox. On Linux Mint, after authorizing system installation, use `sudo apt update` and `sudo apt install ffmpeg`. Verify the build includes libass subtitles and libx264. Review captions.srt against every clip. If both agent paths are verified, use agents.srt with scene 6. The default edit omits agent claims.

Run `bash demo/edit.sh` from the repository root or `bash demo/edit.sh agents.srt` for the verified agent cut. Clips are trimmed, letterboxed if necessary, normalized to 30 fps and separated by short fades. The script burns in English subtitles, drops audio, refuses to overwrite and checks the output with ffprobe. Review the resulting file at normal speed for legibility and source labels. Do not upload until separately authorized.
