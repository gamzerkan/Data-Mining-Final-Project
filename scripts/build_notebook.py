"""Write notebooks/bank_marketing.ipynb from the cells below.

Keeping the cells in a plain Python file makes them easy to diff and edit;
run this script, then execute the notebook with
    jupyter nbconvert --to notebook --execute --inplace notebooks/bank_marketing.ipynb
"""
from pathlib import Path

import nbformat as nbf

ROOT = Path(__file__).resolve().parents[1]
cells = []


def md(text):
    cells.append(nbf.v4.new_markdown_cell(text.strip()))


def code(text):
    cells.append(nbf.v4.new_code_cell(text.strip()))


# ============================================================================ intro
md("""
# Who says "yes" before the call?
### Bank Marketing: classification and data-leakage analysis

**Data Mining group project, 2026–2027.** Gamze Erkan, Efe Taycı, Efe Lazut, Alim Aldemir, Doğukan Toprak

A Portuguese bank phones clients to sell a term deposit. About 11% say yes. We want to rank
clients **before anyone dials**, so the bank calls the likely buyers first.

The dataset has a trap. The column `duration` (call length in seconds) predicts the answer very
well, but it is only known **after** the call. A model that uses it looks great and cannot be
used. This is data leakage.

**Research questions**
1. How much does `duration` inflate model performance?
2. How well can we predict using only pre-call information?
3. Does feature selection make models easier to interpret?

**Design:** 2 scenarios (with / without `duration`) × 3 models (Logistic Regression,
Decision Tree, Random Forest) = 6 results, scored mainly by **PR-AUC**.
""")

code("""
import sys, warnings
from pathlib import Path
sys.path.insert(0, str(Path.cwd().parent / "src"))
warnings.filterwarnings("ignore", category=FutureWarning)

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import matplotlib.ticker as mtick
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.metrics import precision_recall_curve, average_precision_score, roc_auc_score
from sklearn.inspection import permutation_importance
from sklearn.tree import DecisionTreeClassifier

import bankmarketing as bm

FIG = bm.ROOT / "figures"; FIG.mkdir(exist_ok=True)
RES = bm.ROOT / "results"; RES.mkdir(exist_ok=True)

ORANGE, TEAL, NAVY, GREY = "#E8833A", "#1F7A7A", "#14213D", "#B8C4CE"
plt.rcParams.update({"figure.dpi": 110, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.titleweight": "bold", "axes.titlesize": 13, "font.size": 12,
                     "legend.fontsize": 11})
pd.set_option("display.float_format", "{:.3f}".format)

def save(fig, name):
    fig.savefig(FIG / f"{name}.png", bbox_inches="tight", dpi=150)
""")

# ============================================================================= data
md("""
## 1. Data and cleaning

`bank-additional-full.csv` from the UCI Machine Learning Repository (Moro, Cortez & Rita, 2014):
41,188 calls, 20 input features and the target `y`.

Cleaning decisions:
- **12 exact duplicate rows are removed.**
- **"unknown" is kept as its own category.** It is common (21% of `default`) and may carry
  information, for example a client who does not disclose a default.
- **`pdays = 999` means "never contacted before".** It is turned into a flag plus a day count, so
  linear models do not read 999 as a very long gap.
- The file is in calendar order but has no year column; the year is recovered from where the
  month goes backwards. This is only used for the time plots and the temporal check.
""")

code("""
df = bm.load_data()
print(f"{len(df):,} calls after removing duplicates; {df.target.mean():.1%} said yes")
df.head()
""")

code("""
unknown = (df[bm.CATEGORICAL] == "unknown").mean().sort_values(ascending=False)
unknown = unknown[unknown > 0].rename("share unknown").to_frame()
unknown["yes rate when unknown"] = [df.loc[df[c] == "unknown", "target"].mean() for c in unknown.index]
unknown["yes rate otherwise"] = [df.loc[df[c] != "unknown", "target"].mean() for c in unknown.index]
unknown
""")

