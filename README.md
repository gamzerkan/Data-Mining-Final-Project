# Who says "yes" before the call?

Bank Marketing: classification and data-leakage analysis. Data Mining group project, 2026–2027.

A Portuguese bank phones clients to sell a term deposit; about 11% say yes. We rank clients
before anyone dials, and measure how much the leaky `duration` column (call length, known only
after the call) inflates model performance.

## Report and presentation

- **[Read the report](report/README.md#report)** (12 pages, opens on GitHub) · [Download the PDF](https://github.com/gamzerkan/Data-Mining-Final-Project/raw/main/report/Bank_Marketing_Report.pdf)
- **[View the presentation](report/README.md#presentation)** (18 slides, opens on GitHub) · [Download the PDF](https://github.com/gamzerkan/Data-Mining-Final-Project/raw/main/report/Bank_Marketing_Presentation.pdf)

## Layout

| Path | What |
|---|---|
| `data/raw/bank-additional-full.csv` | UCI Bank Marketing data (41,188 calls) |
| `src/bankmarketing.py` | loading, cleaning, preprocessing, models, evaluation helpers |
| `scripts/build_notebook.py` | source of the notebook cells |
| `notebooks/bank_marketing.ipynb` | the full analysis, executed |
| `results/` | result tables as CSV (and `deck_data.json` for the slides) |
| `figures/` | figures as PNG |
| `report/Bank_Marketing_Report.docx` / `.pdf` | written report (12 pages) |
| `report/Bank_Marketing_Presentation.pptx` / `.pdf` | final presentation (18 slides) |
| [`report/README.md`](report/README.md) | the report and the slides, readable on GitHub |
| `report/results_summary.md` | all key numbers on one page |
| `scripts/build_report.js`, `scripts/build_deck.js` | generate the report and the slides |

## Run

```bash
pip install -r requirements.txt
python scripts/build_notebook.py
jupyter nbconvert --to notebook --execute --inplace notebooks/bank_marketing.ipynb

# report and slides (Node.js)
npm install
node scripts/build_report.js
python scripts/export_deck_data.py
node scripts/build_deck.js
```

## Key results (test set, 8,236 calls)

| PR-AUC | Logistic Regression | Decision Tree | Random Forest |
|---|---|---|---|
| With duration (leaky) | 0.59 | 0.63 | 0.67 |
| Without duration (pre-call) | 0.45 | 0.47 | 0.48 |
| Inflation | +33% | +35% | +37% |

Before the call, the top 10% of the ranked list says yes 4.7 times as often as average, and the
top 20% contains 66% of all buyers. Seven of 19 features keep most of the performance. On the
newest 20% of calls the forest's ROC-AUC falls from 0.81 to 0.73.

The data comes from the UCI Machine Learning Repository:
https://archive.ics.uci.edu/static/public/222/bank+marketing.zip (use `bank-additional/bank-additional-full.csv`).

## Reference

Moro, S., Cortez, P. & Rita, P. (2014). A data-driven approach to predict the success of bank
telemarketing. *Decision Support Systems*, 62, 22–31.
