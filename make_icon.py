#!/usr/bin/env python3
"""Generate launcher icons for DataCenter Tycoon Falix without third-party libs."""
import math
import os
import struct
import zlib

OUT = "/data/user/0/ai.antigem/files/home/projects/datacenter-falix-apk"
S = 512

BG = (16, 24, 39)
PANEL = (22, 38, 70)
CYAN = (79, 209, 255)
MINT = (124, 255, 178)
WHITE = (220, 240, 255)
DARK = (8, 16, 30)


def clamp(v, lo=0.0, hi=1.0):
    return max(lo, min(hi, v))


def new_buf(size, color=BG):
    buf = bytearray(size * size * 4)
    for i in range(size * size):
        buf[i * 4:i * 4 + 4] = bytes((*color, 255))
    return buf


def blend(buf, size, x, y, color, alpha):
    x, y = int(x), int(y)
    if x < 0 or y < 0 or x >= size or y >= size:
        return
    a = clamp(alpha)
    if a <= 0:
        return
    i = (y * size + x) * 4
    for c in range(3):
        buf[i + c] = int(buf[i + c] * (1 - a) + color[c] * a)
    buf[i + 3] = int(clamp(buf[i + 3] / 255 * (1 - a) + a) * 255)


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    l2 = dx * dx + dy * dy
    t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) if l2 else 0
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def poly_sdf(px, py, verts):
    inside = False
    best = 1e9
    n = len(verts)
    for i in range(n):
        ax, ay = verts[i]
        bx, by = verts[(i + 1) % n]
        best = min(best, seg_dist(px, py, ax, ay, bx, by))
        if (ay > py) != (by > py):
            xint = ax + (py - ay) * (bx - ax) / (by - ay)
            if px < xint:
                inside = not inside
    return -best if inside else best


def rounded_sdf(px, py, cx, cy, hw, hh, r):
    qx = abs(px - cx) - max(hw - r, 0)
    qy = abs(py - cy) - max(hh - r, 0)
    return math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r


def circle_sdf(px, py, cx, cy, r):
    return math.hypot(px - cx, py - cy) - r


def aa(d):
    return clamp(0.5 - d)


def fill_shape(buf, size, sdf_func, color, alpha=1.0):
    for y in range(size):
        for x in range(size):
            d = sdf_func(x, y)
            if d < 0 or d < 1:
                blend(buf, size, x, y, color, aa(d) * alpha)


def stroke_shape(buf, size, sdf_func, color, width=6, alpha=1.0):
    for y in range(size):
        for x in range(size):
            d = abs(sdf_func(x, y)) - width / 2
            if d < 1:
                blend(buf, size, x, y, color, aa(d) * alpha)


def hex_verts(cx, cy, radius):
    return [(cx + math.cos(math.radians(a)) * radius,
             cy + math.sin(math.radians(a)) * radius)
            for a in range(30, 390, 60)]


def draw_background(buf, size):
    c = (size - 1) / 2
    for y in range(size):
        for x in range(size):
            d = math.hypot(x - c, y - c) / c
            if d < 1:
                blend(buf, size, x, y, CYAN, (1 - d) ** 3 * 0.16)

    # Subtle circuit traces.
    traces = [(74, 118, 74, 208), (74, 118, 126, 118),
              (438, 208, 438, 118), (438, 118, 386, 118),
              (86, 430, 86, 374), (86, 430, 138, 430),
              (426, 430, 426, 374), (426, 430, 374, 430)]
    for ax, ay, bx, by in traces:
        for y in range(size):
            for x in range(size):
                if seg_dist(x, y, ax, ay, bx, by) < 1.4:
                    blend(buf, size, x, y, CYAN, 0.22)
        for px, py in ((ax, ay), (bx, by)):
            stroke_shape(buf, size,
                         lambda x, y, px=px, py=py: circle_sdf(x, y, px, py, 5),
                         CYAN, 2.5, 0.35)


def draw_hex(buf, size):
    c = size / 2
    outer = hex_verts(c, c, 186)
    inner = hex_verts(c, c, 162)
    fill_shape(buf, size, lambda x, y: poly_sdf(x, y, outer), PANEL, 0.98)
    stroke_shape(buf, size, lambda x, y: poly_sdf(x, y, outer), CYAN, 9, 0.95)
    stroke_shape(buf, size, lambda x, y: poly_sdf(x, y, inner), MINT, 3, 0.38)


def draw_rack(buf, size):
    cx = size / 2
    for i, y in enumerate((190, 256, 322)):
        col = MINT if i == 1 else CYAN
        fill_shape(buf, size,
                   lambda x, yy, y=y: rounded_sdf(x, yy, cx, y, 108, 23, 11),
                   col, 0.95)
        # Dark screen slots.
        for sx in (cx - 62, cx - 18, cx + 26):
            fill_shape(buf, size,
                       lambda x, yy, sx=sx, y=y: rounded_sdf(x, yy, sx, y, 32, 6, 4),
                       DARK, 0.82)
        # Status LEDs.
        for lx in (cx + 79, cx + 93):
            fill_shape(buf, size,
                       lambda x, yy, lx=lx, y=y: circle_sdf(x, yy, lx, y, 5),
                       WHITE, 0.95)

    # Bottom stand.
    fill_shape(buf, size,
               lambda x, y: rounded_sdf(x, y, cx, 386, 62, 8, 6),
               CYAN, 0.55)


def circle_mask(buf, size):
    c = (size - 1) / 2
    for y in range(size):
        for x in range(size):
            d = math.hypot(x - c, y - c) - (c - 1)
            if d > 0:
                i = (y * size + x) * 4
                a = clamp(0.5 - d)
                buf[i + 3] = int(buf[i + 3] * (1 - a))


def png_write(path, buf, size):
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        raw.extend(buf[y * size * 4:(y + 1) * size * 4])

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data +
                struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff))

    hdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(chunk(b"IHDR", hdr))
        f.write(chunk(b"IDAT", zlib.compress(bytes(raw), 9)))
        f.write(chunk(b"IEND", b""))


def downsample(buf, src, dst):
    out = bytearray(dst * dst * 4)
    factor = src / dst
    for y in range(dst):
        for x in range(dst):
            xs, xe = int(x * factor), max(int(x * factor) + 1, int((x + 1) * factor))
            ys, ye = int(y * factor), max(int(y * factor) + 1, int((y + 1) * factor))
            n = 0
            acc = [0, 0, 0, 0]
            for yy in range(ys, ye):
                for xx in range(xs, xe):
                    i = (yy * src + xx) * 4
                    for c in range(4):
                        acc[c] += buf[i + c]
                    n += 1
            o = (y * dst + x) * 4
            for c in range(4):
                out[o + c] = acc[c] // n
    return out


def main():
    buf = new_buf(S)
    draw_background(buf, S)
    draw_hex(buf, S)
    draw_rack(buf, S)
    png_write(os.path.join(OUT, "app-icon.png"), buf, S)

    densities = [(48, "mipmap-mdpi"), (72, "mipmap-hdpi"), (96, "mipmap-xhdpi"),
                 (144, "mipmap-xxhdpi"), (192, "mipmap-xxxhdpi")]
    for size, folder in densities:
        d = os.path.join(OUT, "android-res", folder)
        os.makedirs(d, exist_ok=True)
        small = downsample(buf, S, size)
        png_write(os.path.join(d, "ic_launcher.png"), small, size)
        round_buf = bytearray(small)
        circle_mask(round_buf, size)
        png_write(os.path.join(d, "ic_launcher_round.png"), round_buf, size)
    print("icons generated")


if __name__ == "__main__":
    main()