md("""
### 1.1 The target is heavily imbalanced
""")

code("""
counts = df.y.value_counts()
fig, ax = plt.subplots(figsize=(7, 1.4))
ax.barh([0], counts["no"], color=GREY); ax.barh([0], counts["yes"], left=counts["no"], color=ORANGE)
ax.text(counts["no"] / 2, 0, f"No · {counts['no'] / len(df):.1%}", ha="center", va="center", color=NAVY)
ax.text(counts["no"] + counts["yes"] / 2, 0, f"Yes\\n{counts['yes'] / len(df):.1%}", ha="center", va="center", color="white", fontsize=8)
ax.set_xlim(0, len(df)); ax.axis("off"); ax.set_title(f"{len(df):,} calls: only about 1 in 9 said yes", loc="left")
save(fig, "01_target_balance"); plt.show()
""")

md("""
A model that always answers "no" is already **88.7% accurate** and finds nobody. That is why
accuracy is reported last. We rank models by **PR-AUC** (area under the precision–recall curve):
random guessing scores about 0.11, the share of yes. We also report Recall, Precision and F1 at a
threshold of 0.5, and ROC-AUC.
""")

md("""
### 1.2 Who says yes? A first look
""")

code("""
fig, axes = plt.subplots(2, 3, figsize=(12, 8.5))
base = df.target.mean()
for ax, col in zip(axes.flat, ["poutcome", "contact", "job", "month", "education", "day_of_week"]):
    order = list(bm.MONTHS) if col == "month" else None
    g = df.groupby(col)["target"].agg(["mean", "size"])
    if order: g = g.reindex([m for m in order if m in g.index])
    else: g = g.sort_values("mean")
    ax.barh(g.index, g["mean"], color=[ORANGE if v > base else GREY for v in g["mean"]])
    ax.axvline(base, color=NAVY, lw=1, ls="--")
    ax.xaxis.set_major_formatter(mtick.PercentFormatter(1, decimals=0))
    ax.set_title(col)
fig.suptitle("Share who said yes by group (dashed line: 11% average)", fontweight="bold", x=0.01, ha="left")
fig.tight_layout(); save(fig, "02_yes_rate_by_group"); plt.show()
""")

code("""
fig, axes = plt.subplots(1, 3, figsize=(12, 4))
for ax, col in zip(axes, ["age", "campaign", "euribor3m"]):
    bins = {"age": np.arange(15, 100, 5), "campaign": [0, 1, 2, 3, 4, 5, 7, 10, 60], "euribor3m": np.arange(0.5, 5.6, 0.5)}[col]
    g = df.groupby(pd.cut(df[col], bins), observed=True)["target"].agg(["mean", "size"])
    g = g[g["size"] >= 50]
    ax.bar(range(len(g)), g["mean"], color=TEAL)
    ax.set_xticks(range(len(g))); ax.set_xticklabels([str(i) for i in g.index], rotation=60, fontsize=9)
    ax.yaxis.set_major_formatter(mtick.PercentFormatter(1, decimals=0)); ax.set_title(f"Yes rate by {col}")
fig.tight_layout(); save(fig, "03_yes_rate_numeric"); plt.show()
""")

md("""
Clients who said yes in a previous campaign (`poutcome = success`) say yes again about 65% of the
time. Mobile (`cellular`) contacts, students and retirees, and the months March, September,
October and December stand out. Low Euribor rates go with more yeses.
""")

md("""
### 1.3 Time: the bank called less, and a larger share said yes
""")

code("""
monthly = df.groupby("period").agg(calls=("target", "size"), yes_rate=("target", "mean"), euribor=("euribor3m", "mean"))
fig, ax = plt.subplots(figsize=(11, 4))
colors = [ORANGE if n >= 100 else "#F5CBA7" for n in monthly.calls]
ax.bar(monthly.index, monthly.yes_rate, width=25, color=colors)
ax.yaxis.set_major_formatter(mtick.PercentFormatter(1, decimals=0)); ax.set_ylabel("share who said yes")
ax2 = ax.twinx(); ax2.plot(monthly.index, monthly.euribor, color=NAVY, lw=1.5); ax2.set_ylabel("Euribor 3-month (line)")
ax2.spines["top"].set_visible(False)
ax.set_title("Each column is one month of calls (pale: fewer than 100 calls)", loc="left")
save(fig, "04_monthly_yes_rate"); plt.show()
monthly.T
""")

