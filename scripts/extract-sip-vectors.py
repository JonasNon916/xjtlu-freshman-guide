#!/usr/bin/env python3
"""Rebuild the SIP maquette paths from the March 2026 supplied PDF.

Install pymupdf, numpy, and opencv-python, then run:
    python scripts/extract-sip-vectors.py

The Illustrator document overlays editable artwork on a registered JPEG. The
PDF paths supply the buildings, south campus landscape, and north site roads.
Color-separated contours from its embedded JPEG supply the municipal roads,
waterways, lawn parcels, and central campus paths underneath. Pixel space is
the existing 240-dpi map space, with the origin at the top left of the page.
No image data is written to the output.
"""

import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np
import pymupdf


ROOT = Path(__file__).resolve().parents[1]
PDF_SCALE = 240 / 72
CAMPUS_CROPS = {
    "north": (718, 790, 1207, 708),
    "south": (953, 1502, 1008, 653),
    "sip-north": (574, 340, 340, 430),
}

# Sequence numbers refer to the strokes/fills in this version of the source PDF.
# A building can have a separate raised roof, attached rotunda, or bridge deck.
BUILDINGS = {
    "north": [
        (5, "FB", "FB 基础楼", 44, (1020, 946)),
        (7, "BB-CB", None, 31, None),
        (156, "BB-CB", "CB 中心楼", 62, (1025, 1245)),
        (214, "BB-CB", None, 20, None),
        (10, "SA", "SA 理科楼 A", 32, (1280, 1154)),
        (20, "SB", "SB 理科楼 B", 32, (1280, 1242)),
        (22, "SC-SD", "SC 理科楼 C", 32, (1280, 1326)),
        (24, "SC-SD", "SD 理科楼 D", 32, (1280, 1412)),
        (11, "PB", "PB 公共楼", 29, (1468, 1156)),
        (13, "MA", "MA 数学楼 A", 33, (1596, 1157)),
        (15, "MB", "MB 数学楼 B", 33, (1625, 1234)),
        (17, "EE", "EE 电气与电子工程楼", 32, (1475, 1413)),
        (243, "EB", "EB 工程楼", 36, (1650, 1316)),
    ],
    "south": [
        (70, "AS", "AS 影视与创意科技楼", 32, (1138, 1590)),
        (55, "IR", "IR 国际科研中心", 38, (1318, 1632)),
        (73, "IA", "IA 国际学术交流与合作中心", 42, (1519, 1664)),
        (75, "IA", None, 30, None),
        (53, "BS", "BS 国际商学院", 44, (1210, 1824)),
        (49, "HS-IR", "HS 人文社科楼", 42, (1527, 1866)),
        (51, "HS-IR", None, 30, None),
        (38, "ES", "ES 新兴与交叉学科楼", 33, (1303, 2056)),
        (36, "ES", None, 28, None),
        (32, "DB", "DB 设计楼", 37, (1599, 1960)),
        (30, "DB", None, 30, None),
        (137, "GYM", None, 21, None),
        (139, "GYM", "GYM 体育馆", 21, (1784, 1651)),
        (141, "GYM", None, 21, None),
    ],
    "sip-north": [
        (344, "LS", None, 43, None),
        (348, "LS", "LS 生命科学楼", 36, (762, 515)),
        (346, "LS", None, 43, None),
    ],
}

ROADS = {
    "north": [("仁爱路", 1001, 804, 0), ("松涛街", 811, 1003, 69), ("文景路", 1440, 1481, 0)],
    "south": [("文景路", 1347, 1512, 0), ("松涛街", 1045, 1784, 68), ("雪堂街", 1887, 1768, 71)],
    "sip-north": [("清宁路", 744, 346, 0), ("书影街", 855, 609, 89), ("松涛街", 612, 626, 72)],
}

