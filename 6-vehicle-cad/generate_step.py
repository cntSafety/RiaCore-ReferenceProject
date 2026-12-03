"""Generate a STEP assembly of a safari vehicle carrying the tiger detection system.

The assembly tree mirrors the SysML v2 model in ``2-sys-design/tiger.sysml``:

    SafariVehicle_TigerDetection
    +-- vehicle                       (carrier: body, wheels, rack, equipment)
    +-- tigerDetectionSystem          (TigerDetectionSystem)
        +-- perceptionSystem          (PerceptionSystem)
        |   +-- sensorArrayHousing    (front sensor array pod, mounting only)
        |   +-- cameraSensor          (CameraSensor, RGB,     TDS_SEN_001)
        |   +-- infraredSensor        (InfraredSensor, LWIR,  TDS_SEN_003)
        |   +-- lidarSensor           (LidarSensor, 360 deg,  TDS_SEN_002)
        |   +-- ambientSensor         (AmbientSensor, light/temp/humidity)
        |   +-- computeUnit           (ComputeUnit, fusion + classification)
        +-- warningsSystem            (WarningsSystem)
        |   +-- warningBeacon         (visual warning,  TDS_WRN_001)
        |   +-- audibleAlarm          (85..105 dB(A) horns, TDS_WRN_002/005)
        |   +-- warningDisplay        (direction/distance display, TDS_WRN_003)
        +-- operatorUI                (OperatorUI: start/stop, state display,
                                       TDS_OPS_001..003)

Geometry is a concept-level envelope model, not a released design: sensor
sizes are generic, and mounting positions follow the concept illustration
(front sensor array, roof beacon, equipment transport on the roof rack).

Coordinates: millimetres, X forward, Y left, Z up, ground plane at Z = 0.

Usage:  python generate_step.py [output.step]
Needs:  cadquery (tested with 2.4.0)
"""

import math
import os
import sys

import cadquery as cq

V = cq.Vector

# ---------------------------------------------------------------- dimensions
WHEELBASE = 2900.0
TRACK_HALF = 810.0          # wheel centre plane, |y|
WHEEL_R = 420.0
WHEEL_W = 300.0
RIM_R = 250.0
BODY_HALF_W = 900.0
WALL = 35.0
ROOF_Z = 2050.0
RACK_Z = 2100.0             # roof rack tube centre line
RACK_TOP = RACK_Z + 20.0
WHEEL_X = (WHEELBASE / 2, -WHEELBASE / 2)

# ---------------------------------------------------------------- colours
def rgb(r, g, b, a=1.0):
    return cq.Color(r, g, b, a)


C_BODY = rgb(0.78, 0.71, 0.52)        # safari sand
C_TRIM = rgb(0.16, 0.16, 0.15)
C_TIRE = rgb(0.08, 0.08, 0.08)
C_RIM = rgb(0.55, 0.56, 0.56)
C_GLASS = rgb(0.25, 0.35, 0.40, 0.45)
C_STEEL = rgb(0.20, 0.20, 0.21)
C_CASE_A = rgb(0.33, 0.38, 0.22)      # olive transport cases
C_CASE_B = rgb(0.85, 0.45, 0.10)      # orange field cases
C_JERRY = rgb(0.25, 0.32, 0.18)
C_LAMP = rgb(0.95, 0.95, 0.85)
C_INTERIOR = rgb(0.22, 0.20, 0.18)
C_SENSOR = rgb(0.24, 0.25, 0.27)
C_OPTIC = rgb(0.05, 0.07, 0.12)
C_GERMANIUM = rgb(0.20, 0.17, 0.22)
C_LIDAR_WIN = rgb(0.02, 0.02, 0.02)
C_WHITE = rgb(0.92, 0.92, 0.90)
C_AMBER = rgb(1.00, 0.62, 0.00, 0.80)
C_HORN = rgb(0.95, 0.80, 0.10)
C_SCREEN = rgb(0.03, 0.08, 0.15)
C_GREEN = rgb(0.10, 0.70, 0.20)
C_RED = rgb(0.85, 0.10, 0.10)
C_COMPUTE = rgb(0.30, 0.33, 0.36)