md("""
Calls are concentrated in May–August 2008. Later the bank called far fewer people, a much larger
share said yes, and interest rates fell. The economic indicators therefore also tell a model
**when** a call was made. We test what this means for new calls in Section 5.
""")

md("""
### 1.4 Why `duration` leaks the answer
""")

code("""
bins = [0, 60, 120, 180, 240, 300, 400, 500, 700, 1000, 5000]
g = df.groupby(pd.cut(df.duration, bins, right=False), observed=True)["target"].agg(["mean", "size"])
fig, ax = plt.subplots(figsize=(10, 3.5))
ax.bar(range(len(g)), g["mean"], color=ORANGE)
ax.set_xticks(range(len(g))); ax.set_xticklabels([f"{int(i.left)}–{int(i.right)}" for i in g.index], fontsize=10)
ax.set_xlabel("call length (seconds)"); ax.yaxis.set_major_formatter(mtick.PercentFormatter(1, decimals=0))
ax.set_title("Long calls end in yes: share who said yes by call length", loc="left")
save(fig, "05_duration_leak"); plt.show()
print("Calls of 0 seconds:", (df.duration == 0).sum(), "| yes among them:", df.loc[df.duration == 0, "target"].sum())
g
""")

md("""
Almost nobody says yes on a call shorter than a minute; most calls longer than about 8 minutes end
in yes. Interested people stay on the phone. But the call length exists only once the call is
over, so it cannot help decide **whom to call**. The dataset authors make the same point.
""")

# ============================================================================ split
md("""
## 2. Train / test split

80% train, 20% test, **stratified** so both parts keep the 11.3% share of yes. All tuning uses
5-fold stratified cross-validation inside the training part; the test part is used once, at the end.
""")

code("""
train, test = train_test_split(df, test_size=0.2, stratify=df.target, random_state=bm.RANDOM_STATE)
y_train, y_test = train.target.values, test.target.values
print(f"train {len(train):,} calls ({y_train.mean():.2%} yes) | test {len(test):,} calls ({y_test.mean():.2%} yes)")
""")

# =========================================================================== models
md("""
## 3. Six models: 3 algorithms × 2 scenarios

| | Features |
|---|---|
| **With duration** (leaky benchmark) | all 20 inputs |
| **Without duration** (realistic, pre-call) | 19 inputs |

- **Logistic Regression**: simple, interpretable baseline (one-hot categories, scaled numbers).
- **Decision Tree**: readable if-then rules.
- **Random Forest**: strong, captures non-linear patterns.

All three use **class weights** so the rare "yes" counts as much as the frequent "no".
Hyperparameters are chosen by grid search on cross-validated PR-AUC.
""")

code("""
SCENARIOS = {"With duration": bm.LEAKY_FEATURES, "Without duration": bm.PRE_CALL_FEATURES}
models, scores, rows = {}, {}, []
for scen, feats in SCENARIOS.items():
    for name in bm.MODEL_NAMES:
        model, params, cv_score = bm.tune(name, feats, train, y_train)
        s = model.predict_proba(test[feats])[:, 1]
        models[scen, name], scores[scen, name] = model, s
        lo, hi = bm.bootstrap_ci(y_test, s)
        rows.append({"Scenario": scen, "Model": name, "CV PR-AUC": cv_score,
                     **bm.evaluate(y_test, s), "PR-AUC 95% CI": f"{lo:.3f}–{hi:.3f}",
                     "Best params": ", ".join(f"{k.split('__')[1]}={v}" for k, v in params.items())})
        print(f"{scen:17s} {name:20s} test PR-AUC {rows[-1]['PR-AUC']:.3f}  [{lo:.3f}, {hi:.3f}]")
results = pd.DataFrame(rows)
results.to_csv(RES / "test_results.csv", index=False)
results
""")