FEATURES = {
    "north": {
        "parking": [(918, 856), (1057, 985), (1150, 1211), (1223, 1110), (1290, 1455), (1412, 873), (1412, 1010), (1742, 1284)],
        "entrance": [(998, 834), (1201, 983), (1024, 1140), (1154, 1252), (1208, 1288), (1208, 1360), (1204, 1454), (1538, 1119)],
    },
    "south": {"parking": [(1552, 1602), (1625, 1800), (1599, 1901)], "entrance": [(1456, 1558)]},
    "sip-north": {"entrance": [(844, 526)]},
}

CENTRAL_TRANSIT_PRINTS = [(826, 825), (918, 856), (998, 866), (1057, 985), (1150, 1211), (1223, 1110),
                          (1261, 1455), (1290, 1455), (1412, 873), (1437, 825), (1412, 1010), (1742, 1284)]


def rounded(point):
    return [round(float(value), 1) for value in point]


def svg_point(point):
    return " ".join(f"{value:.1f}".removesuffix(".0") for value in point)


def signed_area(ring):
    return sum(x * y2 - x2 * y for (x, y), (x2, y2) in zip(ring, ring[1:] + ring[:1])) / 2


def contour_array(ring):
    return np.asarray(ring, np.float32).reshape(-1, 1, 2)


def normalized_rings(rings):
    rings = sorted((ring for ring in rings if len(ring) > 2), key=lambda ring: abs(signed_area(ring)), reverse=True)
    result = []
    for index, ring in enumerate(rings):
        depth = sum(cv2.pointPolygonTest(contour_array(outer), tuple(ring[0]), False) > 0 for outer in rings[:index])
        clockwise = signed_area(ring) > 0
        result.append(ring if clockwise == (depth % 2 == 0) else ring[::-1])
    return result


def line_path(ring):
    return "M" + "L".join(map(svg_point, ring)) + "Z"


