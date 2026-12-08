"""Recover the Taicang campus geometry from the supplied colour plan.

Run from any directory: python scripts/extract-taicang-vectors.py
Offline dependencies: numpy, opencv-python-headless. Coordinates stay in the
1,485 x 1,100 source pixel space, without rendering the bitmap in the app.
"""

import json
import math
from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'src/assets/campus-reference/taicang-campus-map.png'
OUTPUT = ROOT / 'src/phase-one/map/geometry/taicang.json'

# Map callouts obscure some source edges. The masks mark their bounding boxes,
# so the underlying neighbourhood can be interpolated before extracting paths.
CALLOUTS = (
    (565, 444, 631, 466), (529, 617, 676, 641),
    (714, 508, 839, 531), (758, 382, 833, 405),
    (915, 317, 1004, 340), (1101, 361, 1176, 387),
    (1195, 607, 1267, 632), (685, 646, 758, 668),
    (804, 788, 873, 810), (1070, 788, 1145, 812),
    (1049, 216, 1197, 243),
)
PURPLE_PINS = ((1035, 668), (1112, 594), (1083, 448), (970, 418), (872, 452), (846, 603), (891, 699))
GOLD_PINS = ((1001, 493), (905, 597), (829, 222), (664, 311))

# Calibrated envelopes only identify which image components to recover. The
# footprints themselves, including the arc of each ring wing, come from pixels.
WINGS = (
    ('TC-A', 'A 芯片学院', (989, 652, 1102, 759), (1038, 675), 22),
    ('TC-B', 'B 学者空间', (1084, 555, 1154, 660), (1119, 597), 21),
    ('TC-MAKER', 'C 浦创汇', (1044, 420, 1104, 480), (1080, 447), 29),
    ('TC-LIB', 'D 图书馆', (915, 401, 1012, 451), (969, 418), 28),
    ('TC-E', 'E 产金融合学院', (824, 423, 902, 492), (871, 453), 23),
    ('TC-F', 'F 西餐厅', (789, 574, 864, 687), (824, 601), 18),
    ('TC-G', 'G 博物馆', (846, 687, 929, 757), (891, 711), 21),
    ('TC-H', 'H 行政中心', (959, 465, 1040, 554), (1002, 508), 23),
    ('TC-J', 'J 学生中心', (883, 592, 927, 637), (904, 612), 19),
)


def mask(condition):
    return condition.astype(np.uint8) * 255


def close(binary, width):
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (width, width))
    return cv2.morphologyEx(binary, cv2.MORPH_CLOSE, kernel)


