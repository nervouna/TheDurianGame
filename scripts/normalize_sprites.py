#!/usr/bin/env python3
"""Zero-dependency PNG sprite validator and deterministic sheet normalizer."""

from __future__ import annotations

import argparse
from dataclasses import dataclass
import json
from pathlib import Path
import struct
import sys
import tempfile
import time
import zlib

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
SUPPORTED_COLOR_TYPES = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}
DEFAULT_OUTLINE_RGBA = (16, 12, 20, 255)
DARK_OUTLINE_LUM_LIMIT = 38.0


class PngError(ValueError):
    """Raised when a PNG stream is malformed or uses unsupported features."""


@dataclass
class PngImage:
    width: int
    height: int
    bit_depth: int
    color_type: int
    rgba: bytearray


def _paeth_predictor(a: int, b: int, c: int) -> int:
    p = a + b - c
    pa = abs(p - a)
    pb = abs(p - b)
    pc = abs(p - c)
    if pa <= pb and pa <= pc:
        return a
    if pb <= pc:
        return b
    return c


def _make_chunk(chunk_type: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)


def _unfilter_scanlines(raw: bytes, width: int, height: int, channels: int) -> bytearray:
    stride = width * channels
    expected_len = height * (1 + stride)
    if len(raw) != expected_len:
        raise PngError(
            f"Decompressed IDAT size mismatch: expected {expected_len}, got {len(raw)}"
        )

    out = bytearray(height * stride)
    mv = memoryview(raw)
    bpp = channels
    idx = 0

    for y in range(height):
        ftype = raw[idx]
        idx += 1
        row_start = y * stride
        prev_start = (y - 1) * stride

        if ftype == 0:
            out[row_start : row_start + stride] = mv[idx : idx + stride]
        elif ftype == 1:
            for x in range(stride):
                left = out[row_start + x - bpp] if x >= bpp else 0
                out[row_start + x] = (raw[idx + x] + left) & 0xFF
        elif ftype == 2:
            if y == 0:
                out[row_start : row_start + stride] = mv[idx : idx + stride]
            else:
                for x in range(stride):
                    out[row_start + x] = (raw[idx + x] + out[prev_start + x]) & 0xFF
        elif ftype == 3:
            if y == 0:
                for x in range(stride):
                    left = out[row_start + x - bpp] if x >= bpp else 0
                    out[row_start + x] = (raw[idx + x] + (left >> 1)) & 0xFF
            else:
                for x in range(stride):
                    left = out[row_start + x - bpp] if x >= bpp else 0
                    up = out[prev_start + x]
                    out[row_start + x] = (raw[idx + x] + ((left + up) >> 1)) & 0xFF
        elif ftype == 4:
            if y == 0:
                for x in range(stride):
                    left = out[row_start + x - bpp] if x >= bpp else 0
                    pr = _paeth_predictor(left, 0, 0)
                    out[row_start + x] = (raw[idx + x] + pr) & 0xFF
            else:
                for x in range(stride):
                    left = out[row_start + x - bpp] if x >= bpp else 0
                    up = out[prev_start + x]
                    up_left = out[prev_start + x - bpp] if x >= bpp else 0
                    pr = _paeth_predictor(left, up, up_left)
                    out[row_start + x] = (raw[idx + x] + pr) & 0xFF
        else:
            raise PngError(f"Unsupported PNG scanline filter type: {ftype}")

        idx += stride

    return out


def _convert_to_rgba(
    pixels: bytearray,
    width: int,
    height: int,
    color_type: int,
    plte: bytes | None,
    trns: bytes | None,
) -> bytearray:
    total = width * height
    if color_type == 6:
        return pixels

    rgba = bytearray(total * 4)

    if color_type == 2:
        trns_rgb = struct.unpack(">HHH", trns) if trns and len(trns) == 6 else None
        for i in range(total):
            si = i * 3
            di = i * 4
            r = pixels[si]
            g = pixels[si + 1]
            b = pixels[si + 2]
            rgba[di] = r
            rgba[di + 1] = g
            rgba[di + 2] = b
            rgba[di + 3] = 0 if (trns_rgb is not None and (r, g, b) == trns_rgb) else 255
        return rgba

    if color_type == 0:
        trns_gray = struct.unpack(">H", trns)[0] if trns and len(trns) == 2 else None
        for i in range(total):
            g = pixels[i]
            di = i * 4
            rgba[di] = g
            rgba[di + 1] = g
            rgba[di + 2] = g
            rgba[di + 3] = 0 if (trns_gray is not None and g == trns_gray) else 255
        return rgba

    if color_type == 4:
        for i in range(total):
            si = i * 2
            di = i * 4
            g = pixels[si]
            rgba[di] = g
            rgba[di + 1] = g
            rgba[di + 2] = g
            rgba[di + 3] = pixels[si + 1]
        return rgba

    if color_type == 3:
        if plte is None:
            raise PngError("Indexed-color PNG missing PLTE chunk")
        entry_count = len(plte) // 3
        palette = []
        for idx in range(entry_count):
            pi = idx * 3
            alpha = trns[idx] if (trns is not None and idx < len(trns)) else 255
            palette.append((plte[pi], plte[pi + 1], plte[pi + 2], alpha))
        for i in range(total):
            pidx = pixels[i]
            if pidx >= entry_count:
                raise PngError(f"Palette index {pidx} out of range ({entry_count})")
            r, g, b, a = palette[pidx]
            di = i * 4
            rgba[di] = r
            rgba[di + 1] = g
            rgba[di + 2] = b
            rgba[di + 3] = a
        return rgba

    raise PngError(f"Unsupported PNG color type: {color_type}")