def pdf_geometry(drawing, closed=True):
    """Preserve native cubic controls in the SVG roof and sample the side wall edges."""
    commands, rings, ring = [], [], []

    def point(pdf_point):
        return rounded([pdf_point.x * PDF_SCALE, pdf_point.y * PDF_SCALE])

    def finish():
        if not ring:
            return
        if closed:
            commands.append("Z")
        rings.append(ring[:-1] if ring[0] == ring[-1] else ring[:])
        ring.clear()

    def add_line(start, end):
        if not ring or ring[-1] != start:
            finish()
            ring.append(start)
            commands.append("M" + svg_point(start))
        ring.append(end)
        commands.append("L" + svg_point(end))

    for operator, *values in drawing["items"]:
        if operator == "re":
            rect, orientation = values
            corners = list(map(point, (rect.tl, rect.tr, rect.br, rect.bl)))
            if orientation < 0:
                corners.reverse()
            finish()
            for start, end in zip(corners, corners[1:] + corners[:1]):
                add_line(start, end)
            finish()
        elif operator == "qu":
            quad = values[0]
            corners = list(map(point, (quad.ul, quad.ur, quad.lr, quad.ll)))
            finish()
            for start, end in zip(corners, corners[1:] + corners[:1]):
                add_line(start, end)
            finish()
        elif operator == "l":
            add_line(*map(point, values))
        elif operator == "c":
            start, control1, control2, end = map(point, values)
            if not ring or ring[-1] != start:
                finish()
                ring.append(start)
                commands.append("M" + svg_point(start))
            commands.append("C" + " ".join(map(svg_point, (control1, control2, end))))
            distance = sum(math.dist(a, b) for a, b in zip((start, control1, control2), (control1, control2, end)))
            steps = min(30, max(3, math.ceil(distance / 7)))
            for step in range(1, steps + 1):
                t = step / steps
                coeffs = ((1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t**2, t**3)
                ring.append(rounded([sum(c * v for c, v in zip(coeffs, axis)) for axis in zip(start, control1, control2, end)]))
        else:
            raise ValueError(f"Unexpected PDF drawing operator: {operator}")
    finish()
    return "".join(commands), normalized_rings(rings)


def embedded_basemap(document, page):
    # The main canvas image is the largest registered image on this page; all
    # other embedded pictures are pin markers or the small shaded AS roof fill.
    info = max(page.get_image_info(xrefs=True), key=lambda item: item["width"] * item["height"])
    if not info["xref"] or info["width"] < 1000:
        raise ValueError("The expected registered SIP JPEG could not be located.")
    embedded = document.extract_image(info["xref"])["image"]
    rgb = cv2.imdecode(np.frombuffer(embedded, np.uint8), cv2.IMREAD_COLOR)[:, :, ::-1].astype(np.int16)
    origin_x, origin_y, end_x, end_y = (coordinate * PDF_SCALE for coordinate in info["bbox"])
    width, height = info["width"], info["height"]
    return rgb, (origin_x, origin_y, (end_x - origin_x) / width, (end_y - origin_y) / height)


def crop_bounds(crop, registration, dimensions):
    x, y, width, height = crop
    dx, dy, sx, sy = registration
    return (
        max(0, math.floor((x - dx) / sx) - 2),
        max(0, math.floor((y - dy) / sy) - 2),
        min(dimensions[1], math.ceil((x + width - dx) / sx) + 2),
        min(dimensions[0], math.ceil((y + height - dy) / sy) + 2),
    )


def mask_contours(mask, origin, registration, min_area, min_hole, tolerance=0.75):
    """Trace filled areas and contained holes while discarding the JPEG's pin/text debris."""
    contours, hierarchy = cv2.findContours(np.ascontiguousarray(mask, dtype=np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if hierarchy is None:
        return []
    left, top = origin
    dx, dy, sx, sy = registration

    def ring(contour):
        simplified = cv2.approxPolyDP(contour, tolerance, True).reshape(-1, 2)
        return [rounded((dx + (x + left + 0.5) * sx, dy + (y + top + 0.5) * sy)) for x, y in simplified]

    parts = []
    for index, contour in enumerate(contours):
        child, parent = hierarchy[0][index][2:]
        if parent != -1 or cv2.contourArea(contour) < min_area:
            continue
        loop = ring(contour)
        if len(loop) < 3:
            continue
        component = [loop]
        while child != -1:
            hole = contours[child]
            if cv2.contourArea(hole) >= min_hole:
                points = ring(hole)
                if len(points) >= 3:
                    component.append(points)
            child = hierarchy[0][child][0]
        parts.append(normalized_rings(component))
    return parts


def close(mask, size=3):
    return cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((size, size), np.uint8))


def without_printed_symbols(area, x, y):
    red, green, blue = area.transpose(2, 0, 1)
    inside = (x > 825) & (x < 1866) & (y > 808) & (y < 1468)
    letters = (red < 72) & (green < 75) & (blue < 78) & (abs(red - blue) < 29) & inside
    icon = np.zeros(letters.shape, dtype=bool)
    for center_x, center_y in CENTRAL_TRANSIT_PRINTS:
        icon |= (np.abs(x - center_x) < 17) & (np.abs(y - center_y) < 22)
    pin_color = (blue > 145) & (blue - red > 40) & (green > 28)
    mask = cv2.dilate((letters | (pin_color & icon)).astype(np.uint8), np.ones((3, 3), np.uint8))
    # Restore the surrounding color class through printed glyphs. The source
    # does not contain detail at the covered pixels; these remain interpolated.
    return cv2.inpaint(area.astype(np.uint8), mask, 4, cv2.INPAINT_TELEA).astype(np.int16)


def raster_layers(campus, rgb, registration):
    """Classify the colored source classes once, then output geometry only."""
    left, top, right, bottom = crop_bounds(CAMPUS_CROPS[campus], registration, rgb.shape)
    area = rgb[top:bottom, left:right]
    red, green, blue = area.transpose(2, 0, 1)
    road = (red < 53) & (green < 59) & (blue < 63)
    x0, y0, scale_x, scale_y = registration
    x = x0 + (left + np.arange(right - left)) * scale_x
    y = y0 + (top + np.arange(bottom - top))[:, None] * scale_y
    if campus == "north":
        red, green, blue = without_printed_symbols(area, x, y).transpose(2, 0, 1)
    grass = (red > 82) & (red < 186) & (green > 199) & (green - red > 59) & (blue < 95)
    water = (red > 54) & (red < 155) & (green - red > 40) & (blue > 190) & (blue - green > 34)
    layers = []

    def append(kind, mask, area_min, hole_min, tolerance=0.75):
        for rings in mask_contours(mask, (left, top), registration, area_min, hole_min, tolerance):
            layers.append({"kind": kind, "d": "".join(line_path(ring) for ring in rings)})

    if campus == "north":
        # The only closed inland blue shape in the central crop is the small
        # landscaped basin near the conference center. Discard blue transit
        # and parking glyphs printed in the same raster drawing.
        water &= (x < 973) | ((x > 1455) & (x < 1513) & (y > 838) & (y < 909))
    append("road", close(road, 5), 170, 290, 1.45)
    append("water", close(water), 110, 130, 1.8)
    if campus != "sip-north":
        append("grass", close(grass), 18, 100, 0.72)
    if campus == "north":
        # Bright neutral paving plus purple connector paths from the older base
        # layer. Bright labels outside the campus are not campus pavement.
        pale = (red > 204) & (green > 211) & (blue > 195) & (abs(red - green) < 36) & (abs(blue - green) < 61)
        purple = (red > 209) & (green > 111) & (blue > 180) & (red - green > 22) & (blue - green > 17)
        # Eliminate pictograms and campus names in the neighboring blocks by
        # using the inside edge of the curved boundary road on each scanline.
        # The monotone interpolation only searches there for the road pixels.
        expected_edge = np.interp(y, [800, 930, 1050, 1210, 1330, 1474], [1539, 1590, 1656, 1766, 1836, 1912])
        east_road = road & (np.abs(x - expected_edge) < 70)
        east_edge = np.where(east_road, x, np.inf).min(axis=1, keepdims=True)
        inside = (x > 750) & (x < np.where(np.isfinite(east_edge), east_edge + 5, expected_edge)) & (y > 802) & (y < 1474)
        append("path", close((pale | (purple & (x > 1330) & (x < 1560) & (y > 1160))) & inside), 32, 66, 0.78)
        plaza = (red > 200) & (green > 122) & (green < 211) & (blue < 122)
        append("court", close(plaza & (x > 1405) & (x < 1520) & (y > 1219) & (y < 1382)), 25, 45)
    return layers


def raster_connectors(rgb, registration):
    # Anchors select enclosed connector fills on the registered JPEG. These
    # are source samples only: coordinates of the outer wall come from contours.
    anchors = [(1240, 1195), (1328, 1184), (1248, 1272), (1332, 1287), (1241, 1364), (1331, 1376),
               (1537, 1154), (1527, 1192), (1617, 1199), (1620, 1357), (1556, 1408), (1482, 1375)]
    dx, dy, sx, sy = registration
    x0, y0, x1, y1 = crop_bounds((1212, 1134, 526, 299), registration, rgb.shape)
    red, green, blue = rgb[y0:y1, x0:x1].transpose(2, 0, 1)
    # Connector roofs are near white, unlike both green turf and tan roofs.
    neutral = (red > 221) & (green > 221) & (blue > 193) & (abs(red - green) < 33) & (abs(green - blue) < 48)
    contours = mask_contours(close(neutral), (x0, y0), registration, 27, 55, 0.68)
    decks = []
    for rings in contours:
        if not 70 < abs(signed_area(rings[0])) < 1800:
            continue
        contour = contour_array(rings[0])
        if any(cv2.pointPolygonTest(contour, anchor, True) >= -5 for anchor in anchors):
            decks.append({"height": 4, "elevation": 13, "d": "".join(line_path(ring) for ring in rings), "rings": rings})
    return decks


def extract(document):
    page = document[0]
    rgb, registration = embedded_basemap(document, page)
    drawings = {drawing["seqno"]: drawing for drawing in page.get_drawings()}
    campuses = {}

    def pdf_layer(layers, seq, kind, line=False, stroke=None):
        d, _ = pdf_geometry(drawings[seq], closed=not line)
        feature = {"kind": kind, "d": d}
        if line:
            feature["line"] = True
        if stroke is not None:
            feature["stroke"] = stroke
        layers.append(feature)

    for campus in CAMPUS_CROPS:
        layers = raster_layers(campus, rgb, registration)
        if campus == "north":
            for seq in (9, 19, 21, 23, 153, 159, 162, 210):
                pdf_layer(layers, seq, "path")
            for seq in (3, 4, 157, 160, 161, 207):
                pdf_layer(layers, seq, "grass")
            pdf_layer(layers, 242, "detail", line=True, stroke=0.8)
        elif campus == "south":
            for seq in (25, 26, 27, 71, 96, 97, 98, 150):
                pdf_layer(layers, seq, "path")
            pdf_layer(layers, 43, "grass")
            pdf_layer(layers, 45, "water")
            for seq in (42, 66, 77, 92):
                line = seq in (66, 77)
                pdf_layer(layers, seq, "detail" if line else "path", line=line, stroke=0.8 if line else None)
            for seq in (57, 59, 61, 63, 72):
                pdf_layer(layers, seq, "grass")
            pdf_layer(layers, 78, "water")
            pdf_layer(layers, 94, "court")
            pdf_layer(layers, 94, "detail", line=True, stroke=16.7)
            for seq in range(99, 135):
                pdf_layer(layers, seq, "detail", line=True, stroke=0.8)
        else:
            pdf_layer(layers, 342, "path")
            pdf_layer(layers, 343, "road", line=True, stroke=16.7)
            pdf_layer(layers, 357, "road")

        buildings = []
        for seq, key, label, height, position in BUILDINGS[campus]:
            d, rings = pdf_geometry(drawings[seq])
            building = {"id": key, "height": height, "d": d, "rings": rings}
            if label:
                building.update(label=label, labelPosition=position)
            buildings.append(building)

        if campus == "north":
            buildings.extend(raster_connectors(rgb, registration))
        if campus == "south":
            for seq, key, elevation in [(28, "DB", 12), (34, "ES", 12), (47, None, 5), (67, None, 8), (135, None, 7)]:
                d, rings = pdf_geometry(drawings[seq])
                bridge = {"height": 3, "elevation": elevation, "d": d, "rings": rings}
                if key:
                    bridge["id"] = key
                buildings.append(bridge)

        campuses[campus] = {
            "layers": layers,
            "buildings": buildings,
            "roadLabels": [{"text": text, "x": x, "y": y, "angle": angle} for text, x, y, angle in ROADS[campus]],
            "features": [{"type": kind, "x": x, "y": y} for kind, points in FEATURES[campus].items() for x, y in points],
        }
    return campuses


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pdf", type=Path, default=ROOT / "src/assets/campus-reference/sip-campus-map-march-2026.pdf")
    parser.add_argument("--output", type=Path, default=ROOT / "src/phase-one/map/geometry/sip.json")
    args = parser.parse_args()
    with pymupdf.open(args.pdf) as document:
        shapes = extract(document)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(shapes, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    for campus, shape in shapes.items():
        print(f"{campus}: {len(shape['layers'])} ground shapes, {len(shape['buildings'])} volumes")


if __name__ == "__main__":
    main()