# ---------------------------------------------------------------- helpers
def box(x0, x1, y0, y1, z0, z1):
    return cq.Solid.makeBox(x1 - x0, y1 - y0, z1 - z0, V(x0, y0, z0))


def cyl(r, p0, p1):
    """Cylinder of radius r from point p0 to point p1."""
    a, b = V(*p0), V(*p1)
    d = b - a
    return cq.Solid.makeCylinder(r, d.Length, a, d.normalized())


def tube(r_out, r_in, p0, p1):
    return cyl(r_out, p0, p1).cut(cyl(r_in, p0, p1))


def _clean(shape):
    try:
        cleaned = shape.clean()
        return cleaned if cleaned.isValid() else shape
    except Exception:
        return shape


def fuse(*shapes):
    """Fuse shapes one at a time; sequential booleans are more robust in OCCT."""
    result = shapes[0]
    for s in shapes[1:]:
        result = result.fuse(s)
    return _clean(result)


def cut(shape, *tools):
    for t in tools:
        shape = shape.cut(t)
    return shape


def xz_prism(points, y0, y1):
    """Polygon given in the XZ plane, extruded from y0 to y1."""
    wp = cq.Workplane("XZ", origin=(0, y0, 0)).polyline(points).close()
    # The XZ workplane normal is -Y, so extrude negatively to go towards +Y.
    return wp.extrude(-(y1 - y0)).val()


def fillet_try(shape, radius, selector):
    try:
        return cq.Workplane().add(shape).edges(selector).fillet(radius).val()
    except Exception:
        return shape


# ---------------------------------------------------------------- vehicle body
WIND_BASE = (950.0, 1310.0)
WIND_TOP = (650.0, 2030.0)


def windscreen_point(t, offset):
    """Point on the windscreen line at parameter t, offset along outward normal."""
    (x0, z0), (x1, z1) = WIND_BASE, WIND_TOP
    dx, dz = x1 - x0, z1 - z0
    length = math.hypot(dx, dz)
    nx, nz = dz / length, -dx / length          # outward (forward/up) normal
    return (x0 + dx * t + nx * offset, z0 + dz * t + nz * offset)


SIDE_WINDOWS = [(-2150.0, -1250.0), (-1150.0, -200.0), (-100.0, 520.0)]
WIN_Z = (1450.0, 1950.0)
REAR_WIN = (-650.0, 650.0, 1450.0, 1900.0)  # y0, y1, z0, z1


def body_shell():
    profile = [
        (-2350, 550), (2250, 550), (2350, 700), (2350, 1150), (2250, 1250),
        WIND_BASE, WIND_TOP, (600, ROOF_Z), (-2300, ROOF_Z), (-2350, 2000),
    ]
    body = xz_prism(profile, -BODY_HALF_W, BODY_HALF_W)
    body = fillet_try(body, 30, "|Y")
    body = fillet_try(body, 20, "|X")
    body = cq.Workplane().add(body).shell(-WALL).val().Solids()[0]

    cuts = []
    for xw in WHEEL_X:  # wheel arches
        for s in (1, -1):
            cuts.append(cyl(500, (xw, s * 600, WHEEL_R), (xw, s * 1000, WHEEL_R)))
    for s in (1, -1):  # side window openings
        for x0, x1 in SIDE_WINDOWS:
            y0, y1 = sorted((s * 800, s * 1000))
            cuts.append(box(x0, x1, y0, y1, *WIN_Z))
    y0, y1, z0, z1 = REAR_WIN
    cuts.append(box(-2450, -2250, y0, y1, z0, z1))
    ws = [windscreen_point(t, o) for t, o in ((0.08, 80), (0.92, 80), (0.92, -90), (0.08, -90))]
    cuts.append(xz_prism(ws, -780, 780))
    body = cut(body, *cuts)

    # Wheel-well liners close the interior above the arches.
    liners = []
    for xw in WHEEL_X:
        for s in (1, -1):
            ya, yb = s * 600, s * (BODY_HALF_W - WALL / 2)
            ring = tube(540, 505, (xw, ya, WHEEL_R), (xw, yb, WHEEL_R))
            wall = cyl(540, (xw, ya, WHEEL_R), (xw, ya + s * 30, WHEEL_R))
            half = box(xw - 600, xw + 600, -1000, 1000, WHEEL_R, WHEEL_R + 600)
            liners.append(ring.fuse(wall).intersect(half))
    return fuse(body, *liners)