def decode_png(data: bytes) -> PngImage:
    """Decode an 8-bit PNG byte buffer (color types 0, 2, 3, 4, 6) to RGBA."""
    if len(data) < 8 or data[:8] != PNG_SIGNATURE:
        raise PngError("Invalid PNG signature")

    pos = 8
    width = 0
    height = 0
    bit_depth = 0
    color_type = -1
    ihdr_seen = False
    iend_seen = False
    plte: bytes | None = None
    trns: bytes | None = None
    idat_parts: list[bytes] = []

    while pos < len(data):
        if pos + 12 > len(data):
            raise PngError("Truncated PNG chunk header")
        length, chunk_type = struct.unpack(">I4s", data[pos : pos + 8])
        data_start = pos + 8
        data_end = data_start + length
        crc_end = data_end + 4
        if crc_end > len(data):
            raise PngError(f"Truncated PNG chunk {chunk_type!r}")
        chunk_data = data[data_start:data_end]
        (expected_crc,) = struct.unpack(">I", data[data_end:crc_end])
        actual_crc = zlib.crc32(chunk_type + chunk_data) & 0xFFFFFFFF
        if actual_crc != expected_crc:
            raise PngError(f"CRC mismatch in chunk {chunk_type!r}")
        pos = crc_end

        if not ihdr_seen:
            if chunk_type != b"IHDR" or length != 13:
                raise PngError("First PNG chunk must be a 13-byte IHDR")
            width, height, bit_depth, color_type, comp, flt, interlace = struct.unpack(
                ">IIBBBBB", chunk_data
            )
            if width <= 0 or height <= 0:
                raise PngError(f"Invalid PNG dimensions: {width}x{height}")
            if bit_depth != 8:
                raise PngError(f"Unsupported PNG bit depth: {bit_depth} (expected 8)")
            if color_type not in SUPPORTED_COLOR_TYPES:
                raise PngError(f"Unsupported PNG color type: {color_type}")
            if comp != 0 or flt != 0:
                raise PngError(
                    f"Unsupported PNG compression/filter method: {comp}/{flt}"
                )
            if interlace != 0:
                raise PngError(f"Unsupported interlaced PNG (interlace={interlace})")
            ihdr_seen = True
            continue

        if chunk_type == b"PLTE":
            if length == 0 or length % 3 != 0 or length > 768:
                raise PngError(f"Invalid PLTE chunk length: {length}")
            plte = chunk_data
        elif chunk_type == b"tRNS":
            trns = chunk_data
        elif chunk_type == b"IDAT":
            idat_parts.append(chunk_data)
        elif chunk_type == b"IEND":
            if length != 0:
                raise PngError("Invalid non-empty IEND chunk")
            iend_seen = True
            break

    if not ihdr_seen or not iend_seen or not idat_parts:
        raise PngError("Incomplete PNG stream (missing IHDR, IDAT, or IEND)")

    try:
        raw = zlib.decompress(b"".join(idat_parts))
    except zlib.error as exc:
        raise PngError(f"Corrupt zlib stream in IDAT: {exc}") from exc

    channels = SUPPORTED_COLOR_TYPES[color_type]
    unfiltered = _unfilter_scanlines(raw, width, height, channels)
    rgba = _convert_to_rgba(unfiltered, width, height, color_type, plte, trns)
    return PngImage(
        width=width,
        height=height,
        bit_depth=bit_depth,
        color_type=color_type,
        rgba=rgba,
    )


def encode_png_rgba(width: int, height: int, rgba: bytes | bytearray) -> bytes:
    """Encode an 8-bit RGBA buffer into a standard PNG byte stream."""
    if width <= 0 or height <= 0:
        raise PngError(f"Invalid PNG dimensions: {width}x{height}")
    stride = width * 4
    if len(rgba) != stride * height:
        raise PngError(
            f"RGBA buffer length mismatch: expected {stride * height}, got {len(rgba)}"
        )

    scanlines = bytearray(height * (1 + stride))
    mv = memoryview(rgba)
    dst_stride = 1 + stride
    for y in range(height):
        dst_pos = y * dst_stride
        src_pos = y * stride
        scanlines[dst_pos] = 0
        scanlines[dst_pos + 1 : dst_pos + dst_stride] = mv[src_pos : src_pos + stride]

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    compressed = zlib.compress(bytes(scanlines), level=6)
    return (
        PNG_SIGNATURE
        + _make_chunk(b"IHDR", ihdr)
        + _make_chunk(b"IDAT", compressed)
        + _make_chunk(b"IEND", b"")
    )


