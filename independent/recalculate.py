"""
Works out RIVERSIGHT's calculations a second time, in another language and by other routes.

Nothing here calls, reads or translates the code in src/. Where a library has the operation, the library does it:
areas are cut out as polygons with GEOS (shapely), roots come from SciPy, sums and interpolation from NumPy. Where the
program walks along a line, this file asks a different question that has the same answer. Example: the program slides a
channel across a section to find the deepest place for it; this file raises the bed level until no gap is wide enough.

What it shows: the program does the arithmetic that docs/methods.md describes.
What it does not show: that a method suits a river, that an equation was copied correctly from its document, or that the
author, who wrote both, did not misunderstand something in the same way twice.

    pip install numpy scipy shapely pyproj
    python independent/recalculate.py            compares with the saved results and prints the largest difference
    python independent/recalculate.py --write    writes src/test/data/independent.json, which `npm test` compares with the program
"""
import csv
import json
import math
import sys
from pathlib import Path

import numpy as np
import pyproj
import scipy
import shapely
from scipy import ndimage, optimize
from shapely.geometry import LineString, Polygon, box

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src/test/data/independent.json"
G = 9.81


# ---------- open channels: FHWA HDS-4 (2001), pages 47 to 49 and 75 ----------

def trapezoid(b, z, y):
    """Area, wetted perimeter and top width of the wet polygon itself, not from the formulas of the manual."""
    p = Polygon([(-z * y, y), (0, 0), (b, 0), (b + z * y, y)]) if z else Polygon([(0, y), (0, 0), (b, 0), (b, y)])
    top = b + 2 * z * y
    return p.area, p.length - top, top


def manning(b, z, y, n, s):
    a, p, _ = trapezoid(b, z, y)
    return a * (a / p) ** (2 / 3) * math.sqrt(s) / n


def channels():
    ft = 0.3048
    given = {
        "HDS-4 4.1": dict(b=2, z=2, y=0.5, n=0.02, s=0.003), "HDS-4 4.1 ft": dict(b=6.5 * ft, z=2, y=1.6 * ft, n=0.02, s=0.003),
        "HDS-4 4.2": dict(b=1.5, z=2, n=0.013, s=0.002, q=3), "HDS-4 4.2 ft": dict(b=5 * ft, z=2, n=0.013, s=0.002, q=105 * ft**3),
        "HDS-4 4.5": dict(b=6, z=1, q=9.2), "HDS-4 4.5 ft": dict(b=20 * ft, z=1, q=325 * ft**3),
        "HDS-4 4.8": dict(b=5, z=0, q=24.8), "HDS-4 4.8 ft": dict(b=16 * ft, z=0, q=875 * ft**3),
    }
    out = {}
    for name, g in given.items():
        b, z = g["b"], g["z"]
        if "y" in g:
            a, p, _ = trapezoid(b, z, g["y"])
            q = manning(b, z, g["y"], g["n"], g["s"])
            out[name] = dict(A=a, P=p, R=a / p, V=q / a, Q=q)
        elif "n" in g:
            y = optimize.brentq(lambda y: manning(b, z, y, g["n"], g["s"]) - g["q"], 1e-6, 100, xtol=1e-13)
            out[name] = dict(y=y, V=g["q"] / trapezoid(b, z, y)[0])
        else:
            # Critical flow is where the specific energy is least, which is another way to say Fr = 1.
            def energy(y):
                return y + (g["q"] / trapezoid(b, z, y)[0]) ** 2 / (2 * G)
            y = optimize.minimize_scalar(energy, bounds=(1e-3, 50), method="bounded", options=dict(xatol=1e-11)).x
            y = optimize.brentq(lambda y: energy(y + 1e-6) - energy(y - 1e-6), y * 0.9, y * 1.1, xtol=1e-12)
            out[name] = dict(yc=y, Vc=g["q"] / trapezoid(b, z, y)[0])
    return out


# ---------- the published rehearsal: CWC handbook, June 2012, sections 4.5, 4.6, 4.9.4 and 5.7 ----------