def glazing():
    panes = []
    yo = BODY_HALF_W - WALL / 2
    for s in (1, -1):
        for x0, x1 in SIDE_WINDOWS:
            panes.append(box(x0, x1, s * yo - 6, s * yo + 6, *WIN_Z))
    y0, y1, z0, z1 = REAR_WIN
    panes.append(box(-2350 + WALL / 2 - 6, -2350 + WALL / 2 + 6, y0, y1, z0, z1))
    ws = [windscreen_point(t, o) for t, o in ((0.08, -12), (0.92, -12), (0.92, -24), (0.08, -24))]
    panes.append(xz_prism(ws, -780, 780))
    return cq.Compound.makeCompound(panes)


def fender_flares():
    flares = []
    for xw in WHEEL_X:
        for s in (1, -1):
            ya, yb = s * (BODY_HALF_W - 20), s * (BODY_HALF_W + 90)
            ring = tube(570, 500, (xw, ya, WHEEL_R), (xw, yb, WHEEL_R))
            half = box(xw - 700, xw + 700, -1200, 1200, WHEEL_R - 60, WHEEL_R + 700)
            flares.append(ring.intersect(half))
    return cq.Compound.makeCompound(flares)


def front_end():
    parts = [
        box(2300, 2450, -950, 950, 480, 720),                   # front bumper
        box(2345, 2362, -480, 480, 790, 1140),                  # grille
        box(-2460, -2330, -950, 950, 480, 700),                 # rear bumper
        box(-1000, 950, 900, 1060, 470, 510),                   # side steps
        box(-1000, 950, -1060, -900, 470, 510),
    ]
    for s in (1, -1):  # bull bar
        parts.append(cyl(32, (2470, s * 560, 470), (2470, s * 560, 1240)))
        parts.append(cyl(25, (2340, s * 560, 1180), (2470, s * 560, 1180)))
    parts.append(cyl(32, (2470, -620, 1240), (2470, 620, 1240)))
    parts.append(cyl(28, (2470, -560, 900), (2470, 560, 900)))
    # snorkel (right-hand side, driver side for left-hand traffic)
    parts.append(cyl(45, (1000, -945, 1050), (1000, -945, 2060)))
    parts.append(box(940, 1110, -990, -900, 2000, 2110))
    # mirrors
    for s in (1, -1):
        parts.append(cyl(12, (860, s * 890, 1500), (860, s * 1000, 1500)))
        y0, y1 = sorted((s * 980, s * 1070))
        parts.append(box(820, 900, y0, y1, 1440, 1600))
    # spare-wheel bracket
    parts.append(box(-2400, -2350 + 5, -120, 120, 1150, 1450))
    return cq.Compound.makeCompound(parts)


def headlights():
    lamps = []
    for s in (1, -1):
        lamps.append(cyl(90, (2330, s * 700, 1000), (2365, s * 700, 1000)))
        lamps.append(cyl(45, (2330, s * 760, 820), (2365, s * 760, 820)))
    return cq.Compound.makeCompound(lamps)


def chassis():
    parts = []
    for s in (1, -1):
        parts.append(box(-2300, 2300, s * 400 - 50, s * 400 + 50, 380, 550))
    for xw in WHEEL_X:
        parts.append(cyl(50, (xw, -680, WHEEL_R), (xw, 680, WHEEL_R)))
        parts.append(cq.Solid.makeSphere(150, V(xw, 0, WHEEL_R), angleDegrees1=-90, angleDegrees2=90))
    return cq.Compound.makeCompound(parts)