def _measure_region(
    rgba: bytes | bytearray,
    img_w: int,
    x0: int,
    y0: int,
    w: int,
    h: int,
) -> dict:
    min_x = w
    min_y = h
    max_x = -1
    max_y = -1
    opaque_pixels = 0
    fringe_pixels = 0
    nonzero_pixels = 0
    row_stride = img_w * 4

    for y in range(h):
        alpha_idx = (y0 + y) * row_stride + x0 * 4 + 3
        for x in range(w):
            a = rgba[alpha_idx]
            if a > 0:
                nonzero_pixels += 1
                if a == 255:
                    opaque_pixels += 1
                else:
                    fringe_pixels += 1
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y
            alpha_idx += 4

    total = w * h
    if nonzero_pixels == 0:
        return {
            "bbox": None,
            "padding": None,
            "anchor_offset": None,
            "opaque_pixels": 0,
            "fringe_pixels": 0,
            "nonzero_pixels": 0,
            "opaque_coverage": 0.0,
        }

    bbox = {
        "x": min_x,
        "y": min_y,
        "w": max_x - min_x + 1,
        "h": max_y - min_y + 1,
        "min_x": min_x,
        "min_y": min_y,
        "max_x": max_x,
        "max_y": max_y,
    }
    padding = {
        "top": min_y,
        "right": w - 1 - max_x,
        "bottom": h - 1 - max_y,
        "left": min_x,
    }
    anchor_dx = round(((min_x + max_x + 1) / 2.0) - (w / 2.0), 2)
    anchor_dy = h - 1 - max_y
    return {
        "bbox": bbox,
        "padding": padding,
        "anchor_offset": {"x": anchor_dx, "y": anchor_dy},
        "opaque_pixels": opaque_pixels,
        "fringe_pixels": fringe_pixels,
        "nonzero_pixels": nonzero_pixels,
        "opaque_coverage": round(nonzero_pixels / total, 4),
    }


def _validate_grid_spec(width: int, height: int, spec: dict | None) -> tuple[dict | None, list[str]]:
    if not spec:
        return None, []

    errors: list[str] = []
    cols = spec.get("cols")
    rows = spec.get("rows")
    cell_w = spec.get("cell_w")
    cell_h = spec.get("cell_h")

    if cols is not None and cols <= 0:
        errors.append(f"Invalid grid cols={cols}")
    if rows is not None and rows <= 0:
        errors.append(f"Invalid grid rows={rows}")
    if cell_w is not None and cell_w <= 0:
        errors.append(f"Invalid grid cell_w={cell_w}")
    if cell_h is not None and cell_h <= 0:
        errors.append(f"Invalid grid cell_h={cell_h}")
    if errors:
        return None, errors

    if cols is not None and cell_w is not None:
        if cols * cell_w != width:
            errors.append(f"Grid width mismatch: {cols} * {cell_w} != {width}")
    elif cols is not None:
        if width % cols != 0:
            errors.append(f"Width {width} is not divisible by cols={cols}")
        else:
            cell_w = width // cols
    elif cell_w is not None:
        if width % cell_w != 0:
            errors.append(f"Width {width} is not divisible by cell_w={cell_w}")
        else:
            cols = width // cell_w

    if rows is not None and cell_h is not None:
        if rows * cell_h != height:
            errors.append(f"Grid height mismatch: {rows} * {cell_h} != {height}")
    elif rows is not None:
        if height % rows != 0:
            errors.append(f"Height {height} is not divisible by rows={rows}")
        else:
            cell_h = height // rows
    elif cell_h is not None:
        if height % cell_h != 0:
            errors.append(f"Height {height} is not divisible by cell_h={cell_h}")
        else:
            rows = height // cell_h

    if errors:
        return None, errors

    grid = {
        "cols": cols or 1,
        "rows": rows or 1,
        "cell_w": cell_w or width,
        "cell_h": cell_h or height,
    }
    return grid, errors