md("""
### 3.1 The headline table (slide 7)
""")

code("""
grid = results.pivot(index="Scenario", columns="Model", values="PR-AUC")[bm.MODEL_NAMES].loc[list(SCENARIOS)]
inflation = (grid.loc["With duration"] / grid.loc["Without duration"] - 1).rename("Inflation")
summary = pd.concat([grid, inflation.to_frame().T])
summary.to_csv(RES / "pr_auc_grid.csv")
display(summary.style.format("{:.3f}").format("{:+.0%}", subset=pd.IndexSlice["Inflation", :]))
""")

code("""
fig, ax = plt.subplots(figsize=(9, 4))
x = np.arange(3); w = 0.36
for i, (scen, col) in enumerate([("With duration", ORANGE), ("Without duration", TEAL)]):
    vals = grid.loc[scen].values
    bars = ax.bar(x + (i - 0.5) * w, vals, w, color=col, label=scen)
    ax.bar_label(bars, fmt="%.2f", fontsize=9)
ax.axhline(y_test.mean(), color=NAVY, ls="--", lw=1); ax.text(-0.45, y_test.mean() + 0.015, f"random guess ({y_test.mean():.2f})", fontsize=8)
ax.set_xticks(x); ax.set_xticklabels(bm.MODEL_NAMES); ax.set_ylabel("PR-AUC on test"); ax.set_ylim(0, 1)
ax.legend(frameon=False); ax.set_title("Call duration makes every model look much better", loc="left")
save(fig, "06_pr_auc_grid"); plt.show()
""")

code("""
fig, axes = plt.subplots(1, 2, figsize=(10, 4.4), sharey=True)
for ax, scen in zip(axes, SCENARIOS):
    for name, col in zip(bm.MODEL_NAMES, [GREY, TEAL, ORANGE]):
        p, r, _ = precision_recall_curve(y_test, scores[scen, name])
        ax.plot(r, p, color=col, lw=2, label=f"{name} ({average_precision_score(y_test, scores[scen, name]):.2f})")
    ax.axhline(y_test.mean(), color=NAVY, ls="--", lw=1)
    ax.set_xlabel("Recall (share of buyers found)"); ax.set_title(scen, loc="left"); ax.legend(frameon=False, fontsize=10)
axes[0].set_ylabel("Precision (share of calls that are yes)")
fig.tight_layout(); save(fig, "07_pr_curves"); plt.show()
""")

md("""
### 3.2 Challenge: what if we drop the class weights?
""")

code("""
rows = []
for name in bm.MODEL_NAMES:
    best = models["Without duration", name]
    params = {k: v for k, v in best.get_params().items() if k in bm.PARAM_GRIDS[name]}
    m = bm.make_model(name, bm.PRE_CALL_FEATURES, class_weight=None).set_params(**params).fit(train[bm.PRE_CALL_FEATURES], y_train)
    s = m.predict_proba(test[bm.PRE_CALL_FEATURES])[:, 1]
    for cw, sc in [("balanced", scores["Without duration", name]), ("none", s)]:
        rows.append({"Model": name, "Class weights": cw, **bm.evaluate(y_test, sc)})
no_weights = pd.DataFrame(rows).set_index(["Model", "Class weights"])
no_weights.to_csv(RES / "class_weights_check.csv")
no_weights
""")

md("""
Class weights hardly change PR-AUC or ROC-AUC, which measure **ranking**. They change the
**threshold behaviour**: without weights, a score of 0.5 is rarely reached, so recall at 0.5
collapses while accuracy rises. For a call list, ranking is what matters; the threshold is then a
business choice (see the cost table below).
""")

