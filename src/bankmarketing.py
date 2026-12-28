"""Helpers for the Bank Marketing classification and data-leakage project.

Everything the notebook needs lives here so the notebook stays readable:
loading and cleaning, the preprocessing pipeline, the three models, and the
evaluation helpers (bootstrap intervals, lift tables, rules of a small tree).
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GridSearchCV, StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "raw" / "bank-additional-full.csv"
RANDOM_STATE = 42

MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], start=1)}

CATEGORICAL = ["job", "marital", "education", "default", "housing", "loan",
               "contact", "month", "day_of_week", "poutcome"]
NUMERIC = ["age", "campaign", "previous",
           "emp.var.rate", "cons.price.idx", "cons.conf.idx", "euribor3m", "nr.employed"]
PDAYS = ["pdays"]
LEAKY = ["duration"]

# The 19 inputs a bank knows before dialing, and the 20 of the leaky benchmark.
PRE_CALL_FEATURES = ["age", "job", "marital", "education", "default", "housing", "loan",
                     "contact", "month", "day_of_week", "campaign", "pdays", "previous",
                     "poutcome", "emp.var.rate", "cons.price.idx", "cons.conf.idx",
                     "euribor3m", "nr.employed"]
LEAKY_FEATURES = PRE_CALL_FEATURES + LEAKY

ECONOMIC = ["emp.var.rate", "cons.price.idx", "cons.conf.idx", "euribor3m", "nr.employed"]


# --------------------------------------------------------------------------- data
def load_data(path: Path = DATA_PATH) -> pd.DataFrame:
    """Read the raw CSV, drop exact duplicates and add helper columns.

    Rows in the file are in calendar order (May 2008 to November 2010) but the
    year is not stored; it is recovered from the points where the month number
    goes backwards. Row order is kept, which the temporal split relies on.
    """
    df = pd.read_csv(path, sep=";")
    df = df.drop_duplicates().reset_index(drop=True)
    df["target"] = (df["y"] == "yes").astype(int)
    month_num = df["month"].map(MONTHS).to_numpy()
    df["year"] = 2008 + np.concatenate([[0], np.cumsum(np.diff(month_num) < 0)])
    df["month_num"] = month_num
    df["period"] = pd.to_datetime(dict(year=df["year"], month=df["month_num"], day=1))
    return df


# ----------------------------------------------------------------- preprocessing
def _split_pdays(x):
    """pdays = 999 means 'never contacted before'. Turn it into a flag plus a
    day count that is 0 for clients never contacted, so linear models do not
    read 999 as a very long gap."""
    x = np.asarray(x, dtype=float)
    contacted = (x != 999).astype(float)
    days = np.where(x == 999, 0.0, x)
    return np.column_stack([contacted, days])


def _pdays_names(transformer, input_features):
    return np.array(["contacted_before", "days_since_contact"])


def make_preprocessor(features: list[str]) -> ColumnTransformer:
    cats = [c for c in CATEGORICAL if c in features]
    nums = [c for c in NUMERIC + LEAKY if c in features]
    parts = [
        ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cats),
        ("num", StandardScaler(), nums),
    ]
    if "pdays" in features:
        parts.append(("pdays", Pipeline([
            ("split", FunctionTransformer(_split_pdays, feature_names_out=_pdays_names)),
            ("scale", StandardScaler()),
        ]), ["pdays"]))
    return ColumnTransformer(parts, verbose_feature_names_out=False)


# ------------------------------------------------------------------------ models
MODEL_NAMES = ["Logistic Regression", "Decision Tree", "Random Forest"]


def make_model(name: str, features: list[str], class_weight: str | None = "balanced",
               n_estimators: int = 300) -> Pipeline:
    if name == "Logistic Regression":
        clf = LogisticRegression(max_iter=3000, class_weight=class_weight)
    elif name == "Decision Tree":
        clf = DecisionTreeClassifier(class_weight=class_weight, random_state=RANDOM_STATE)
    elif name == "Random Forest":
        cw = "balanced_subsample" if class_weight else None
        clf = RandomForestClassifier(n_estimators=n_estimators, class_weight=cw,
                                     n_jobs=-1, random_state=RANDOM_STATE)
    else:
        raise ValueError(name)
    return Pipeline([("prep", make_preprocessor(features)), ("clf", clf)])


PARAM_GRIDS = {
    "Logistic Regression": {"clf__C": [0.01, 0.1, 1, 10]},
    "Decision Tree": {"clf__max_depth": [4, 6, 8, 10, 12],
                      "clf__min_samples_leaf": [20, 50, 100]},
    "Random Forest": {"clf__max_depth": [8, 12, 16, None],
                      "clf__min_samples_leaf": [1, 5, 20]},
}


def tune(name: str, features: list[str], X, y, cv_splits: int = 5) -> tuple[Pipeline, dict, float]:
    """Grid search on PR-AUC (average precision) with stratified CV on the
    training data only. The forest is tuned with 150 trees for speed and then
    refitted with 300."""
    cv = StratifiedKFold(cv_splits, shuffle=True, random_state=RANDOM_STATE)
    n_trees = 150 if name == "Random Forest" else 300
    est = make_model(name, features, n_estimators=n_trees)
    if name == "Random Forest":
        est.set_params(clf__n_jobs=1)
    search = GridSearchCV(est, PARAM_GRIDS[name], scoring="average_precision",
                          cv=cv, n_jobs=-1, refit=False)
    search.fit(X[features], y)
    best = make_model(name, features).set_params(**search.best_params_)
    best.fit(X[features], y)
    return best, search.best_params_, search.best_score_


# -------------------------------------------------------------------- evaluation
def evaluate(y_true, scores, threshold: float = 0.5) -> dict:
    pred = (scores >= threshold).astype(int)
    return {
        "PR-AUC": average_precision_score(y_true, scores),
        "ROC-AUC": roc_auc_score(y_true, scores),
        "Recall": recall_score(y_true, pred),
        "Precision": precision_score(y_true, pred, zero_division=0),
        "F1": f1_score(y_true, pred),
        "Accuracy": accuracy_score(y_true, pred),
    }


def bootstrap_ci(y_true, scores, metric=average_precision_score, n: int = 1000,
                 seed: int = RANDOM_STATE) -> tuple[float, float]:
    """95% percentile bootstrap interval of a metric on the test set."""
    rng = np.random.default_rng(seed)
    y_true = np.asarray(y_true)
    scores = np.asarray(scores)
    vals = []
    for _ in range(n):
        idx = rng.integers(0, len(y_true), len(y_true))
        if y_true[idx].min() == y_true[idx].max():
            continue
        vals.append(metric(y_true[idx], scores[idx]))
    return float(np.percentile(vals, 2.5)), float(np.percentile(vals, 97.5))


def gains_table(y_true, scores, bins: int = 10) -> pd.DataFrame:
    """Sort clients by score and cut the list into equal parts. For each part:
    the share who said yes, the lift over the average, and the cumulative share
    of all buyers reached so far."""
    d = pd.DataFrame({"y": np.asarray(y_true), "s": np.asarray(scores)})
    d = d.sort_values("s", ascending=False, kind="mergesort").reset_index(drop=True)
    d["part"] = np.floor(np.arange(len(d)) * bins / len(d)).astype(int) + 1
    base = d["y"].mean()
    g = d.groupby("part")["y"].agg(["size", "sum", "mean"])
    g.columns = ["clients", "yes", "yes_rate"]
    g["lift"] = g["yes_rate"] / base
    g["cum_share_of_buyers"] = g["yes"].cumsum() / d["y"].sum()
    g["cum_share_of_list"] = g["clients"].cumsum() / len(d)
    return g


def leaf_rules(tree_pipeline: Pipeline, X, y) -> pd.DataFrame:
    """One row per leaf of a fitted tree pipeline: the path as readable
    conditions, how many clients land there and the share who said yes."""
    prep = tree_pipeline.named_steps["prep"]
    tree = tree_pipeline.named_steps["clf"].tree_
    names = prep.get_feature_names_out()
    scaler_info = _scaling_lookup(prep)

    def describe(feat_idx, thr, go_left):
        name = names[feat_idx]
        if name in scaler_info:                      # undo standard scaling
            mean, scale = scaler_info[name]
            value = thr * scale + mean
            if name == "contacted_before":
                return "contacted before" if not go_left else "never contacted before"
            shown = f"{value:.1f}" if abs(value) >= 100 else f"{value:.3g}"
            return f"{name} {'<=' if go_left else '>'} {shown}"
        for col in CATEGORICAL:                      # one-hot column
            if name.startswith(col + "_"):
                level = name[len(col) + 1:]
                return f"{col} {'!=' if go_left else '=='} {level}"
        return f"{name} {'<=' if go_left else '>'} {thr:.3g}"

    paths = {}

    def walk(node, conds):
        if tree.children_left[node] == -1:
            paths[node] = conds
            return
        f, t = tree.feature[node], tree.threshold[node]
        walk(tree.children_left[node], conds + [describe(f, t, True)])
        walk(tree.children_right[node], conds + [describe(f, t, False)])

    walk(0, [])
    leaves = tree_pipeline.named_steps["clf"].apply(prep.transform(X))
    d = pd.DataFrame({"leaf": leaves, "y": np.asarray(y)})
    stats = d.groupby("leaf")["y"].agg(["size", "mean"])
    rows = [{"rule": " AND ".join(paths[leaf]), "clients": int(stats.loc[leaf, "size"]),
             "yes_rate": stats.loc[leaf, "mean"]} for leaf in stats.index]
    return pd.DataFrame(rows).sort_values("yes_rate", ascending=False).reset_index(drop=True)


def _scaling_lookup(prep: ColumnTransformer) -> dict:
    info = {}
    for name, trans, cols in prep.transformers_:
        if name == "num":
            for c, m, s in zip(cols, trans.mean_, trans.scale_):
                info[c] = (m, s)
        elif name == "pdays":
            sc = trans.named_steps["scale"]
            for c, m, s in zip(["contacted_before", "days_since_contact"], sc.mean_, sc.scale_):
                info[c] = (m, s)
    return info