def validate_sprite(path: str | Path, spec: dict | None = None) -> dict:
    """Validate a PNG sprite/sheet file and report bounding box, anchor, and alpha metrics."""
    sprite_path = Path(path)
    result: dict = {
        "file": sprite_path.name,
        "path": str(sprite_path),
        "valid": False,
        "errors": [],
        "width": 0,
        "height": 0,
        "bit_depth": 0,
        "color_type": -1,
        "bbox": None,
        "padding": None,
        "anchor_offset": None,
        "opaque_pixels": 0,
        "fringe_pixels": 0,
        "nonzero_pixels": 0,
        "opaque_coverage": 0.0,
        "grid": None,
    }

    if not sprite_path.is_file():
        result["errors"].append(f"Missing sprite file: {sprite_path}")
        return result

    try:
        img = decode_png(sprite_path.read_bytes())
    except (OSError, PngError) as exc:
        result["errors"].append(str(exc))
        return result

    result["width"] = img.width
    result["height"] = img.height
    result["bit_depth"] = img.bit_depth
    result["color_type"] = img.color_type

    metrics = _measure_region(img.rgba, img.width, 0, 0, img.width, img.height)
    result.update(metrics)

    if metrics["nonzero_pixels"] == 0:
        result["errors"].append("Sprite contains zero non-transparent pixels")

    grid, grid_errors = _validate_grid_spec(img.width, img.height, spec)
    result["grid"] = grid
    result["errors"].extend(grid_errors)

    result["valid"] = len(result["errors"]) == 0
    return result


def validate_all_sprites(
    sprite_dir: str | Path,
    specs: dict[str, dict] | None = None,
) -> dict:
    """Validate every PNG file in sprite_dir and return an aggregate integrity report."""
    directory = Path(sprite_dir)
    if not directory.is_dir():
        msg = f"Sprite directory does not exist: {directory}"
        return {"valid": False, "count": 0, "results": [], "errors": [msg]}

    png_files = sorted(directory.glob("*.png"))
    if not png_files:
        msg = f"No PNG files found in {directory}"
        return {"valid": False, "count": 0, "results": [], "errors": [msg]}

    results = []
    errors = []
    spec_map = specs or {}
    for png_path in png_files:
        res = validate_sprite(png_path, spec=spec_map.get(png_path.name))
        results.append(res)
        if not res["valid"]:
            for err in res["errors"]:
                errors.append(f"{png_path.name}: {err}")

    return {
        "valid": len(errors) == 0,
        "count": len(results),
        "results": results,
        "errors": errors,
    }


def _pixel_lum(r: int, g: int, b: int) -> float:
    return (r * 299 + g * 587 + b * 114) / 1000.0


def _resolve_grid_geometry(
    src_w: int,
    src_h: int,
    cols: int | None,
    rows: int | None,
    cell_w: int | None,
    cell_h: int | None,
) -> tuple[int, int, int, int, int, int]:
    if cols is not None and cols <= 0:
        raise ValueError(f"cols must be positive (got {cols})")
    if rows is not None and rows <= 0:
        raise ValueError(f"rows must be positive (got {rows})")
    if cell_w is not None and cell_w <= 0:
        raise ValueError(f"cell_w must be positive (got {cell_w})")
    if cell_h is not None and cell_h <= 0:
        raise ValueError(f"cell_h must be positive (got {cell_h})")

    if cols is None:
        if cell_w is not None:
            if src_w % cell_w != 0:
                raise ValueError(f"Width {src_w} not divisible by cell_w={cell_w}")
            resolved_cols = src_w // cell_w
        else:
            resolved_cols = 1
    else:
        if src_w % cols != 0:
            raise ValueError(f"Width {src_w} not divisible by cols={cols}")
        resolved_cols = cols

    if rows is None:
        if cell_h is not None:
            if src_h % cell_h != 0:
                raise ValueError(f"Height {src_h} not divisible by cell_h={cell_h}")
            resolved_rows = src_h // cell_h
        else:
            resolved_rows = 1
    else:
        if src_h % rows != 0:
            raise ValueError(f"Height {src_h} not divisible by rows={rows}")
        resolved_rows = rows

    src_cell_w = src_w // resolved_cols
    src_cell_h = src_h // resolved_rows
    dst_cell_w = cell_w if cell_w is not None else src_cell_w
    dst_cell_h = cell_h if cell_h is not None else src_cell_h
    return resolved_cols, resolved_rows, src_cell_w, src_cell_h, dst_cell_w, dst_cell_h


