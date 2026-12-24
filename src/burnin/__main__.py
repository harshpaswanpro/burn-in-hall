"""Learn the score, compare the four rules and write reports/, assets/ and web/data.json."""
import json
from pathlib import Path

import matplotlib
import yaml

from .model import compare, learn

matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[2]
C = yaml.safe_load((ROOT / "config.yml").read_text())
FIRST = [0.5, 1.0, 1.5, 2.0]


def main():
    models = {str(h): learn(C, h) for h in FIRST}
    m = models[str(C["first_hours"])]
    out = {"as set": compare(C, m), "hold 5%": compare(C, m, held=0.05), "hold 30%": compare(C, m, held=0.3),
           "bad batch, 3x faults with no early sign": compare(C, m, silent=3)}
    for h in (0.5, 2.0):
        out[f"first check at {h} h"] = compare(C, models[str(h)], first=h)
    (ROOT / "reports/results.json").write_text(json.dumps({"weights": m["w"], **out}, indent=1))
    (ROOT / "web/data.json").write_text(json.dumps({"config": C, "first": FIRST, "models": models}))
    fig, ax = plt.subplots(figsize=(8, 3.8), dpi=150)
    shares = [0.02, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4]
    rows = [compare(C, m, held=s) for s in shares]
    for k, name, col in (("short", "Same shorter test for all", "#7d8785"), ("hottest", "Keep the hottest on", "#c2621b"), ("score", "Keep the riskiest on", "#0d6b66")):
        x, y = [r[k]["places"] for r in rows], [r[k]["escaped"] for r in rows]
        ax.plot(x, y, color=col, lw=2.4, marker="o", ms=4)
        i, dy = {"short": (3, 9), "hottest": (3, -11), "score": (3, -11)}[k]
        ax.text(x[i], y[i] + dy, name, color=col, ha="left" if dy > 0 else "right", va="center")
    f = rows[0]["fixed"]
    ax.plot(f["places"], f["escaped"], "s", color="#222", ms=8)
    ax.text(f["places"] + 12, f["escaped"], "Four hours for all", va="center")
    ax.set(xlim=(150, 760), ylim=(0, None), xlabel="Test places needed", ylabel="Faulty chargers sent out,\nper 10,000")
    ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout()
    fig.savefig(ROOT / "assets/places.png")
    for k, r in out.items():
        print(k)
        for a, b in r.items():
            print("  ", a, {x: round(y, 2) for x, y in b.items()})


if __name__ == "__main__":
    main()