# ============================================================================== use
md("""
## 4. Using the pre-call model: a call list

The realistic Random Forest gives every client a score. Sort the list by score and call from the top.
""")

code("""
rf = models["Without duration", "Random Forest"]
rf_scores = scores["Without duration", "Random Forest"]
gains = bm.gains_table(y_test, rf_scores, bins=10)
gains.to_csv(RES / "gains_deciles.csv")
g100 = bm.gains_table(y_test, rf_scores, bins=100)
leaky100 = bm.gains_table(y_test, scores["With duration", "Random Forest"], bins=100)
print(f"Top 10% of the list: yes rate {gains.yes_rate.iloc[0]:.1%} = {gains.lift.iloc[0]:.1f}× the average {y_test.mean():.1%}")
print(f"Calling the top 20% reaches {g100.cum_share_of_buyers.iloc[19]:.0%} of all buyers (random order: 20%)")
gains
""")

code("""
fig, axes = plt.subplots(1, 2, figsize=(11, 4.4))
ax = axes[0]
ax.bar(range(1, 101), g100.yes_rate, color=[ORANGE if i < 20 else GREY for i in range(100)], width=0.9)
ax.axhline(y_test.mean(), color=NAVY, ls="--", lw=1)
ax.yaxis.set_major_formatter(mtick.PercentFormatter(1, decimals=0))
ax.set_xlabel("position in the call list (each column = 1%)"); ax.set_ylabel("share who said yes")
ax.set_title("Pre-call Random Forest: clients sorted best first", loc="left")
ax = axes[1]
xs = np.r_[0, g100.cum_share_of_list]
ax.plot(xs, np.r_[0, g100.cum_share_of_buyers], color=TEAL, lw=2.5, label="Our model (before the call)")
ax.plot(xs, np.r_[0, leaky100.cum_share_of_buyers], color=ORANGE, lw=1.5, ls=":", label="Model that knows call length")
ax.plot([0, 1], [0, 1], color=GREY, lw=1.5, label="Random order")
ax.xaxis.set_major_formatter(mtick.PercentFormatter(1, decimals=0)); ax.yaxis.set_major_formatter(mtick.PercentFormatter(1, decimals=0))
ax.set_xlabel("share of list called"); ax.set_ylabel("share of all buyers reached"); ax.legend(frameon=False, fontsize=10)
ax.set_title("Cumulative gains", loc="left")
fig.tight_layout(); save(fig, "08_call_list_gains"); plt.show()
""")

md("""
### 4.1 Is it worth calling more? An example cost table

The amounts are **examples, not from the data**: €5 per call and €40 value per yes.
Profit = 40 × yeses − 5 × calls, scaled to the test set.
""")

code("""
COST, VALUE = 5, 40
order = np.argsort(-rf_scores, kind="mergesort"); ys = y_test[order]
rows = []
for share in [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.75, 1.0]:
    n = int(round(share * len(ys))); yes = ys[:n].sum()
    rows.append({"share called": share, "calls": n, "yes": yes, "yes rate": yes / n,
                 "buyers reached": yes / ys.sum(), "profit (€)": VALUE * yes - COST * n})
cost_table = pd.DataFrame(rows)
cumprofit = VALUE * np.cumsum(ys) - COST * np.arange(1, len(ys) + 1)
print(f"Best profit at the top {(cumprofit.argmax() + 1) / len(ys):.0%} of the list: €{cumprofit.max():,.0f} (calling everyone: €{cumprofit[-1]:,.0f})")
cost_table
""")

# ========================================================================= temporal
md("""
## 5. Challenge: newer calls the model never saw

A random split mixes old and new calls. Here we train on the **oldest 80%** of calls (file order)
and test on the **newest 20%**, using the same hyperparameters. We compare ROC-AUC because the
share of yes changes a lot between the two parts, and PR-AUC depends on that share.
""")