def _normalize_cell(
    src_rgba: bytearray,
    src_w: int,
    cell_x: int,
    cell_y: int,
    src_cell_w: int,
    src_cell_h: int,
    dst_cell_w: int,
    dst_cell_h: int,
    alpha_threshold: int,
    outline: bool,
    outline_rgba: tuple[int, int, int, int],
) -> bytearray:
    matted = bytearray(src_cell_w * src_cell_h * 4)
    min_x, min_y = src_cell_w, src_cell_h
    max_x, max_y = -1, -1

    for y in range(src_cell_h):
        src_row = (cell_y + y) * src_w * 4 + cell_x * 4
        dst_row = y * src_cell_w * 4
        for x in range(src_cell_w):
            si = src_row + x * 4
            di = dst_row + x * 4
            a = src_rgba[si + 3]
            if a >= alpha_threshold:
                matted[di] = src_rgba[si]
                matted[di + 1] = src_rgba[si + 1]
                matted[di + 2] = src_rgba[si + 2]
                matted[di + 3] = 255
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y

    out = bytearray(dst_cell_w * dst_cell_h * 4)
    if max_x < 0:
        return out

    crop_w = max_x - min_x + 1
    crop_h = max_y - min_y + 1
    pad = 1 if outline else 0
    work_w = crop_w + pad * 2
    work_h = crop_h + pad * 2
    work = bytearray(work_w * work_h * 4)

    for y in range(crop_h):
        src_off = ((min_y + y) * src_cell_w + min_x) * 4
        dst_off = ((y + pad) * work_w + pad) * 4
        work[dst_off : dst_off + crop_w * 4] = matted[src_off : src_off + crop_w * 4]

    if outline:
        or_, og, ob, oa = outline_rgba
        outline_coords: list[tuple[int, int]] = []
        for y in range(work_h):
            for x in range(work_w):
                idx = (y * work_w + x) * 4
                if work[idx + 3] != 0:
                    continue
                needs_outline = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < work_w and 0 <= ny < work_h:
                        nidx = (ny * work_w + nx) * 4
                        if work[nidx + 3] == 255:
                            lum = _pixel_lum(work[nidx], work[nidx + 1], work[nidx + 2])
                            if lum >= DARK_OUTLINE_LUM_LIMIT:
                                needs_outline = True
                                break
                if needs_outline:
                    outline_coords.append((x, y))

        for x, y in outline_coords:
            idx = (y * work_w + x) * 4
            work[idx] = or_
            work[idx + 1] = og
            work[idx + 2] = ob
            work[idx + 3] = oa

    w_min_x, w_min_y = work_w, work_h
    w_max_x, w_max_y = -1, -1
    for y in range(work_h):
        for x in range(work_w):
            if work[(y * work_w + x) * 4 + 3] > 0:
                if x < w_min_x:
                    w_min_x = x
                if x > w_max_x:
                    w_max_x = x
                if y < w_min_y:
                    w_min_y = y
                if y > w_max_y:
                    w_max_y = y

    tight_w = w_max_x - w_min_x + 1
    tight_h = w_max_y - w_min_y + 1
    target_x = (dst_cell_w - tight_w) // 2
    target_y = dst_cell_h - tight_h

    for y in range(tight_h):
        dy = target_y + y
        if dy < 0 or dy >= dst_cell_h:
            continue
        for x in range(tight_w):
            dx = target_x + x
            if dx < 0 or dx >= dst_cell_w:
                continue
            si = ((w_min_y + y) * work_w + (w_min_x + x)) * 4
            if work[si + 3] == 0:
                continue
            di = (dy * dst_cell_w + dx) * 4
            out[di : di + 4] = work[si : si + 4]

    return out


def normalize_sprite(
    input_path: str | Path,
    output_path: str | Path,
    *,
    cols: int | None = None,
    rows: int | None = None,
    cell_w: int | None = None,
    cell_h: int | None = None,
    alpha_threshold: int = 128,
    outline: bool = False,
    outline_rgba: tuple[int, int, int, int] = DEFAULT_OUTLINE_RGBA,
) -> dict:
    """Normalize a single sprite or grid sheet with crisp alpha, optional outline, and bottom-center alignment."""
    if not 1 <= alpha_threshold <= 255:
        raise ValueError(f"alpha_threshold must be 1..255 (got {alpha_threshold})")

    src_path = Path(input_path)
    dst_path = Path(output_path)
    img = decode_png(src_path.read_bytes())

    r_cols, r_rows, src_cw, src_ch, dst_cw, dst_ch = _resolve_grid_geometry(
        img.width, img.height, cols, rows, cell_w, cell_h
    )
    dst_w = r_cols * dst_cw
    dst_h = r_rows * dst_ch
    out_rgba = bytearray(dst_w * dst_h * 4)

    for row in range(r_rows):
        for col in range(r_cols):
            cell_buf = _normalize_cell(
                img.rgba,
                img.width,
                col * src_cw,
                row * src_ch,
                src_cw,
                src_ch,
                dst_cw,
                dst_ch,
                alpha_threshold,
                outline,
                outline_rgba,
            )
            dst_x = col * dst_cw
            dst_y = row * dst_ch
            for y in range(dst_ch):
                src_off = y * dst_cw * 4
                dst_off = ((dst_y + y) * dst_w + dst_x) * 4
                out_rgba[dst_off : dst_off + dst_cw * 4] = cell_buf[
                    src_off : src_off + dst_cw * 4
                ]

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    dst_path.write_bytes(encode_png_rgba(dst_w, dst_h, out_rgba))

    validation = validate_sprite(
        dst_path,
        spec={"cols": r_cols, "rows": r_rows, "cell_w": dst_cw, "cell_h": dst_ch},
    )
    return {
        "input": str(src_path),
        "output": str(dst_path),
        "width": dst_w,
        "height": dst_h,
        "cols": r_cols,
        "rows": r_rows,
        "cell_w": dst_cw,
        "cell_h": dst_ch,
        "alpha_threshold": alpha_threshold,
        "outline": outline,
        "validation": validation,
    }