def interior():
    floor_z = 550 + WALL
    parts = [box(650, 905, -845, 845, 1000, 1300)]                # dashboard
    for s in (1, -1):                                             # front seats
        y0, y1 = sorted((s * 170, s * 650))
        parts.append(box(0, 500, y0, y1, floor_z, 1000))
        parts.append(box(-80, 20, y0, y1, 1000, 1650))
    parts.append(box(-1100, -550, -800, 800, floor_z, 1000))      # rear bench
    parts.append(box(-1180, -1080, -800, 800, 1000, 1600))
    try:  # steering wheel, right-hand drive
        parts.append(cq.Solid.makeTorus(170, 16, V(480, -420, 1380), V(1, 0, 0.45).normalized()))
    except Exception:
        pass
    parts.append(cyl(25, (480, -420, 1380), (680, -420, 1290)))
    return cq.Compound.makeCompound(parts)


# ---------------------------------------------------------------- wheels
def tire_shape():
    carcass_r = WHEEL_R - 18          # tread lugs reach the nominal radius
    ring = cq.Workplane("XY").circle(carcass_r).circle(RIM_R).extrude(WHEEL_W).translate((0, 0, -WHEEL_W / 2))
    ring = ring.edges(cq.selectors.RadiusNthSelector(1)).fillet(70).val()
    lugs = []
    n = 32
    for i in range(n):
        a = 360.0 * i / n
        lug = box(-28, 28, carcass_r - 25, WHEEL_R, -105, 105)
        lug = lug.rotate(V(0, 0, 0), V(0, 0, 1), a + (4 if i % 2 else -4))
        lugs.append(lug)
    return fuse(ring, *lugs)


def rim_shape():
    rim = cq.Workplane("XY").circle(RIM_R).extrude(WHEEL_W - 40).translate((0, 0, -(WHEEL_W - 40) / 2))
    rim = rim.faces(">Z").workplane().circle(RIM_R - 30).cutBlind(-70)
    rim = rim.val()
    top = (WHEEL_W - 40) / 2 - 70
    feats = [cyl(85, (0, 0, top), (0, 0, top + 40))]
    for i in range(6):
        a = math.radians(60 * i)
        feats.append(cyl(14, (120 * math.cos(a), 120 * math.sin(a), top), (120 * math.cos(a), 120 * math.sin(a), top + 25)))
    holes = []
    for i in range(8):   # vent holes in the wheel disc
        a = math.radians(45 * i + 22.5)
        cx, cy = 175 * math.cos(a), 175 * math.sin(a)
        holes.append(cyl(32, (cx, cy, top - 50), (cx, cy, top + 1)))
    return _clean(cut(fuse(rim, *feats), *holes))


# ---------------------------------------------------------------- roof rack & equipment
def roof_rack():
    parts = []
    xs = (-2200.0, 300.0)
    for s in (1, -1):
        parts.append(cyl(20, (xs[0], s * 820, RACK_Z), (xs[1], s * 820, RACK_Z)))
        for x in (-2150, -900, 250):
            parts.append(cyl(18, (x, s * 820, ROOF_Z - 5), (x, s * 820, RACK_Z)))
    for x in (-2200, -1700, -1200, -700, -200, 300):
        parts.append(cyl(16, (x, -840, RACK_Z), (x, 840, RACK_Z)))
    parts.append(box(-420, -80, -180, 180, RACK_Z - 10, RACK_TOP))   # beacon plate
    # pod brackets for the front sensor array
    for s in (1, -1):
        parts.append(box(430, 470, s * 380 - 20, s * 380 + 20, ROOF_Z - 5, 2065))
        parts.append(box(540, 580, s * 380 - 20, s * 380 + 20, ROOF_Z - 5, 2065))
    return fuse(*parts)


def case(x0, x1, y0, y1, h):
    c = box(x0, x1, y0, y1, RACK_TOP, RACK_TOP + h)
    c = fillet_try(c, 15, "|Z")
    lid = box(x0 - 4, x1 + 4, y0 - 4, y1 + 4, RACK_TOP + h - 70, RACK_TOP + h - 55)
    return fuse(c, lid)