code("""
cut = int(len(df) * 0.8)
old, new = df.iloc[:cut], df.iloc[cut:]
print(f"oldest 80%: {old.period.min():%b %Y}–{old.period.max():%b %Y}, {old.target.mean():.1%} yes")
print(f"newest 20%: {new.period.min():%b %Y}–{new.period.max():%b %Y}, {new.target.mean():.1%} yes")
rows = []
for name in bm.MODEL_NAMES:
    best = models["Without duration", name]
    params = {k: v for k, v in best.get_params().items() if k in bm.PARAM_GRIDS[name]}
    m = bm.make_model(name, bm.PRE_CALL_FEATURES).set_params(**params).fit(old[bm.PRE_CALL_FEATURES], old.target)
    s = m.predict_proba(new[bm.PRE_CALL_FEATURES])[:, 1]
    rows.append({"Model": name, "ROC-AUC random split": roc_auc_score(y_test, scores["Without duration", name]),
                 "ROC-AUC newest 20%": roc_auc_score(new.target, s),
                 "PR-AUC newest 20%": average_precision_score(new.target, s), "Base rate newest 20%": new.target.mean()})
temporal = pd.DataFrame(rows).set_index("Model")
temporal.to_csv(RES / "temporal_check.csv")
temporal
""")

code("""
fig, ax = plt.subplots(figsize=(8, 3.5))
x = np.arange(3); w = 0.36
for i, (col, c) in enumerate([("ROC-AUC random split", TEAL), ("ROC-AUC newest 20%", ORANGE)]):
    b = ax.bar(x + (i - 0.5) * w, temporal[col] - 0.5, w, bottom=0.5, color=c, label=col)
    ax.bar_label(b, labels=[f"{v:.2f}" for v in temporal[col]], fontsize=9)
ax.set_ylim(0.5, 0.9); ax.set_xticks(x); ax.set_xticklabels(bm.MODEL_NAMES); ax.legend(frameon=False, fontsize=10)
ax.set_title("Newer calls are harder to rank (ROC-AUC, 0.50 = guessing)", loc="left")
save(fig, "09_temporal_check"); plt.show()
""")

md("""
Every model ranks the newest calls less well. The economic indicators barely vary inside the new
period, and the new calls look very different (a much higher share of yes). The random-split
results are therefore an **optimistic** estimate for future campaigns.
""")

# ======================================================================== explain
md("""
## 6. What the models rely on

**Permutation importance:** shuffle one input column on the test set and measure how much PR-AUC
drops. A large drop means the model relies on that input. Inputs that overlap (the five economic
indicators move together) share credit, so each one looks less important than the group.
""")

code("""
imp = {}
for scen, feats in SCENARIOS.items():
    r = permutation_importance(models[scen, "Random Forest"], test[feats], y_test, scoring="average_precision",
                               n_repeats=5, random_state=bm.RANDOM_STATE, n_jobs=-1)
    imp[scen] = pd.Series(r.importances_mean, index=feats)
importance = pd.DataFrame(imp).sort_values("Without duration", ascending=False)
importance.to_csv(RES / "permutation_importance.csv")
fig, axes = plt.subplots(1, 2, figsize=(11, 6))
for ax, scen, col in zip(axes, SCENARIOS, [ORANGE, TEAL]):
    s = importance[scen].dropna().sort_values()
    ax.barh(s.index, s.values, color=[NAVY if f in bm.ECONOMIC else col for f in s.index])
    ax.set_title(f"Random Forest, {scen.lower()}", loc="left"); ax.set_xlabel("drop in PR-AUC when shuffled")
fig.suptitle("Navy bars: economic indicators", x=0.01, ha="left", fontsize=12)
fig.tight_layout(); save(fig, "10_permutation_importance"); plt.show()
importance
""")

