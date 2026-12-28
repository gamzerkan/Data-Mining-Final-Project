"""Collect the numbers the slide deck needs into results/deck_data.json.

Reads the result tables the notebook wrote, plus two small summaries of the raw
data, so the deck script never has numbers typed in by hand.
Run from the project root after the notebook:  python scripts/export_deck_data.py
"""
import json
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
import bankmarketing as bm  # noqa: E402

RES = ROOT / "results"
df = bm.load_data()

bins = [0, 60, 120, 180, 240, 300, 400, 500, 700, 1000, 5000]
dur = df.groupby(pd.cut(df.duration, bins, right=False), observed=True)["target"].mean()

tests = pd.read_csv(RES / "test_results.csv")
gains = pd.read_csv(RES / "gains_deciles.csv")
curve = pd.read_csv(RES / "feature_selection_curve.csv")
rules = pd.read_csv(RES / "small_tree_rules.csv")
temporal = pd.read_csv(RES / "temporal_check.csv")
imp = pd.read_csv(RES / "permutation_importance.csv", index_col=0)
cw = pd.read_csv(RES / "class_weights_check.csv")
sel = pd.read_csv(RES / "feature_selection_test.csv")

best = curve["CV PR-AUC"].max()
k = int(curve.loc[curve["CV PR-AUC"] >= best - 0.01, "k"].min())

data = {
    "n_calls": int(len(df)),
    "yes_rate": float(df.target.mean()),
    "duplicates_removed": 12,
    "n_test": 8236,
    "test_yes_rate": float(gains["yes"].sum() / gains["clients"].sum()),
    "duration_bins": {"labels": [f"{int(i.left)}–{int(i.right)}" for i in dur.index], "yes_rate": dur.round(4).tolist()},
    "results": tests[["Scenario", "Model", "PR-AUC", "ROC-AUC", "Recall", "Precision", "F1", "Accuracy", "PR-AUC 95% CI"]].to_dict("records"),
    "gains": gains[["part", "yes_rate", "lift", "cum_share_of_buyers"]].to_dict("records"),
    "curve": curve[["k", "added feature", "CV PR-AUC"]].rename(columns={"added feature": "feature", "CV PR-AUC": "pr_auc"}).to_dict("records"),
    "k_selected": k,
    "selected": curve["added feature"].head(k).tolist(),
    "selection_test": sel.to_dict("records"),
    "rules": rules.to_dict("records"),
    "temporal": temporal.to_dict("records"),
    "importance_precall": imp["Without duration"].dropna().sort_values(ascending=False).round(4).to_dict(),
    "duration_importance": float(imp.loc["duration", "With duration"]),
    "others_importance_sum_leaky": float(imp["With duration"].drop("duration").clip(lower=0).sum()),
    "class_weights": cw.to_dict("records"),
}
out = RES / "deck_data.json"
out.write_text(json.dumps(data, indent=1, ensure_ascii=False))
print(f"wrote {out}; k = {k}")
