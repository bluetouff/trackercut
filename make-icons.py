from math import hypot, sqrt
from pathlib import Path
import struct
import zlib

directory = Path(__file__).resolve().parent / "extension"
diagonal = sqrt(.5)


def rounded_box(x, y, width, height, radius):
    dx = abs(x) - width / 2 + radius
    dy = abs(y) - height / 2 + radius
    return hypot(max(dx, 0), max(dy, 0)) + min(max(dx, dy), 0) - radius


def mix(first, second, weight):
    return tuple(round(a + (b - a) * weight) for a, b in zip(first, second))


def color_at(x, y, size):
    padding_scale = 1 if size == 128 else .85
    x = (x - 64) * padding_scale
    y = (y - 64) * padding_scale
    boundary = rounded_box(x, y, 96, 96, 24)
    if boundary > 0:
        return (0, 0, 0, 0)

    # Two open ends on the same diagonal, separated by one clean cut.
    along = (x - y) * diagonal
    across = (x + y) * diagonal
    cut = along + .22 * across
    stroke = 4.7 if size > 16 else 5.25
    if cut < -3.3 and abs(rounded_box(along + 15.4, across + 1.6, 39, 24, 12)) < stroke:
        return (96, 238, 194, 255)
    if cut > 3.3 and abs(rounded_box(along - 15.4, across - 1.6, 39, 24, 12)) < stroke:
        return (229, 247, 255, 255)

    light = max(0, 1 - hypot((x + 37) / 94, (y + 44) / 98))
    background = mix((12, 21, 38), (22, 57, 71), light)
    if size >= 48 and boundary > -1.4:
        background = mix(background, (111, 178, 184), .21)
    return (*background, 255)


def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


for size in (16, 32, 48, 128):
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            samples = [color_at((x + (a + .5) / 4) * 128 / size,
                                (y + (b + .5) / 4) * 128 / size, size)
                       for a in range(4) for b in range(4)]
            opaque = [color for color in samples if color[3]]
            rows.extend(round(sum(c[i] for c in opaque) / len(opaque)) if opaque else 0 for i in range(3))
            rows.append(round(len(opaque) * 255 / len(samples)))
    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header)
    png += chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")
    (directory / f"icon{size}.png").write_bytes(png)