def equipment():
    olive = [case(-2120, -1320, 60, 790, 340), case(-2120, -1320, -790, -60, 340)]
    orange = [case(-1180, -520, 60, 790, 290), case(-1180, -520, -790, -60, 290)]
    # Jerrycans lie flat: everything on the rack stays below the LiDAR window
    # and the warning beacon so neither field of view is blocked.
    jerry = []
    for y0, y1 in ((60, 530), (-530, -60)):
        for x0 in (-30, 160):
            j = box(x0, x0 + 165, y0, y1, RACK_TOP, RACK_TOP + 340 / 2)
            jerry.append(fillet_try(j, 12, "|Y"))
    return (cq.Compound.makeCompound(olive), cq.Compound.makeCompound(orange),
            cq.Compound.makeCompound(jerry))


def spare_wheel_loc():
    return cq.Location(V(-2550, 0, 1300), V(0, 1, 0), -90)


# ---------------------------------------------------------------- tiger detection system
POD = (400.0, 820.0, -520.0, 520.0, 2065.0, 2225.0)
POD_ZC = 2145.0
CAM_Y, IR_Y = 230.0, -230.0


def camera_parts():
    housing = box(650, 812, CAM_Y - 55, CAM_Y + 55, POD_ZC - 45, POD_ZC + 45)
    housing = fillet_try(housing, 8, "|X")
    barrel = cyl(34, (812, CAM_Y, POD_ZC), (865, CAM_Y, POD_ZC))
    hood = tube(44, 38, (850, CAM_Y, POD_ZC), (895, CAM_Y, POD_ZC))
    lens = cyl(26, (865, CAM_Y, POD_ZC), (868, CAM_Y, POD_ZC))
    return fuse(housing, barrel, hood), lens


def infrared_parts():
    housing = box(640, 812, IR_Y - 60, IR_Y + 60, POD_ZC - 50, POD_ZC + 50)
    housing = fillet_try(housing, 8, "|X")
    bezel = cyl(42, (812, IR_Y, POD_ZC), (852, IR_Y, POD_ZC))
    window = cyl(33, (852, IR_Y, POD_ZC), (855, IR_Y, POD_ZC))
    return fuse(housing, bezel), window


def sensor_pod():
    x0, x1, y0, y1, z0, z1 = POD
    pod = box(x0, x1, y0, y1, z0, z1)
    pod = fillet_try(pod, 25, "|Y")
    pockets = [
        box(645, x1 + 5, CAM_Y - 58, CAM_Y + 58, POD_ZC - 48, POD_ZC + 48),
        box(635, x1 + 5, IR_Y - 63, IR_Y + 63, POD_ZC - 53, POD_ZC + 53),
    ]
    pod = cut(pod, *pockets)
    # visor over the optics
    visor = box(780, 905, y0 + 40, y1 - 40, z1 - 15, z1)
    return fuse(pod, visor)


LIDAR_XY = (610.0, 0.0)
LIDAR_Z0 = 2540.0


def lidar_parts():
    x, y = LIDAR_XY
    mast = fuse(cyl(70, (x, y, POD[5]), (x, y, POD[5] + 12)),
                cyl(25, (x, y, POD[5]), (x, y, LIDAR_Z0)),
                cyl(60, (x, y, LIDAR_Z0 - 10), (x, y, LIDAR_Z0)))
    base = cyl(51.5, (x, y, LIDAR_Z0), (x, y, LIDAR_Z0 + 22))
    cap = cyl(51.5, (x, y, LIDAR_Z0 + 67), (x, y, LIDAR_Z0 + 87))
    window = cyl(50.5, (x, y, LIDAR_Z0 + 22), (x, y, LIDAR_Z0 + 67))
    return mast, fuse(base, cap), window


AMB_XY = (-2170.0, 690.0)


def ambient_parts():
    x, y = AMB_XY
    z0 = 2420.0
    mast = fuse(box(x - 40, x + 40, y - 40, y + 40, RACK_Z - 20, RACK_Z + 12),
                cyl(15, (x, y, RACK_Z), (x, y, z0)))
    shield = [cyl(62 - 1.5 * i, (x, y, z0 + 16 * i), (x, y, z0 + 16 * i + 5)) for i in range(8)]
    core = cyl(22, (x, y, z0), (x, y, z0 + 16 * 7 + 5))
    stack = fuse(core, *shield)
    dome = cq.Solid.makeSphere(18, V(x, y, z0 + 16 * 7 + 5), angleDegrees1=0, angleDegrees2=90)
    return mast, stack, dome