def _build_synthetic_png_with_filter(width: int, height: int, rgba: bytes, ftype: int) -> bytes:
    stride = width * 4
    bpp = 4
    scanlines = bytearray(height * (1 + stride))
    for y in range(height):
        row_start = y * stride
        prev_start = (y - 1) * stride
        dst = y * (1 + stride)
        scanlines[dst] = ftype
        for x in range(stride):
            val = rgba[row_start + x]
            left = rgba[row_start + x - bpp] if x >= bpp else 0
            up = rgba[prev_start + x] if y > 0 else 0
            up_left = rgba[prev_start + x - bpp] if (y > 0 and x >= bpp) else 0
            if ftype == 0:
                pred = 0
            elif ftype == 1:
                pred = left
            elif ftype == 2:
                pred = up
            elif ftype == 3:
                pred = (left + up) >> 1
            elif ftype == 4:
                pred = _paeth_predictor(left, up, up_left)
            else:
                raise ValueError(ftype)
            scanlines[dst + 1 + x] = (val - pred) & 0xFF
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    compressed = zlib.compress(bytes(scanlines), level=6)
    return (
        PNG_SIGNATURE
        + _make_chunk(b"IHDR", ihdr)
        + _make_chunk(b"IDAT", compressed)
        + _make_chunk(b"IEND", b"")
    )


def _test_png_codec_variants() -> None:
    w, h = 4, 3
    rgba = bytearray(w * h * 4)
    for y in range(h):
        for x in range(w):
            i = (y * w + x) * 4
            rgba[i] = (x * 60 + 20) & 0xFF
            rgba[i + 1] = (y * 80 + 30) & 0xFF
            rgba[i + 2] = ((x + y) * 40) & 0xFF
            rgba[i + 3] = 0 if (x == 0 and y == 0) else 255

    for ftype in range(5):
        encoded = _build_synthetic_png_with_filter(w, h, bytes(rgba), ftype)
        decoded = decode_png(encoded)
        assert decoded.width == w and decoded.height == h
        assert bytes(decoded.rgba) == bytes(rgba), f"Filter {ftype} roundtrip mismatch"

    rgb_raw = bytearray()
    for y in range(h):
        rgb_raw.append(0)
        for x in range(w):
            rgb_raw.extend((x * 50, y * 70, 120))
    rgb_png = (
        PNG_SIGNATURE
        + _make_chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
        + _make_chunk(b"tRNS", struct.pack(">HHH", 0, 0, 120))
        + _make_chunk(b"IDAT", zlib.compress(bytes(rgb_raw)))
        + _make_chunk(b"IEND", b"")
    )
    dec_rgb = decode_png(rgb_png)
    assert dec_rgb.rgba[3] == 0 and dec_rgb.rgba[7] == 255

    gray_raw = bytearray()
    for y in range(h):
        gray_raw.append(0)
        for x in range(w):
            gray_raw.append((x + y) * 20)
    gray_png = (
        PNG_SIGNATURE
        + _make_chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 0, 0, 0, 0))
        + _make_chunk(b"tRNS", struct.pack(">H", 0))
        + _make_chunk(b"IDAT", zlib.compress(bytes(gray_raw)))
        + _make_chunk(b"IEND", b"")
    )
    dec_gray = decode_png(gray_png)
    assert dec_gray.rgba[3] == 0 and dec_gray.rgba[4:8] == bytearray((20, 20, 20, 255))

    ga_raw = bytearray()
    for y in range(h):
        ga_raw.append(0)
        for x in range(w):
            ga_raw.extend((90, 255 if x > 0 else 128))
    ga_png = (
        PNG_SIGNATURE
        + _make_chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 4, 0, 0, 0))
        + _make_chunk(b"IDAT", zlib.compress(bytes(ga_raw)))
        + _make_chunk(b"IEND", b"")
    )
    dec_ga = decode_png(ga_png)
    assert dec_ga.rgba[0:4] == bytearray((90, 90, 90, 128))

    idx_raw = bytearray()
    for y in range(h):
        idx_raw.append(0)
        for x in range(w):
            idx_raw.append(0 if x == 0 else 1)
    idx_png = (
        PNG_SIGNATURE
        + _make_chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 3, 0, 0, 0))
        + _make_chunk(b"PLTE", bytes((10, 20, 30, 240, 200, 40)))
        + _make_chunk(b"tRNS", bytes((0, 255)))
        + _make_chunk(b"IDAT", zlib.compress(bytes(idx_raw)))
        + _make_chunk(b"IEND", b"")
    )
    dec_idx = decode_png(idx_png)
    assert dec_idx.rgba[3] == 0 and dec_idx.rgba[4:8] == bytearray((240, 200, 40, 255))