code("""
lr = models["Without duration", "Logistic Regression"]
coefs = pd.Series(lr.named_steps["clf"].coef_[0], index=lr.named_steps["prep"].get_feature_names_out())
top = pd.concat([coefs.nlargest(8), coefs.nsmallest(8)]).sort_values()
fig, ax = plt.subplots(figsize=(8, 5))
ax.barh(top.index, top.values, color=[ORANGE if v > 0 else TEAL for v in top.values]); ax.axvline(0, color=NAVY, lw=0.8)
ax.set_title("Logistic Regression (pre-call): largest coefficients", loc="left"); ax.set_xlabel("log-odds per unit (numbers are standardised)")
save(fig, "11_logreg_coefficients"); plt.show()
""")

md("""
The logistic coefficients of the economic indicators are large and of opposite sign because the
indicators are strongly correlated; individually they should not be read as causes.
""")

code("""
corr = df[bm.ECONOMIC].corr()
corr.style.background_gradient(cmap="RdBu_r", vmin=-1, vmax=1).format("{:.2f}")
""")

# ====================================================================== selection
md("""
## 7. Feature selection: how many features are enough?

1. Rank the 19 pre-call features by permutation importance of a forest fitted on 75% of the
   **training** set and measured on the other 25% (the test set is not touched).
2. For k = 1 … 19, keep the top-k features and measure the forest's 5-fold CV PR-AUC on the training set.
""")

code("""
fit_part, val_part = train_test_split(train, test_size=0.25, stratify=train.target, random_state=bm.RANDOM_STATE)
rf_params = {k: v for k, v in rf.get_params().items() if k in bm.PARAM_GRIDS["Random Forest"]}
ranker = bm.make_model("Random Forest", bm.PRE_CALL_FEATURES, n_estimators=200).set_params(**rf_params)
ranker.fit(fit_part[bm.PRE_CALL_FEATURES], fit_part.target)
r = permutation_importance(ranker, val_part[bm.PRE_CALL_FEATURES], val_part.target, scoring="average_precision",
                           n_repeats=10, random_state=bm.RANDOM_STATE, n_jobs=-1)
ranking = pd.Series(r.importances_mean, index=bm.PRE_CALL_FEATURES).sort_values(ascending=False)
ranking
""")

code("""
cv = StratifiedKFold(5, shuffle=True, random_state=bm.RANDOM_STATE)
curve = []
for k in range(1, len(ranking) + 1):
    feats = list(ranking.index[:k])
    m = bm.make_model("Random Forest", feats, n_estimators=150).set_params(**rf_params)
    cvs = cross_val_score(m, train[feats], y_train, scoring="average_precision", cv=cv, n_jobs=-1)
    curve.append({"k": k, "added feature": feats[-1], "CV PR-AUC": cvs.mean(), "sd": cvs.std()})
curve = pd.DataFrame(curve).set_index("k")
curve.to_csv(RES / "feature_selection_curve.csv")
best = curve["CV PR-AUC"].max()
K = int(curve.index[curve["CV PR-AUC"] >= best - 0.01].min())   # smallest k within 0.01 of the best
SELECTED = list(ranking.index[:K])
print(f"Best CV PR-AUC {best:.3f}. Smallest k within 0.01 of it: k = {K} -> {SELECTED}")
curve
""")

code("""
fig, ax = plt.subplots(figsize=(10, 4.4))
ax.errorbar(curve.index, curve["CV PR-AUC"], yerr=curve["sd"], color=TEAL, marker="o", capsize=3)
ax.axvline(K, color=ORANGE, ls="--"); ax.text(K + 0.2, curve["CV PR-AUC"].min(), f"k = {K}", color=ORANGE)
ax.set_xticks(curve.index); ax.set_xticklabels([f"{k}. {f}" for k, f in zip(curve.index, curve["added feature"])], fontsize=10, rotation=45, ha="right")
ax.set_ylabel("CV PR-AUC"); ax.set_title("How many features are enough? (Random Forest, pre-call)", loc="left")
save(fig, "12_feature_selection_curve"); plt.show()
""")

