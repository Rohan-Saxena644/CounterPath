"""Check the rendered walkthrough, including every frame and its presentation time."""
import sys
from pathlib import Path

from render import END, FPS, Gst, HERE, verify


def check(path):
    verify(path)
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
    if count != END * FPS:
        raise ValueError(f"Expected {END * FPS} frames, decoded {count}")
    print(f"Decoded {count} frames at {FPS} fps with valid timestamps")


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run without Python optimization so metadata assertions are active")
    check(Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "Counterpath.mp4")