def handbook():
    q, v, hfl, lwl, d50, theta, phi, ss, layer = 20000, 3, 100, 96, 0.3, 26.56, 30, 2.65, 0.3
    f = 1.76 * d50**0.5
    k = math.sqrt(1 - (math.sin(math.radians(theta)) / math.sin(math.radians(phi))) ** 2)
    w = 0.02323 * ss * v**6 / (k * (ss - 1) ** 3)
    size = 0.124 * np.cbrt(w / ss)
    uplift = v**2 / (2 * G) / (ss - 1)
    pitching = 2 * layer
    depth = 0.473 * np.cbrt(q / f)
    low = hfl - lwl
    common = dict(f=f, K=k, W=w, Ds=float(size), t=uplift, T=pitching, D=float(depth), Ta=1.5 * pitching)
    return {
        "revetment": dict(common, Dmax=float(1.5 * depth), A=float(1.5 * (1.5 * depth - low))),
        "spur": dict(common, Dn=float(2 * depth), Dt=float(1.5 * depth), Du=float(depth), Dd=float(depth),
                     An=float(1.5 * (2 * depth - low)), At=float(1.5 * (1.5 * depth - low)), Au=float(depth - low), Ad=float(depth - low)),
    }


# ---------- surveys: real sections of the White River (geometry of a model), and an invented second survey ----------

