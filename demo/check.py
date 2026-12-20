"""Check the rendered walkthrough, including every frame and its presentation time."""
import argparse
from pathlib import Path

from render import FPS, Gst, HERE, captions, verify
from timeline import SHOTS, SHORT_SHOTS


def check(path, short=False):
    shots = SHORT_SHOTS if short else SHOTS
    duration = shots[-1][0]
    sidecar = HERE / ("submission.srt" if short else "walkthrough.srt")
    if sidecar.read_text(encoding="utf-8") != captions(shots):
        raise ValueError(f"Captions differ from render timeline in {sidecar}")
    print(f"Verified {len(shots)} caption cues against the timeline")
    verify(path, duration, 180 if short else 300)
    pipeline = Gst.parse_launch(
        "filesrc name=source ! qtdemux ! vp9dec ! appsink name=frames sync=false max-buffers=2"
    )
    pipeline.get_by_name("source").set_property("location", str(path))
    frames = pipeline.get_by_name("frames")
    bus = pipeline.get_bus()
    pipeline.set_state(Gst.State.PLAYING)
    count = 0
    try:
        while True:
            sample = frames.emit("try-pull-sample", 10 * Gst.SECOND)
            if sample is None:
                message = bus.timed_pop_filtered(Gst.SECOND, Gst.MessageType.ERROR | Gst.MessageType.EOS)
                if not message:
                    raise RuntimeError("Timed out during decode")
                if message.type == Gst.MessageType.ERROR:
                    raise RuntimeError(message.parse_error())
                break
            pts = sample.get_buffer().pts
            if abs(pts - count * Gst.SECOND // FPS) >= Gst.MSECOND:
                raise ValueError(f"Unexpected presentation time at frame {count}")
            count += 1
    finally:
        pipeline.set_state(Gst.State.NULL)
    if count != duration * FPS:
        raise ValueError(f"Expected {duration * FPS} frames, decoded {count}")
    print(f"Decoded {count} frames at {FPS} fps with valid timestamps")


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run without Python optimization so metadata assertions are active")
    parser = argparse.ArgumentParser()
    parser.add_argument("--short", action="store_true")
    parser.add_argument("path", type=Path, nargs="?")
    args = parser.parse_args()
    default = "Counterpath-Short.mp4" if args.short else "Counterpath.mp4"
    check(args.path or HERE / default, args.short)