def compute_parts():
    floor_z = 550 + WALL
    tray = box(-2060, -1540, -380, -20, floor_z, floor_z + 15)
    chassis_ = box(-2000, -1600, -350, -50, floor_z + 15, floor_z + 165)
    chassis_ = fillet_try(chassis_, 10, "|Z")
    fins = [box(-1990, -1610, y - 3, y + 3, floor_z + 165, floor_z + 190)
            for y in range(-330, -60, 30)]
    conns = [cyl(14, (-1600, y, floor_z + 90), (-1575, y, floor_z + 90)) for y in (-300, -240, -180, -120)]
    return fuse(tray, chassis_, *fins, *conns)


BEACON_XY = (-250.0, 0.0)


def beacon_parts():
    x, y = BEACON_XY
    z_top_mast = 2520.0
    mast = fuse(cyl(80, (x, y, RACK_TOP), (x, y, RACK_TOP + 30)),
                cyl(25, (x, y, RACK_TOP), (x, y, z_top_mast)),
                cyl(80, (x, y, z_top_mast), (x, y, z_top_mast + 35)))
    dome = fuse(cyl(66, (x, y, z_top_mast + 35), (x, y, z_top_mast + 120)),
                cq.Solid.makeSphere(66, V(x, y, z_top_mast + 120), angleDegrees1=0, angleDegrees2=90))
    return mast, dome


def horn(s):
    """Horn loudspeaker on the side of the sensor pod, firing to side s (+1 left)."""
    y0 = s * POD[3]
    x, z = 560.0, POD_ZC
    bracket = box(x - 30, x + 30, min(y0, y0 + s * 40), max(y0, y0 + s * 40), z - 30, z + 30)
    driver = cyl(55, (x, y0 + s * 40, z), (x, y0 + s * 120, z))
    bell = cq.Solid.makeCone(55, 115, 190, V(x, y0 + s * 120, z), V(0, s, 0))
    inner = cq.Solid.makeCone(40, 105, 182, V(x, y0 + s * 130, z), V(0, s, 0))
    return fuse(bracket, driver, bell).cut(inner)


def warning_display_parts():
    housing = box(700, 728, -160, 160, 1310, 1500)
    stand = box(700, 760, -40, 40, 1300, 1320)
    screen = box(696, 700, -145, 145, 1325, 1485)
    return fuse(housing, stand), screen


def operator_ui_parts():
    console = box(606, 650, -180, 180, 1110, 1300)
    console = fillet_try(console, 6, "|X")
    display = box(602, 606, -150, 150, 1200, 1285)
    start = cyl(20, (606, -70, 1155), (588, -70, 1155))
    stop = cyl(20, (606, 70, 1155), (588, 70, 1155))
    return console, display, start, stop