code("""
rows = []
for name in bm.MODEL_NAMES:
    best_m = models["Without duration", name]
    params = {k: v for k, v in best_m.get_params().items() if k in bm.PARAM_GRIDS[name]}
    m = bm.make_model(name, SELECTED).set_params(**params).fit(train[SELECTED], y_train)
    s = m.predict_proba(test[SELECTED])[:, 1]
    rows.append({"Model": name, "PR-AUC all 19": average_precision_score(y_test, scores["Without duration", name]),
                 f"PR-AUC top {K}": average_precision_score(y_test, s),
                 "ROC-AUC all 19": roc_auc_score(y_test, scores["Without duration", name]),
                 f"ROC-AUC top {K}": roc_auc_score(y_test, s)})
selection = pd.DataFrame(rows).set_index("Model")
selection.to_csv(RES / "feature_selection_test.csv")
selection
""")

md("""
### 7.1 A small, readable tree on the selected features

A depth-3 decision tree has at most 8 leaves, so it can be read as 8 rules.
""")

code("""
small = bm.make_model("Decision Tree", SELECTED).set_params(clf__max_depth=3, clf__min_samples_leaf=100)
small.fit(train[SELECTED], y_train)
small_scores = small.predict_proba(test[SELECTED])[:, 1]
print(f"Depth-3 tree on {K} features: test PR-AUC {average_precision_score(y_test, small_scores):.3f}, "
      f"ROC-AUC {roc_auc_score(y_test, small_scores):.3f} "
      f"(full forest: PR-AUC {average_precision_score(y_test, rf_scores):.3f})")
rules = bm.leaf_rules(small, test[SELECTED], y_test)
rules.to_csv(RES / "small_tree_rules.csv", index=False)
with pd.option_context("display.max_colwidth", 200):
    display(rules)
""")

md("""
## 8. Answers

The numbers below are filled in from the results above.
""")

code("""
inf = inflation
q2 = gains.lift.iloc[0]
print("Q1. How much does duration inflate performance?")
for name in bm.MODEL_NAMES:
    print(f"    {name:20s} PR-AUC {grid.loc['Without duration', name]:.3f} -> {grid.loc['With duration', name]:.3f}  ({inf[name]:+.0%})")
print("\\nQ2. How well can we predict before the call?")
print(f"    Random Forest PR-AUC {grid.loc['Without duration', 'Random Forest']:.3f} (random guess {y_test.mean():.3f}),"
      f" ROC-AUC {roc_auc_score(y_test, rf_scores):.3f}")
print(f"    Top 10% of the list: {q2:.1f}x the average yes rate; top 20% reaches {g100.cum_share_of_buyers.iloc[19]:.0%} of buyers")
print(f"    On the newest 20% of calls the forest's ROC-AUC falls to {temporal.loc['Random Forest', 'ROC-AUC newest 20%']:.2f}")
print("\\nQ3. Does feature selection make models easier to interpret?")
print(f"    {K} of 19 features keep most of the performance: {SELECTED}")
print(f"    Economic indicators among them: {[f for f in SELECTED if f in bm.ECONOMIC]}")
print(f"    A depth-3 tree (8 rules) on them reaches PR-AUC {average_precision_score(y_test, small_scores):.3f}")
""")

md("""
**Limitations**
- One bank, one product, 2008–2010; the period includes the financial crisis.
- `campaign` counts contacts *in this campaign including the last one*; for a strict
  pre-call model it should be the count before the call. We keep it, as most studies do.
- The economic indicators mainly encode *when* a call was made; performance on new periods is lower (Section 5).
- Scores order clients; they are not calibrated probabilities.

**Reference:** Moro, S., Cortez, P. & Rita, P. (2014). A data-driven approach to predict the success
of bank telemarketing. *Decision Support Systems*, 62, 22–31.
""")

nb = nbf.v4.new_notebook()
nb["cells"] = cells
nb["metadata"]["kernelspec"] = {"name": "python3", "display_name": "Python 3", "language": "python"}
out = ROOT / "notebooks" / "bank_marketing.ipynb"
out.parent.mkdir(exist_ok=True)
nbf.write(nb, out)
print(f"wrote {out} ({len(cells)} cells)")
