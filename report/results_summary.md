# Results summary

All numbers come from `notebooks/bank_marketing.ipynb` (tables in `results/`, figures in `figures/`).
Test set: 8,236 calls (20%, stratified), 11.3% yes. Random guessing scores PR-AUC 0.113.

## Slide 7: 2 scenarios × 3 models (test PR-AUC)

| | Logistic Regression | Decision Tree | Random Forest |
|---|---|---|---|
| **With duration** (benchmark, leaky) | **0.59** | **0.63** | **0.67** |
| **Without duration** (realistic, pre-call) | **0.45** | **0.47** | **0.48** |
| Inflation from duration | +33% | +35% | +37% |

95% bootstrap intervals (1,000 resamples): with duration 0.56–0.63 / 0.60–0.67 / 0.64–0.70;
without duration 0.41–0.48 / 0.44–0.51 / 0.45–0.52.

### Full test metrics (threshold 0.50, class weights on)

| Scenario | Model | PR-AUC | ROC-AUC | Recall | Precision | F1 | Accuracy |
|---|---|---|---|---|---|---|---|
| With duration | Logistic Regression | 0.592 | 0.940 | 0.907 | 0.450 | 0.602 | 0.865 |
| With duration | Decision Tree | 0.634 | 0.943 | 0.936 | 0.420 | 0.580 | 0.847 |
| With duration | Random Forest | 0.666 | 0.949 | 0.894 | 0.497 | 0.639 | 0.886 |
| Without duration | Logistic Regression | 0.446 | 0.800 | 0.645 | 0.359 | 0.462 | 0.830 |
| Without duration | Decision Tree | 0.470 | 0.801 | 0.658 | 0.370 | 0.474 | 0.835 |
| Without duration | Random Forest | 0.485 | 0.814 | 0.633 | 0.427 | 0.510 | 0.863 |

Chosen by 5-fold CV PR-AUC: LR C=1 (C=10 with duration); DT max_depth=12, min_samples_leaf=100
(8 / 50 with duration); RF 300 trees, max_depth=12, min_samples_leaf=5 (16 / 5 with duration).

## Answers to the research questions

**1. How much does duration inflate performance?** By about a third: PR-AUC rises 33–37% and
ROC-AUC jumps from about 0.80 to about 0.94 for every model. Shuffling `duration` costs the
leaky forest 0.29 PR-AUC, more than all other features combined. The gain is not real: call
length exists only after the call.

**2. How well can we predict before the call?** Useful ranking, not certainty. The pre-call
Random Forest reaches PR-AUC 0.48 (4.3× random) and ROC-AUC 0.81. In the top 10% of the
sorted list, 52.8% say yes, **4.7× the average**; calling the top 20% reaches **66% of all buyers**.
With example costs (€5 per call, €40 per yes) profit peaks at about the top 16% of the list.

**3. Does feature selection make models easier to interpret?** Partly. **7 of 19 features**
(pdays, contact, poutcome, nr.employed, euribor3m, emp.var.rate, campaign) keep most of the
performance (CV PR-AUC 0.46 against 0.47 with all 19; test PR-AUC for the forest 0.476 against
0.485). But three of the seven are overlapping economic indicators, so they cannot be read one by
one. A depth-3 tree on them (8 rules) reaches PR-AUC 0.39.

## Challenges

- **No class weights:** PR-AUC and ROC-AUC barely change (ranking is the same); recall at 0.50
  drops from about 0.64 to about 0.22 while accuracy rises to about 0.90. The threshold is a business choice.
- **Newest calls:** training on the oldest 80% (May 2008–May 2009, 6.4% yes) and testing on the
  newest 20% (May 2009–Nov 2010, 30.8% yes) lowers ROC-AUC: Random Forest 0.81 → 0.73,
  Logistic Regression 0.80 → 0.70, Decision Tree 0.80 → 0.58. The random-split results are optimistic.

## Eight rules of the small tree (test set, yes rate; average 11%)

| Rule | Clients | Yes rate |
|---|---|---|
| nr.employed ≤ 5087.6, contacted before, poutcome ≠ failure | 215 | 71% |
| nr.employed ≤ 5087.6, contacted before, poutcome = failure | 27 | 56% |
| nr.employed ≤ 5087.6, never contacted, mobile phone | 606 | 41% |
| nr.employed ≤ 5087.6, never contacted, landline | 127 | 24% |
| nr.employed > 5087.6, 1.35 < euribor3m ≤ 3.19 | 605 | 21% |
| nr.employed > 5087.6, euribor3m ≤ 1.35 | 1,090 | 9% |
| nr.employed > 5193.4, euribor3m > 3.19 | 3,978 | 5% |
| 5087.6 < nr.employed ≤ 5193.4, euribor3m > 3.19 | 1,588 | 3% |

## Limitations

- One bank, one product, 2008–2010, during the financial crisis.
- `campaign` includes the last contact; a strict pre-call version would subtract it.
- Economic indicators mostly encode *when* a call was made.
- Scores order clients; they are not calibrated probabilities.