def contours(binary, minimum):
    paths, relation = cv2.findContours(binary, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if relation is None:
        return []
    pieces = []
    for index, path in enumerate(paths):
        if relation[0, index, 3] != -1 or cv2.contourArea(path) < minimum:
            continue
        holes = []
        child = relation[0, index, 2]
        while child != -1:
            if cv2.contourArea(paths[child]) >= max(7, minimum * .3):
                holes.append(paths[child])
            child = relation[0, child, 0]
        pieces.append((path, holes))
    return sorted(pieces, key=lambda piece: -cv2.contourArea(piece[0]))


def coord(point):
    return ','.join(f'{value:.2f}'.rstrip('0').rstrip('.') for value in point)


def curve(contour, epsilon, *, soften_all=False, sample=False):
    """Simplify the sampled edge, then join it with corner-aware cubic curves."""
    anchors = cv2.approxPolyDP(contour, epsilon, True).reshape(-1, 2).astype(float)
    if len(anchors) < 3:
        return '', []
    commands = [f'M{coord(anchors[0])}']
    points = [anchors[0]]
    tangent = []
    sharp = []
    for index, anchor in enumerate(anchors):
        before = anchor - anchors[index - 1]
        after = anchors[(index + 1) % len(anchors)] - anchor
        incoming = before / np.linalg.norm(before)
        outgoing = after / np.linalg.norm(after)
        direction = incoming + outgoing
        tangent.append(direction / max(np.linalg.norm(direction), .001))
        sharp.append(not soften_all and np.dot(incoming, outgoing) < .50)

    for index, start in enumerate(anchors):
        next_index = (index + 1) % len(anchors)
        end = anchors[next_index]
        edge = end - start
        length = np.linalg.norm(edge)
        if sharp[index] and sharp[next_index]:
            commands.append(f'L{coord(end)}')
            points.append(end)
            continue
        unit = edge / length
        previous = np.linalg.norm(start - anchors[index - 1])
        following = np.linalg.norm(anchors[(next_index + 1) % len(anchors)] - end)
        first = start + (unit if sharp[index] else tangent[index]) * min(length / 3, previous * .53)
        second = end - (unit if sharp[next_index] else tangent[next_index]) * min(length / 3, following * .53)
        commands.append(f'C{coord(first)} {coord(second)} {coord(end)}')
        if sample:
            steps = max(2, math.ceil(length / 6))
            for step in range(1, steps + 1):
                t = step / steps
                u = 1 - t
                points.append(u**3 * start + 3 * u**2 * t * first + 3 * u * t**2 * second + t**3 * end)

    # SVG closes the path; the mesh closes each ring separately.
    return ''.join(commands) + 'Z', [[round(float(x), 2), round(float(y), 2)] for x, y in points[:-1]]


def path_data(group, epsilon, *, soften_all=False, sample=False, keep_holes=True):
    outer, holes = group
    boundaries = [outer, *holes] if keep_holes else [outer]
    paths = [curve(boundary, epsilon, soften_all=soften_all, sample=sample) for boundary in boundaries]
    return ''.join(path for path, _ in paths), [points for _, points in paths if points]


def zone(x, y, bounds):
    x0, y0, x1, y1 = bounds
    return (x >= x0) & (x < x1) & (y >= y0) & (y < y1)


def restore_ring(rgb, x, y):
    original = (
        (rgb.min(axis=2) > 244) & (np.ptp(rgb.astype(np.int16), axis=2) < 13)
        & zone(x, y, (746, 357, 1192, 809))
    )
    # The Mini Hub callout touches the outer and inner roof edges. Fit the
    # measured contour arcs outside the callout, rejecting marks and aliasing.
    repair = zone(x, y, (743, 505, 842, 532))
    outer, holes = contours(close(mask(original), 3), 5000)[0]
    assert 390 <= cv2.boundingRect(outer)[2] <= 442
    measured = np.concatenate([outer, *holes]).reshape(-1, 2)
    measured = measured[~repair[measured[:, 1], measured[:, 0]]]
    distance = np.linalg.norm(measured - np.array([969.5, 584.0]), axis=1)
    regular = np.zeros_like(original, dtype=np.uint8)
    for visible, fill in ((measured[distance > 198], 255), (measured[distance < 191], 0)):
        ellipse = cv2.fitEllipse(visible.reshape(-1, 1, 2))
        center, size, angle = ellipse
        theta = math.radians(angle)
        rotation = np.array([[math.cos(theta), -math.sin(theta)], [math.sin(theta), math.cos(theta)]])
        normalized = ((visible - center) @ rotation) / (np.array(size) / 2)
        inliers = visible[np.abs(np.linalg.norm(normalized, axis=1) - 1) < .015]
        ellipse = cv2.fitEllipse(inliers.reshape(-1, 1, 2))
        cv2.ellipse(regular, ellipse, fill, thickness=-1)
    return regular


def extract():
    image = cv2.imdecode(np.fromfile(SOURCE, dtype=np.uint8), cv2.IMREAD_COLOR)
    original = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    y, x = np.indices(original.shape[:2])
    ring = restore_ring(original, x, y)
    art = zone(x, y, (472, 125, 1310, 993))

    original_r, original_g, original_b = original.astype(np.int16).transpose(2, 0, 1)
    boundary = art & (original_g > 209) & (original_g - original_r > 5) & (original_r - original_b > 43)
    main_lawns = [piece[0] for piece in contours(mask(boundary), 300)]
    hull = cv2.convexHull(np.concatenate(main_lawns))
    site = np.zeros_like(ring)
    cv2.drawContours(site, [hull], 0, 255, cv2.FILLED)
    art &= site > 0

    boxes = np.zeros_like(ring)
    blue_text = (original_g - original_r > 25) & (original_b - original_r > 38)
    for bounds in CALLOUTS:
        boxes[zone(x, y, bounds) & blue_text] = 255
    boxes = cv2.dilate(close(boxes, 5), np.ones((3, 3), dtype=np.uint8))
    purple = (original_r - original_g > 23) & (original_b - original_g > 22) & (original_g < 154)
    gold = (original_r > 174) & (original_r - original_g > 11) & (original_g - original_b > 39) & (original_b < 147)
    pins = np.zeros_like(boxes)
    for anchors, color in ((PURPLE_PINS, purple), (GOLD_PINS, gold)):
        for cx, cy in anchors:
            vicinity = zone(x, y, (cx - 15, cy - 15, cx + 16, cy + 18))
            pixels = cv2.findNonZero(mask(vicinity & color))
            if pixels is not None:
                cv2.drawContours(pins, [cv2.convexHull(pixels)], -1, 255, cv2.FILLED)
    pins = cv2.dilate(pins, np.ones((3, 3), dtype=np.uint8))
    base = cv2.inpaint(original, boxes | pins, 6, cv2.INPAINT_TELEA)
    r, g, b = base.astype(np.int16).transpose(2, 0, 1)

    layers = []

    def add_layer(kind, condition, *, minimum=12, epsilon=1.25, smoothing=3, **traits):
        binary = close(mask(condition & art), smoothing)
        paths = [path_data(piece, epsilon)[0] for piece in contours(binary, minimum)]
        paths = [path for path in paths if path]
        if paths:
            layers.append({'kind': kind, 'd': ''.join(paths), **traits})

    layers.append({'kind': 'grass', 'tone': 'site', 'd': curve(hull, 1.25, soften_all=True)[0]})
    add_layer('grass', (g - r > 27) & (r - b > 12) & (g > 148) & (g < 209), minimum=13)

    grey = (r > 158) & (r < 211) & (g - r >= -10) & (g - r <= 12) & (np.abs(g - b) < 16)
    near_approach = (y < 302) | (x < 672) | (x > 1284)
    add_layer('road', grey & near_approach, minimum=24)
    add_layer('path', grey & ~near_approach, minimum=15)

    plazas = (r > 232) & (g > 220) & (g - r < -1) & (r - b > 15) & (r - b < 70)
    add_layer('path', plazas, minimum=29, epsilon=1.45, smoothing=5)
    garden_boxes = (
        (758, 346, 835, 435), (1084, 345, 1183, 435), (1183, 588, 1270, 660),
        (678, 619, 780, 706), (795, 749, 883, 847), (1053, 768, 1159, 868),
        (925, 300, 1003, 370),
    )
    pocket_gardens = np.zeros_like(art)
    for bounds in garden_boxes:
        pocket_gardens |= zone(x, y, bounds)
    garden_paths = (r > 204) & (g > 201) & (b > 188) & (np.abs(g - b) < 26)
    add_layer('path', pocket_gardens & garden_paths & (ring == 0) & ~grey, minimum=13, epsilon=.75)

    water = (b - g > 7) & (g - r > 23) & (b > 220) & (r > 148) & (boxes == 0)
    # Colour-mask interpolation across bridge decks avoids tiny breaks on
    # either bank; the narrow source decks are independently drawn above it.
    bridge_masks = (
        zone(x, y, (840, 518, 863, 582)) & (g > 158) & (b > 156) & (g - r > 67),
        zone(x, y, (1069, 507, 1106, 576)) & (r > 207) & (r - g > 12) & (g - b > 32),
        zone(x, y, (923, 667, 988, 687)) & (r > 177) & (r - g > 49) & (b - g > 18),
    )
    for bridge in bridge_masks:
        water |= bridge
    # Infer the short, hidden river spans below the annular roof from the
    # visible banks. Leave the visible outlines on both sides untouched.
    hidden = close(mask(water), 65)
    water |= (ring != 0) & (hidden != 0)
    add_layer('water', water, minimum=105, epsilon=1.25, smoothing=7)
    for bridge in bridge_masks:
        add_layer('path', bridge, tone='bridge', minimum=40, epsilon=.8)

    field_zone = zone(x, y, (522, 597, 666, 844))
    running_track = field_zone & (r > 128) & (r < 221) & (r - g > 35) & (r - b > 32)
    pitch = field_zone & (r < 110) & (g - r > 24) & (g > 80) & (g < 156) & (g - b > 9)
    track_body = close(mask(running_track | pitch), 13)
    label_band = zone(x, y, (535, 619, 657, 641))
    # In the label band recover the track's continuous perimeter from the
    # coloured approaches above and below, without retaining the callout.
    known_track = np.zeros_like(ring)
    arcs = np.concatenate([outer for outer, _ in contours(track_body, 150)])
    cv2.drawContours(known_track, [cv2.convexHull(arcs)], 0, 255, cv2.FILLED)
    track_body[label_band] |= known_track[label_band]
    add_layer('court', track_body != 0, tone='track', minimum=200, epsilon=1.15)
    add_layer('grass', pitch, tone='pitch', minimum=200, epsilon=.9, smoothing=7)

    courts_zone = zone(x, y, (532, 460, 661, 559)) | zone(x, y, (663, 753, 747, 850))
    courts = courts_zone & (b - r > 41) & (g - r > 36) & (g > 98) & (g < 210) & (r < 132)
    add_layer('court', courts, minimum=160, smoothing=5)
    # Preserve thin painted outlines inside the courts and football pitch.
    playing_area = close(mask(courts | pitch), 7)
    playing_area = cv2.erode(playing_area, np.ones((3, 3), dtype=np.uint8))
    painted = (playing_area != 0) & (r > 83) & (g > 115) & (b > 98) & (g - r < 80)
    add_layer('detail', painted, tone='marking', minimum=9, epsilon=.70, smoothing=1)

    buildings = []

    def add_building(identifier, label, height, location, binary, *, minimum=50, epsilon=1.0, soft=False, holes=False):
        parts = contours(binary, minimum)
        assert parts, f'No roof pixels for {label}'
        d, rings = path_data(parts[0], epsilon, soften_all=soft, sample=True, keep_holes=holes)
        assert d and rings
        buildings.append({'id': identifier, 'label': label, 'height': height, 'labelPosition': location, 'd': d, 'rings': rings})

    add_building('TC-CORE', '环楼 教学环楼', 37, [956, 777], ring, epsilon=1.25, soft=True, holes=True)
    assert len(buildings[0]['rings']) == 2, 'The teaching building must remain an open ring'

    pale_roof = (r > 221) & (g > 220) & (b > 216) & (np.abs(b - r) < 15)
    stadium = pale_roof & zone(x, y, (568, 198, 785, 377))
    hall = pale_roof & zone(x, y, (774, 194, 891, 272))
    add_building('TC-S', 'S 体育馆', 23, [658, 305], close(mask(stadium), 9), epsilon=1.7)
    add_building('TC-M', 'M 多功能厅', 20, [826, 225], close(mask(hall), 7), epsilon=1.5)

    under_ring = ring == 0
    pooled_roof = (r > 202) & (r < 252) & (g > 172) & (g < 248) & (r - g > 2) & (r - g < 33) & (g - b > 16) & (g - b < 66)
    for identifier, label, bounds, location, height in WINGS:
        pixels = pooled_roof & zone(x, y, bounds) & under_ring
        width = 15 if identifier in {'TC-B', 'TC-MAKER', 'TC-J'} else 11
        blur = cv2.GaussianBlur(close(mask(pixels), width), (0, 0), 2.1)
        add_building(identifier, label, height, list(location), mask(blur > 115), epsilon=2.15, soft=True)

    exhibition = (g - r > 23) & (g - b > 5) & (g < 165) & zone(x, y, (1041, 203, 1147, 264))
    exhibition_mask = close(mask(exhibition), 15)
    add_building('TC-EXHIBITION', '展馆 娄江新城规划展览馆', 15, [1094, 235], exhibition_mask, epsilon=1.6)

    landmarks = (
        ('西浦小屋', 792, 519), ('人类文明时间线', 958, 327),
        ('荒野花园', 793, 392), ('微电子花园', 1141, 377),
        ('生态花园', 1231, 622), ('田野花园', 723, 656),
        ('工业花园', 841, 804), ('智慧花园', 1102, 803),
        ('球场', 588, 505), ('运动场', 592, 742),
    )
    return {
        'layers': layers,
        'buildings': buildings,
        'roadLabels': [{'text': text, 'x': x, 'y': y, 'minZoom': 1.65} for text, x, y in landmarks],
        'features': [{'type': 'entrance', 'x': x, 'y': y} for x, y in ((955, 185), (718, 430), (1261, 537), (972, 907))],
    }


if __name__ == '__main__':
    geometry = extract()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(geometry, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f"Taicang: {len(geometry['buildings'])} building footprints, {len(geometry['layers'])} environment layers")