# ---------------------------------------------------------------- assembly
def build():
    root = cq.Assembly(name="SafariVehicle_TigerDetection")

    # --- carrier vehicle
    veh = cq.Assembly(name="vehicle")
    veh.add(body_shell(), name="body", color=C_BODY)
    veh.add(glazing(), name="glazing", color=C_GLASS)
    veh.add(fender_flares(), name="fenderFlares", color=C_TRIM)
    veh.add(front_end(), name="bumpersBullBarSnorkel", color=C_TRIM)
    veh.add(headlights(), name="lamps", color=C_LAMP)
    veh.add(chassis(), name="chassisAxles", color=C_STEEL)
    veh.add(interior(), name="interior", color=C_INTERIOR)

    tire, rim = tire_shape(), rim_shape()
    for label, xw in (("front", WHEEL_X[0]), ("rear", WHEEL_X[1])):
        for side, s in (("Left", 1), ("Right", -1)):
            w = cq.Assembly(name=f"wheel_{label}{side}",
                            loc=cq.Location(V(xw, s * TRACK_HALF, WHEEL_R), V(1, 0, 0), -90 * s))
            w.add(tire, name="tire", color=C_TIRE)
            w.add(rim, name="rim", color=C_RIM)
            veh.add(w)
    spare = cq.Assembly(name="wheel_spare", loc=spare_wheel_loc())
    spare.add(tire, name="tire", color=C_TIRE)
    spare.add(rim, name="rim", color=C_RIM)
    veh.add(spare)

    veh.add(roof_rack(), name="roofRack", color=C_STEEL)
    olive, orange, jerry = equipment()
    eq = cq.Assembly(name="equipmentTransport")
    eq.add(olive, name="transportCases", color=C_CASE_A)
    eq.add(orange, name="fieldCases", color=C_CASE_B)
    eq.add(jerry, name="jerrycans", color=C_JERRY)
    veh.add(eq)
    root.add(veh)

    # --- tiger detection system (SysML: part tigerDetectionSystem)
    tds = cq.Assembly(name="tigerDetectionSystem")

    per = cq.Assembly(name="perceptionSystem")
    per.add(sensor_pod(), name="sensorArrayHousing", color=C_TRIM)

    cam_body, cam_lens = camera_parts()
    cam = cq.Assembly(name="cameraSensor")
    cam.add(cam_body, name="housing", color=C_SENSOR)
    cam.add(cam_lens, name="lens", color=C_OPTIC)
    per.add(cam)

    ir_body, ir_win = infrared_parts()
    ir = cq.Assembly(name="infraredSensor")
    ir.add(ir_body, name="housing", color=C_SENSOR)
    ir.add(ir_win, name="germaniumWindow", color=C_GERMANIUM)
    per.add(ir)

    l_mast, l_body, l_win = lidar_parts()
    lid = cq.Assembly(name="lidarSensor")
    lid.add(l_mast, name="mast", color=C_STEEL)
    lid.add(l_body, name="housing", color=C_SENSOR)
    lid.add(l_win, name="opticalWindow", color=C_LIDAR_WIN)
    per.add(lid)

    a_mast, a_stack, a_dome = ambient_parts()
    amb = cq.Assembly(name="ambientSensor")
    amb.add(a_mast, name="mast", color=C_STEEL)
    amb.add(a_stack, name="radiationShield_tempHumidity", color=C_WHITE)
    amb.add(a_dome, name="lightSensorDome", color=rgb(0.9, 0.95, 1.0, 0.6))
    per.add(amb)

    per.add(compute_parts(), name="computeUnit", color=C_COMPUTE)
    tds.add(per)

    wrn = cq.Assembly(name="warningsSystem")
    b_mast, b_dome = beacon_parts()
    bea = cq.Assembly(name="warningBeacon")
    bea.add(b_mast, name="mast", color=C_TRIM)
    bea.add(b_dome, name="dome", color=C_AMBER)
    wrn.add(bea)
    alarm = cq.Assembly(name="audibleAlarm")
    alarm.add(horn(1), name="hornLeft", color=C_HORN)
    alarm.add(horn(-1), name="hornRight", color=C_HORN)
    wrn.add(alarm)
    d_house, d_screen = warning_display_parts()
    disp = cq.Assembly(name="warningDisplay")
    disp.add(d_house, name="housing", color=C_TRIM)
    disp.add(d_screen, name="screen", color=C_SCREEN)
    wrn.add(disp)
    tds.add(wrn)

    console, display, start, stop = operator_ui_parts()
    ui = cq.Assembly(name="operatorUI")
    ui.add(console, name="controlConsole", color=C_TRIM)
    ui.add(display, name="systemStatusDisplay", color=C_SCREEN)
    ui.add(start, name="startButton", color=C_GREEN)
    ui.add(stop, name="stopButton", color=C_RED)
    tds.add(ui)

    root.add(tds)
    return root


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "safari_vehicle_tiger_detection.step")
    assy = build()
    assy.save(out, exportType="STEP")
    print(f"wrote {out}")
    return assy


if __name__ == "__main__":
    main()