def run_self_test() -> int:
    """Run synthetic PNG codec, validation, and 2-frame normalization self-tests."""
    _test_png_codec_variants()

    temp_root: Path | None = None
    with tempfile.TemporaryDirectory(prefix="durian_sprite_test_") as tmp:
        temp_root = Path(tmp)
        cell_w, cell_h = 24, 24
        cols, rows = 2, 1
        sheet_w, sheet_h = cell_w * cols, cell_h * rows
        raw = bytearray(sheet_w * sheet_h * 4)

        def put_px(x: int, y: int, r: int, g: int, b: int, a: int) -> None:
            i = (y * sheet_w + x) * 4
            raw[i] = r
            raw[i + 1] = g
            raw[i + 2] = b
            raw[i + 3] = a

        # Frame 0: shifted off-center top-left with semi-transparent halo pixels
        for y in range(3, 13):
            for x in range(2, 10):
                put_px(x, y, 220, 180, 40, 255)
        for x in range(1, 11):
            put_px(x, 2, 220, 180, 40, 90)
            put_px(x, 13, 220, 180, 40, 200)

        # Frame 1: shifted right and floating above bottom with fringe pixels
        for y in range(4, 16):
            for x in range(34, 42):
                put_px(x, y, 80, 210, 110, 255)
        put_px(33, 10, 80, 210, 110, 64)
        put_px(42, 10, 80, 210, 110, 192)

        in_path = temp_root / "synthetic_sheet.png"
        out_path = temp_root / "synthetic_sheet_norm.png"
        empty_path = temp_root / "empty.png"
        in_path.write_bytes(encode_png_rgba(sheet_w, sheet_h, raw))
        empty_path.write_bytes(encode_png_rgba(8, 8, bytearray(8 * 8 * 4)))

        empty_check = validate_sprite(empty_path)
        assert not empty_check["valid"], "Empty sprite must fail validation"

        bad_grid = validate_sprite(in_path, spec={"cols": 3, "rows": 1, "cell_w": 10, "cell_h": 24})
        assert not bad_grid["valid"], "Broken grid spec must fail validation"

        norm_report = normalize_sprite(
            in_path,
            out_path,
            cols=cols,
            rows=rows,
            alpha_threshold=128,
            outline=True,
        )
        assert norm_report["validation"]["valid"]
        assert norm_report["width"] == sheet_w
        assert norm_report["height"] == sheet_h

        re_read = decode_png(out_path.read_bytes())
        assert re_read.width == sheet_w and re_read.height == sheet_h

        for frame_idx in range(cols):
            cell_metrics = _measure_region(
                re_read.rgba,
                re_read.width,
                frame_idx * cell_w,
                0,
                cell_w,
                cell_h,
            )
            assert cell_metrics["fringe_pixels"] == 0, (
                f"Frame {frame_idx} still has semi-transparent pixels"
            )
            assert cell_metrics["nonzero_pixels"] > 0
            assert cell_metrics["padding"]["bottom"] == 0, (
                f"Frame {frame_idx} not bottom-aligned: {cell_metrics['padding']}"
            )
            assert abs(cell_metrics["anchor_offset"]["x"]) <= 0.5, (
                f"Frame {frame_idx} not horizontally centered: {cell_metrics['anchor_offset']}"
            )

            x0 = frame_idx * cell_w
            for y in range(cell_h):
                for x in range(cell_w):
                    idx = (y * re_read.width + (x0 + x)) * 4
                    a = re_read.rgba[idx + 3]
                    assert a in (0, 255)
                    if a == 255:
                        touches_transparent = False
                        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                            if not (0 <= nx < cell_w and 0 <= ny < cell_h):
                                touches_transparent = True
                                break
                            nidx = (ny * re_read.width + (x0 + nx)) * 4
                            if re_read.rgba[nidx + 3] == 0:
                                touches_transparent = True
                                break
                        if touches_transparent:
                            lum = _pixel_lum(
                                re_read.rgba[idx],
                                re_read.rgba[idx + 1],
                                re_read.rgba[idx + 2],
                            )
                            assert lum < DARK_OUTLINE_LUM_LIMIT, (
                                f"Frame {frame_idx} boundary ({x},{y}) lacks dark outline (lum={lum:.1f})"
                            )

    assert temp_root is not None and not temp_root.exists(), "Temp directory was not cleaned up"
    print("[OK] Self-test passed: PNG codec (0/2/3/4/6, filters 0-4), validation, and 2-frame normalization verified.")
    return 0


