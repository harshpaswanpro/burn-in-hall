"""Finished chargers, their hidden faults and four ways to run a burn-in hall. web/model.js is the same model."""
import numpy as np

RULES = ["fixed", "short", "hottest", "score"]


class Rng:
    """mulberry32, one stream per charger, so that Python and the browser draw the same numbers."""

    def __init__(self, seeds):
        self.s = np.asarray(seeds, dtype=np.uint32) * np.uint32(2654435761)

    def u(self):
        self.s = self.s + np.uint32(0x6D2B79F5)
        t = (self.s ^ (self.s >> np.uint32(15))) * (self.s | np.uint32(1))
        t = t ^ (t + (t ^ (t >> np.uint32(7))) * (t | np.uint32(61)))
        return (t ^ (t >> np.uint32(14))).astype(float) / 4294967296

    def n(self):
        a, b = self.u(), self.u()
        return np.sqrt(-2 * np.log(1 - a)) * np.cos(2 * np.pi * b)


def make(c, seeds, silent=1.0):
    """Chargers coming off the line. silent > 1 is a bad batch with more faults that show no early sign."""
    r, f = Rng(seeds), list(c["faults"].values())
    rate = [c["faulty"] * k["share"] * (silent if i == 2 else 1) for i, k in enumerate(f)]
    pick, kind, lo = r.u(), np.full(len(seeds), -1), 0.0
    for i, p in enumerate(rate):
        kind[(pick >= lo) & (pick < lo + p)] = i
        lo += p
    z = r.n()
    fails = np.full(len(seeds), np.inf)
    heat, ripple = c["heat"]["spread"] * r.n(), c["ripple"]["spread"] * r.n()
    for i, k in enumerate(f):
        m = kind == i
        fails[m] = k["fails"][0] * np.exp(k["fails"][1] * z[m])
        heat[m] += k["heat"]
        ripple[m] += k["ripple"]
    shelf = np.floor(r.u() * c["shelves"])
    room = c["room"][0] + c["room"][1] * r.n()
    return {"kind": kind, "fails": fails, "heat": heat, "ripple": ripple, "shelf": shelf, "room": room, "e1": r.n(), "e2": r.n()}


def readings(c, d, hours):
    """What the hall can see after some hours: case temperature, output ripple, the shelf and the room."""
    warm = 1 - np.exp(-hours / c["heat"]["warm_up"])
    temp = d["room"] + c["shelf_heat"] * d["shelf"] + (28 + d["heat"]) * warm + c["heat"]["noise"] * d["e1"]
    return np.column_stack([np.ones(len(temp)), temp / 10, d["ripple"] + c["ripple"]["noise"] * d["e2"], d["shelf"], d["room"] / 10])


def learn(c, hours):
    """Logistic regression on old chargers that all had the long test. The label is what the test saw: failed or not."""
    d = make(c, np.arange(1000001, 1000001 + c["past_units"]))
    on = d["fails"] > hours
    X, y = readings(c, d, hours)[on], (d["fails"][on] < c["held_hours"]).astype(float)
    w = np.zeros(X.shape[1])
    for _ in range(40):
        p = 1 / (1 + np.exp(-np.clip(X @ w, -30, 30)))
        w += np.linalg.solve((X * (p * (1 - p))[:, None]).T @ X + 1e-3 * np.eye(len(w)), X.T @ (y - p) - 1e-3 * w)
    q = np.arange(101) / 100
    return {"w": w.tolist(), "score": np.quantile(X @ w, q).tolist(), "hottest": np.quantile(X[:, 1], q).tolist()}


def line(m, rule, held):
    """Hold a charger above this. Set from old chargers, because the next ones have not been made yet."""
    return m[rule][100 - round(100 * held)]


def hours_on(c, d, rule, first, held, m):
    """Hours each charger would stay on test if it did not fail."""
    n = len(d["fails"])
    if rule == "fixed":
        return np.full(n, float(c["fixed_hours"]))
    if rule == "short":  # the same total test time, shared out equally
        return np.full(n, first + held * (c["held_hours"] - first))
    X = readings(c, d, first)
    s = X @ np.array(m["w"]) if rule == "score" else X[:, 1]
    return np.where(s > line(m, rule, held), float(c["held_hours"]), first)


def result(c, d, h):
    ran = np.minimum(h, d["fails"]) + c["swap_minutes"] / 60
    shipped = d["fails"] >= h
    bad = shipped & (d["kind"] >= 0)
    return {"escaped": 1e4 * bad.sum() / shipped.sum(), "hours": float(ran.mean()), "places": float(c["units_a_year"] / c["days"] / c["hours_a_day"] * ran.mean())}


def compare(c, m, first=None, held=None, silent=1.0, n=None):
    first, held = first or c["first_hours"], c["held_share"] if held is None else held
    d = make(c, np.arange(1, (n or c["test_units"]) + 1), silent)
    return {k: result(c, d, hours_on(c, d, k, first, held, m)) for k in RULES}
