import json
import subprocess
from pathlib import Path

import numpy as np
import pytest
import yaml

from burnin.model import RULES, compare, hours_on, learn, make

ROOT = Path(__file__).resolve().parents[1]
C = yaml.safe_load((ROOT / "config.yml").read_text())


@pytest.fixture(scope="module")
def m():
    return learn(C, C["first_hours"])


@pytest.fixture(scope="module")
def r(m):
    return compare(C, m)


def test_score_beats_the_fixed_test_with_about_half_the_places(r):
    assert r["score"]["escaped"] < r["fixed"]["escaped"]
    assert r["score"]["places"] < 0.55 * r["fixed"]["places"]


def test_score_beats_simpler_rules_with_the_same_places(r):
    assert r["score"]["escaped"] < r["hottest"]["escaped"] < r["short"]["escaped"]
    assert max(r[k]["places"] for k in RULES[1:]) < 1.05 * min(r[k]["places"] for k in RULES[1:])


def test_about_the_chosen_share_is_held(m):
    d = make(C, np.arange(1, 40001))
    for k in ("hottest", "score"):
        assert np.mean(hours_on(C, d, k, 1.0, 0.15, m) > 1) == pytest.approx(0.15, abs=0.015)


def test_longer_test_lets_fewer_faults_out(m):
    a, b = compare(C, m), compare({**C, "fixed_hours": 8}, m)
    assert b["fixed"]["escaped"] < a["fixed"]["escaped"] and b["fixed"]["places"] > a["fixed"]["places"]


def test_batch_with_no_early_sign_hurts_the_score_most(m, r):
    bad = compare(C, m, silent=3)
    assert bad["score"]["escaped"] - r["score"]["escaped"] > bad["fixed"]["escaped"] - r["fixed"]["escaped"]


def test_web_page_gives_the_same_numbers(m):
    js = """import{make,compare}from'./web/model.js';const[c,m]=JSON.parse(process.argv[1]);
    console.log(JSON.stringify([1,3].map(s=>compare(c,Array.from({length:20000},(_,i)=>make(c,i+1,s)),m,1,.15))))"""
    got = json.loads(subprocess.run(["node", "--input-type=module", "-e", js, json.dumps([C, m])], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    for s, g in zip((1, 3), got):
        w = compare(C, m, silent=s, n=20000)
        for k in RULES:
            assert g[k] == pytest.approx(w[k], rel=1e-9)