def _print_check_table(report: dict, elapsed_ms: float) -> None:
    header = (
        f"{'Sprite':30s} {'Size':9s} {'BBox':15s} {'Pad(T,R,B,L)':13s} "
        f"{'Anchor(dx,dy)':13s} {'Fringe':7s} {'Cov%':7s} Status"
    )
    print(header)
    print("-" * len(header))
    for item in report["results"]:
        name = item["file"][:30]
        size = f"{item['width']}x{item['height']}" if item["width"] else "-"
        bbox = item["bbox"]
        bbox_str = (
            f"{bbox['min_x']},{bbox['min_y']}..{bbox['max_x']},{bbox['max_y']}"
            if bbox
            else "-"
        )
        pad = item["padding"]
        pad_str = (
            f"{pad['top']},{pad['right']},{pad['bottom']},{pad['left']}"
            if pad
            else "-"
        )
        anc = item["anchor_offset"]
        anc_str = f"{anc['x']:+.1f},{anc['y']}" if anc else "-"
        cov_str = f"{item['opaque_coverage'] * 100:.1f}%"
        status = "OK" if item["valid"] else "FAIL"
        print(
            f"{name:30s} {size:9s} {bbox_str:15s} {pad_str:13s} "
            f"{anc_str:13s} {item['fringe_pixels']:<7d} {cov_str:7s} {status}"
        )
    print("-" * len(header))
    summary = "ALL OK" if report["valid"] else f"{len(report['errors'])} error(s)"
    print(f"Checked {report['count']} PNG(s) in {elapsed_ms:.1f} ms - {summary}")
    for err in report["errors"]:
        print(f"[FAIL] {err}", file=sys.stderr)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Validate and normalize pixel-art PNG sprites/sheets (pure Python stdlib)."
    )
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true", help="Read-only sprite validation")
    mode.add_argument("--normalize", action="store_true", help="Normalize a sprite or sheet")
    mode.add_argument("--self-test", action="store_true", help="Run synthetic self-tests")

    parser.add_argument("paths", nargs="*", help="Input sprite path(s) (and optional output for --normalize)")
    parser.add_argument("-o", "--output", help="Output PNG path for --normalize")
    parser.add_argument("--cols", type=int, help="Grid columns")
    parser.add_argument("--rows", type=int, help="Grid rows")
    parser.add_argument("--cell-w", type=int, help="Grid cell width in pixels")
    parser.add_argument("--cell-h", type=int, help="Grid cell height in pixels")
    parser.add_argument(
        "--alpha-threshold",
        type=int,
        default=128,
        help="Hard-alpha cutoff (1..255, default: 128)",
    )
    parser.add_argument(
        "--outline",
        action="store_true",
        help="Apply crisp 1px dark silhouette outline cleanup",
    )
    parser.add_argument("--json", action="store_true", help="Emit JSON report")
    args = parser.parse_args(argv)

    if args.self_test:
        return run_self_test()

    spec = {}
    if args.cols is not None:
        spec["cols"] = args.cols
    if args.rows is not None:
        spec["rows"] = args.rows
    if args.cell_w is not None:
        spec["cell_w"] = args.cell_w
    if args.cell_h is not None:
        spec["cell_h"] = args.cell_h
    active_spec = spec or None

    if args.check:
        t0 = time.perf_counter()
        if not args.paths:
            default_dir = Path(__file__).resolve().parent.parent / "assets" / "sprites"
            report = validate_all_sprites(default_dir)
        elif len(args.paths) == 1 and Path(args.paths[0]).is_dir():
            report = validate_all_sprites(Path(args.paths[0]))
        else:
            results = [validate_sprite(p, spec=active_spec) for p in args.paths]
            errors = [
                f"{r['file']}: {err}"
                for r in results
                if not r["valid"]
                for err in r["errors"]
            ]
            report = {
                "valid": len(errors) == 0,
                "count": len(results),
                "results": results,
                "errors": errors,
            }
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        report["elapsed_ms"] = round(elapsed_ms, 2)

        if args.json:
            print(json.dumps(report, indent=2))
        else:
            _print_check_table(report, elapsed_ms)
        return 0 if report["valid"] else 1

    if args.normalize:
        if not args.paths:
            parser.error("--normalize requires an input PNG path")
        input_path = Path(args.paths[0])
        if args.output:
            output_path = Path(args.output)
        elif len(args.paths) >= 2:
            output_path = Path(args.paths[1])
        else:
            parser.error("--normalize requires --output <path> or a second positional output path")

        report = normalize_sprite(
            input_path,
            output_path,
            cols=args.cols,
            rows=args.rows,
            cell_w=args.cell_w,
            cell_h=args.cell_h,
            alpha_threshold=args.alpha_threshold,
            outline=args.outline,
        )
        if args.json:
            print(json.dumps(report, indent=2))
        else:
            val = report["validation"]
            print(
                f"[OK] Normalized {report['input']} -> {report['output']} "
                f"({report['width']}x{report['height']}, {report['cols']}x{report['rows']} grid, "
                f"fringe={val['fringe_pixels']})"
            )
        return 0 if report["validation"]["valid"] else 1

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