def sections():
    raw = json.loads((ROOT / "src/test/data/hec-ras-muncie/sections.json").read_text())["sections"]
    rng, out = np.random.default_rng(20261227), []
    for i, s in enumerate(raw[:20]):
        p = np.round(np.array(s["points"]) * 0.3048, 3)
        keep = np.concatenate([[True], np.diff(p[:, 0]) > 1e-3])
        p = p[keep]
        # The second survey is invented: other places across the section, and a bed moved by up to a metre and a half.
        x = np.unique(np.round(np.concatenate([[p[0, 0], p[-1, 0]], rng.uniform(p[0, 0], p[-1, 0], len(p) // 2)]), 3))
        wave = 1.5 * np.sin(x / rng.uniform(15, 60) + rng.uniform(0, 6)) * rng.uniform(0.1, 1)
        z = np.round(np.interp(x, p[:, 0], p[:, 1]) + wave + 0.4 * math.sin(i / 2.5), 3)
        out.append(dict(chainage=round(s["chainage_ft"] * 0.3048, 2), before=p.tolist(), after=np.column_stack([x, z]).tolist()))
    return out


def under(line, floor):
    return Polygon([*line, (line[-1][0], floor), (line[0][0], floor)])


def change(rows):
    """Ground gained is what lies under the new bed and not under the old one, cut out as polygons."""
    points = []
    for r in rows:
        floor = min(z for _, z in r["before"] + r["after"]) - 5
        a, b = under(r["before"], floor), under(r["after"], floor)
        xs = np.unique([x for x, _ in r["before"] + r["after"]])
        diff = np.interp(xs, *np.array(r["after"]).T) - np.interp(xs, *np.array(r["before"]).T)
        points.append(dict(chainage=r["chainage"], risen=b.difference(a).area, lowered=a.difference(b).area, rise=float(max(0, diff.max())), fall=float(max(0, -diff.min()))))
    x = [p["chainage"] for p in points]
    return dict(points=points, risen=float(np.trapezoid([p["risen"] for p in points], x)), lowered=float(np.trapezoid([p["lowered"] for p in points], x)))


def zones(rows, c, limit, least):
    """Neighbouring sections whose mean bed rose by at least the limit, by labelling runs in an array."""
    width = np.array([r["before"][-1][0] - r["before"][0][0] for r in rows])
    mean = np.array([p["risen"] - p["lowered"] for p in c["points"]]) / width
    x, risen, out = np.array([p["chainage"] for p in c["points"]]), np.array([p["risen"] for p in c["points"]]), []
    label, n = ndimage.label(mean >= limit)
    for i in range(1, n + 1):
        w = np.flatnonzero(label == i)
        if x[w[-1]] - x[w[0]] >= least:
            out.append(dict(start=float(x[w[0]]), end=float(x[w[-1]]), sections=len(w), volume=float(np.trapezoid(risen[w], x[w])), worst=float(mean[w].max())))
    return out


def widest_below(line, level):
    """The longest unbroken stretch of ground that is not above a level."""
    x, z = np.array(line).T
    best, start = 0.0, None
    for i in range(len(x)):
        if z[i] <= level and start is None:
            start = x[i] if i == 0 or z[i - 1] <= level else x[i - 1] + (x[i] - x[i - 1]) * (z[i - 1] - level) / (z[i - 1] - z[i])
        if start is not None:
            if z[i] > level:
                best, start = max(best, x[i - 1] + (x[i] - x[i - 1]) * (level - z[i - 1]) / (z[i] - z[i - 1]) - start), None
            elif i == len(x) - 1:
                best = max(best, x[i] - start)
    return best


def navigation(rows, width, level, fall):
    """Raises the level until a stretch of the wanted width is free. That level is the sill of the best channel."""
    out = []
    for r in rows:
        z = [p[1] for p in r["before"]]
        lo, hi = min(z), max(z) + 1
        for _ in range(200):
            mid = (lo + hi) / 2
            if widest_below(r["before"], mid) >= width:
                hi = mid
            else:
                lo = mid
        out.append(level - fall * (r["chainage"] - rows[0]["chainage"]) / 1000 - hi)
    return out


def spur(rows, index, bank, length, angle, crest, stage):
    """The wall is a box below its crest. What it covers is where that box meets the water."""
    line = rows[index]["before"]
    x0, x1, floor = line[0][0], line[-1][0], min(z for _, z in line) - 5
    ground = under(line, floor)
    water = box(x0, floor, x1, stage).difference(ground)
    low = LineString([(x0, crest), (x1, crest)]).difference(ground)
    pieces = [g for g in getattr(low, "geoms", [low]) if g.length > 1e-9]
    root = min(p.bounds[0] for p in pieces) if bank == "left" else max(p.bounds[2] for p in pieces)
    reach = length * math.sin(math.radians(angle))
    a, b = sorted([root, root + (reach if bank == "left" else -reach)])
    wall = box(a, floor, b, crest)
    surface = LineString([(x0, stage), (x1, stage)]).intersection(water).length
    open_width = LineString([(x0, stage), (x1, stage)]).intersection(water).difference(box(a, stage - 1, b, stage + 1)).length if crest >= stage else surface
    return dict(index=index, bank=bank, length=length, angle=angle, crest=crest, stage=stage, root=root, projection=reach, covered=water.intersection(wall).area, open=water.difference(wall).area, widthOpen=open_width, widthCovered=surface - open_width)


def walls(rows):
    """Forty walls at places drawn at random, dry and drowned, that end within the section."""
    rng, out = np.random.default_rng(5), []
    while len(out) < 40:
        i = int(rng.integers(len(rows)))
        line = rows[i]["before"]
        low, high, wide = min(z for _, z in line), min(line[0][1], line[-1][1]), line[-1][0] - line[0][0]
        crest, stage = (round(float(rng.uniform(low + 0.2, high)), 2) for _ in range(2))
        w = spur(rows, i, "left" if rng.random() < 0.5 else "right", round(float(rng.uniform(0.05, 0.6) * wide), 1), int(rng.integers(30, 151)), crest, stage)
        if line[0][0] <= w["root"] + (w["projection"] if w["bank"] == "left" else -w["projection"]) <= line[-1][0]:
            out.append(w)
    return out


# ---------- sediment and pressure ----------

def sediment():
    q = choptank()[:400]
    # The discharge is real. The concentrations are invented.
    c = np.round(20 + 180 * np.random.default_rng(7).random(len(q)), 1)
    kg = c * 1e-3 * q
    seconds = np.arange(len(q)) * 86400.0
    sizes, finer = [0.045, 0.075, 0.15, 0.3, 0.6, 1.18, 2.36, 4.75], [2.1, 6.4, 18.9, 47.3, 76.8, 91.2, 97.7, 100]
    d = {p: float(10 ** np.interp(p, finer, np.log10(sizes))) for p in (10, 16, 30, 50, 60, 84, 90)}
    return dict(discharge=q.tolist(), concentration=c.tolist(), mean=float(kg.mean()), total=float(np.trapezoid(kg, seconds) / 1000),
                sizes=sizes, finer=finer, d=d, uniformity=d[60] / d[10], curvature=d[30] ** 2 / d[10] / d[60])


def choptank():
    with open(ROOT / "public/examples/choptank-river-daily-discharge.csv", newline="") as f:
        return np.array([float(r[-1]) for r in list(csv.reader(f))[1:]])


def forecast(y, lags, horizon=7, split=0.7):
    """
    Ridge regression from past values to the change at each of the next days, solved as a least-squares problem with extra
    rows for the penalty (the program uses Cholesky factors instead). The penalty and the scale, plain or logarithmic, are the
    ones with the least mean error on the last quarter of the training years. The later years are used once, for the errors returned.
    """
    n = len(y)
    cut = round(n * split)
    check = cut - round(cut * 0.25)

    def rows(v, start, end):
        t = np.arange(start + lags - 1, end - horizon)
        past = np.stack([v[t]] + [v[t] - v[t - k] for k in range(1, lags)], axis=1)
        return t, past, np.stack([v[t + h] - v[t] for h in range(1, horizon + 1)], axis=1)

    def change(model, past, now):
        mean, sd, offset, weights, log = model
        c = offset + (past - mean) / sd @ weights
        return now[:, None] * (np.exp(c) - 1) if log else c

    def errors(model, start, end):
        v = np.log(y) if model[4] else y
        t, past, _ = rows(v, start, end)
        real = np.stack([y[t + h] - y[t] for h in range(1, horizon + 1)], axis=1)
        return real, change(model, past, y[t])

    best = {}
    for log in (False, True):
        _, past, ahead = rows(np.log(y) if log else y, 0, check)
        mean, sd, offset = past.mean(0), past.std(0), ahead.mean(0)
        z, m, p = (past - mean) / sd, len(past), past.shape[1]
        for penalty in (1e-4, 1e-3, 1e-2, 1e-1, 1, 10, 100):
            weights = np.linalg.lstsq(np.vstack([z, math.sqrt(penalty * m + 1e-9) * np.eye(p)]), np.vstack([ahead - offset, np.zeros((p, horizon))]), rcond=None)[0]
            model = (mean, sd, offset, weights, log)
            real, made = errors(model, check, cut)
            score = float(np.abs(real - made).mean())
            for key in ("chosen", "log" if log else "plain"):
                if key not in best or score < best[key][0]:
                    best[key] = (score, penalty, model)
    out = {}
    for key, (_, penalty, model) in best.items():
        real, made = errors(model, cut, n)
        top = [np.argsort(-real[:, h], kind="stable")[: round(len(real) / 10)] for h in (0, horizon - 1)]
        # The band: reading over forecast below which 1 and 9 in 10 of the checking years stay, for a model on logarithms.
        def day(start, end):
            return y[np.arange(start + lags - 1, end - horizon)]
        learned = np.sort((day(check, cut)[:, None] + errors(model, check, cut)[0]) / (day(check, cut)[:, None] + errors(model, check, cut)[1]), axis=0)
        low, high = (learned[math.floor((len(learned) - 1) * p + 0.5)] for p in (0.1, 0.9))
        now = day(cut, n)
        share = (now[:, None] + real) / (now[:, None] + made)
        held, top_third = (share >= low) & (share <= high), now >= np.sort(now)[len(now) * 2 // 3]
        band = dict(inside=float(held.mean()), insideHigh=float(held[top_third].mean())) if model[4] else {}
        out[key] = dict(band, penalty=penalty, log=model[4], runs=len(real), mae=np.abs(real - made).mean(0).tolist(), rmse=np.sqrt(((real - made) ** 2).mean(0)).tolist(), still=np.abs(real).mean(0).tolist(), stillRmse=np.sqrt((real**2).mean(0)).tolist(),
                        rises=[dict(mae=float(np.abs(real - made)[i, h].mean()), still=float(np.abs(real)[i, h].mean()), share=float(np.abs(real - made)[i, h].sum() / np.abs(real - made)[:, h].sum())) for i, h in zip(top, (0, horizon - 1))])
    return out


def pressure():
    rng, t = np.random.default_rng(11), np.cumsum(np.concatenate([[0], np.random.default_rng(3).choice([0.5, 1, 2], 299)]))
    v = np.round(50 + 6 * np.sin(t / 9) + rng.normal(0, 2.2, 300), 2)
    base, limits = 53.0, [55.0, 58.0]
    label, n = ndimage.label(v > base)
    slope = np.diff(v) / np.diff(t)
    pulses = []
    for i in range(1, n + 1):
        w = np.flatnonzero(label == i)
        a, b = max(w[0] - 1, 0), min(w[-1] + 1, len(v) - 1)
        k = w[np.argmax(v[w])]
        pulses.append(dict(start=float(t[a]), end=float(t[b]), peakAt=float(t[k]), peak=float(v[k]), readings=len(w), rise=float(max(0, slope[a:b].max())), fall=float(max(0, -slope[a:b].min())), cut=bool(w[0] == 0 or w[-1] == len(v) - 1)))
    crossings = {str(limit): int(np.count_nonzero(np.diff((v >= limit).astype(int)))) for limit in limits}
    kernel = np.ones(12)
    return dict(t=t.tolist(), v=v.tolist(), baseline=base, limits=limits, pulses=pulses, crossings=crossings, trailing=(np.convolve(v, kernel)[: len(v)] / np.minimum(np.arange(len(v)) + 1, 12)).tolist())


# ---------- lengths and areas on the map: GeographicLib, through PROJ ----------
def geodesy():
    rng, ball, lines, areas = np.random.default_rng(29), pyproj.Geod(ellps="WGS84"), [], []
    # Along a river, across a country, and across the world, but not to the opposite side of it, where the program uses a sphere and says so.
    for low, high in [(1, 3_000), (3_000, 500_000), (500_000, 18_000_000)]:
        for _ in range(60):
            lng, lat = float(rng.uniform(-180, 180)), float(rng.uniform(-70, 70))
            there, up, _ = ball.fwd(lng, lat, float(rng.uniform(-180, 180)), float(rng.uniform(low, high)))
            p = [round(v, 9) for v in (lng, lat, there, up)]
            lines.append(p + [ball.inv(*p)[2]])
    for size in (500, 5_000, 25_000):
        for _ in range(20):
            lng, lat, n = float(rng.uniform(-170, 170)), float(rng.uniform(-60, 60)), int(rng.integers(3, 9))
            ring = [[round(v, 9) for v in ball.fwd(lng, lat, 360 * k / n + float(rng.uniform(0, 300 / n)), size * float(rng.uniform(0.4, 1)))[:2]] for k in range(n)]
            # GeoJSON draws its sides straight in longitude and latitude. GeographicLib joins corners by the shortest way, so each side gets 200 corners more.
            fine = [np.add(a, np.multiply(np.subtract(b, a), k / 200)) for a, b in zip(ring, ring[1:] + ring[:1]) for k in range(200)]
            areas.append(dict(size=size, ring=ring, area=abs(ball.polygon_area_perimeter(*zip(*fine))[0]), shortest=abs(ball.polygon_area_perimeter(*zip(*ring))[0])))
    return dict(lines=lines, areas=areas)


def everything():
    rows = sections()
    c = change(rows)
    return dict(
        about="Written by independent/recalculate.py. The first survey is the geometry of a HEC-RAS model of the White River; the second survey, the concentrations and the pressures are invented.",
        made_with=dict(python=sys.version.split()[0], numpy=np.__version__, scipy=scipy.__version__, shapely=shapely.__version__, geos=shapely.geos_version_string, proj=pyproj.proj_version_str),
        channels=channels(), handbook=handbook(), sections=rows, change=c, zones=dict(limit=0.05, least=60, found=zones(rows, c, 0.05, 60)),
        navigation=dict(width=30, level=287.5, fall=0.8, depth=navigation(rows, 30, 287.5, 0.8)),
        spurs=walls(rows),
        sediment=sediment(), pressure=pressure(), geodesy=geodesy(), forecast={str(lags): forecast(choptank(), lags) for lags in (3, 14)},
    )


def largest(a, b, at=""):
    """The largest relative difference between two results, and where."""
    if isinstance(a, dict):
        assert a.keys() == b.keys(), f"{at}: other names"
        return max(((largest(a[k], b[k], f"{at}.{k}")) for k in a if k not in ("made_with", "about")), default=(0, at))
    if isinstance(a, list):
        assert len(a) == len(b), f"{at}: other length"
        return max((largest(x, y, f"{at}[{i}]") for i, (x, y) in enumerate(zip(a, b))), default=(0, at))
    if isinstance(a, (int, float)) and not isinstance(a, bool):
        return abs(a - b) / max(1e-9, abs(a), abs(b)), at
    assert a == b, f"{at}: {a} and {b}"
    return 0, at


if __name__ == "__main__":
    now = json.loads(json.dumps(everything()))
    if "--write" in sys.argv:
        OUT.write_text(json.dumps(now, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
        print(f"Written: {OUT.relative_to(ROOT)}, {OUT.stat().st_size / 1024:.0f} KB")
    else:
        difference, place = largest(json.loads(OUT.read_text(encoding="utf-8")), now)
        print(f"Largest relative difference from the saved results: {difference:.1e} at {place or 'nowhere'}")
        sys.exit(difference > 1e-8)
