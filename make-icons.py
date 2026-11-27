from math import cos, sin, pi, hypot
from pathlib import Path
import struct
import zlib

directory = Path(__file__).resolve().parent / "extension"


def rounded_box(x, y, width, height, radius):
    dx = abs(x) - width / 2 + radius
    dy = abs(y) - height / 2 + radius
    return hypot(max(dx, 0), max(dy, 0)) + min(max(dx, dy), 0) - radius


def color_at(x, y):
    x -= 64
    y -= 64
    if rounded_box(x, y, 96, 96, 23) > 0:
        return (0, 0, 0, 0)

    angle = pi / 4
    u = cos(angle) * x - sin(angle) * y
    v = sin(angle) * x + cos(angle) * y
    left = abs(rounded_box(u + 14, v, 40, 23, 11.5))
    right = abs(rounded_box(u - 14, v, 40, 23, 11.5))
    if right < 3.5 and (u > 0 or v > 2):
        return (240, 250, 244, 255)
    if left < 3.5:
        return (126, 235, 174, 255)
    if right < 3.5:
        return (240, 250, 244, 255)
    return (19, 58, 43, 255)


def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


for size in (16, 32, 48, 128):
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            samples = [color_at((x + (a + .5) / 4) * 128 / size,
                                (y + (b + .5) / 4) * 128 / size)
                       for a in range(4) for b in range(4)]
            opaque = [color for color in samples if color[3]]
            rows.extend([round(sum(c[i] for c in opaque) / len(opaque)) if opaque else 0 for i in range(3)])
            rows.append(round(len(opaque) * 255 / len(samples)))
    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header)
    png += chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")
    (directory / f"icon{size}.png").write_bytes(png)
