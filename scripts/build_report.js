// Builds report/Bank_Marketing_Report.docx from the results and figures of the notebook.
// Run from the project root:  node scripts/build_report.js
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, AlignmentType,
  HeadingLevel, WidthType, ShadingType, BorderStyle, LevelFormat, Footer, PageNumber, PageBreak,
} = require("docx");

const ROOT = path.resolve(__dirname, "..");
const FIG = (f) => path.join(ROOT, "figures", f);
const NAVY = "14213D", ORANGE = "C8651B", TEAL = "1F7A7A", LIGHT = "EDE8E1";
const CONTENT_W = 9026; // A4 width 11906 minus two 1440 margins (DXA)
let figNo = 0, tabNo = 0;

// ---------------------------------------------------------------- helpers
function runs(text, size) {
  // **bold** and *italic* inline markup
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), size }));
    const t = m[0];
    if (t.startsWith("**")) out.push(new TextRun({ text: t.slice(2, -2), bold: true, size }));
    else if (t.startsWith("`")) out.push(new TextRun({ text: t.slice(1, -1), font: "Courier New", size: size ? size - 2 : 20 }));
    else out.push(new TextRun({ text: t.slice(1, -1), italics: true, size }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), size }));
  return out;
}
const p = (text, opts = {}) => new Paragraph({ children: runs(text), spacing: { after: 120, line: 288 }, ...opts });
const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const bullet = (t) => new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: runs(t), spacing: { after: 60, line: 276 } });
const numbered = (t) => new Paragraph({ numbering: { reference: "numbers", level: 0 }, children: runs(t), spacing: { after: 60, line: 276 } });

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function figure(file, caption, widthPx = 600) {
  figNo += 1;
  const { w, h } = pngSize(FIG(file));
  const width = Math.min(widthPx, 600);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
      children: [new ImageRun({ type: "png", data: fs.readFileSync(FIG(file)),
        transformation: { width, height: Math.round(width * h / w) } })],
    }),
    new Paragraph({ spacing: { after: 200 }, children: [
      new TextRun({ text: `Figure ${figNo}. `, bold: true, size: 18, color: "555555" }),
      new TextRun({ text: caption, size: 18, color: "555555" })] }),
  ];
}

const border = { style: BorderStyle.SINGLE, size: 4, color: "C9C2B8" };
const borders = { top: border, bottom: border, left: border, right: border };
function table(headers, rows, widths, caption, opts = {}) {
  tabNo += 1;
  const total = widths.reduce((a, b) => a + b, 0);
  const cell = (text, i, header, rowOpts = {}) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA }, borders,
    shading: header ? { fill: NAVY, type: ShadingType.CLEAR, color: "auto" }
      : rowOpts.fill ? { fill: rowOpts.fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 70, right: 70 },
    children: [new Paragraph({
      alignment: i === 0 || opts.leftAll ? AlignmentType.LEFT : AlignmentType.CENTER,
      children: header ? [new TextRun({ text, bold: true, color: "FFFFFF", size: 18 })]
        : runs(String(text), 18),
    })],
  });
  const body = rows.map((r) => {
    const rowOpts = Array.isArray(r) ? {} : r;
    const cells = Array.isArray(r) ? r : r.cells;
    return new TableRow({ children: cells.map((c, i) => cell(c, i, false, rowOpts)) });
  });
  return [
    new Paragraph({ keepNext: true, spacing: { before: 160, after: 80 }, children: [
      new TextRun({ text: `Table ${tabNo}. `, bold: true, size: 18, color: "555555" }),
      new TextRun({ text: caption, size: 18, color: "555555" })] }),
    new Table({
      width: { size: total, type: WidthType.DXA }, columnWidths: widths,
      rows: [new TableRow({ tableHeader: true, children: headers.map((t, i) => cell(t, i, true)) }), ...body],
    }),
    new Paragraph({ spacing: { after: 160 }, children: [] }),
  ];
}

// ---------------------------------------------------------------- content
const title = [
  new Paragraph({ spacing: { before: 2400, after: 120 }, children: [
    new TextRun({ text: "DATA MINING · GROUP PROJECT · 2026–2027", bold: true, color: ORANGE, size: 20, characterSpacing: 40 })] }),
  new Paragraph({ spacing: { after: 240 }, children: [
    new TextRun({ text: "Who says “yes” before the call?", bold: true, size: 56, color: NAVY, font: "Arial" })] }),
  new Paragraph({ spacing: { after: 960 }, children: [
    new TextRun({ text: "Bank Marketing: classification and data-leakage analysis", size: 30, color: "444444" })] }),
  new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: ORANGE, space: 4 } }, spacing: { after: 240 }, children: [
    new TextRun({ text: "Team", bold: true, color: ORANGE, size: 22 })] }),
  ...[
    ["Gamze Erkan", "Project lead, report"],
    ["Efe Taycı", "Data cleaning, exploratory analysis"],
    ["Efe Lazut", "Logistic Regression, Decision Tree"],
    ["Alim Aldemir", "Random Forest, tuning"],
    ["Doğukan Toprak", "Evaluation, visuals"],
  ].map(([n, r]) => new Paragraph({ spacing: { after: 80 }, children: [
    new TextRun({ text: n, bold: true, size: 24 }), new TextRun({ text: `   ${r}`, size: 22, color: "555555" })] })),
  new Paragraph({ spacing: { before: 960 }, children: [
    new TextRun({ text: "December 2026", size: 22, color: "555555" })] }),
  new Paragraph({ children: [new PageBreak()] }),
];

const abstract = [
  h1("Abstract"),
  p("A Portuguese bank phones clients to sell a term deposit, and only about one client in nine says yes. We ask whether the bank can rank clients **before** anyone dials, so that the likely buyers are called first. Using the UCI Bank Marketing data (41,176 calls after removing duplicates), we train Logistic Regression, a Decision Tree and a Random Forest in two scenarios: with and without the call duration. Call duration is recorded only after the call ends, so a model that uses it leaks the answer."),
  p("Call duration makes every model look about a third better: test PR-AUC rises by 33% to 37%. Without it, the Random Forest reaches PR-AUC 0.48 (random guessing: 0.11) and ROC-AUC 0.81. That is enough for a useful call list: in the top 10% of clients, 52.8% say yes, 4.7 times the average, and calling the top 20% reaches 66% of all buyers. Seven of the 19 pre-call features keep most of the performance, and a three-level tree on them gives eight readable rules. Two checks qualify these results. Class weights change the threshold behaviour but not the ranking. On the newest calls, which the model never saw, the forest’s ROC-AUC falls from 0.81 to 0.73."),
];

const intro = [
  h1("1. Introduction"),
  p("Telemarketing is expensive: every call takes an agent’s time, and most calls end in no. If a bank could predict who is likely to subscribe, it could call those clients first and spend far fewer calls for the same number of sales. This is a binary classification problem with a rare positive class."),
  p("The public Bank Marketing dataset (Moro, Cortez & Rita, 2014) is a standard benchmark for this task. It contains a trap. One of its columns, `duration`, is the length of the call in seconds. It predicts the outcome very well, because interested clients stay on the phone. But the length of a call is only known once the call is over. A model that uses it performs well on paper and cannot be used to decide whom to call. This is **data leakage**: information from after the prediction moment enters the model. The dataset documentation itself recommends dropping `duration` for a realistic model."),
  p("We make this trap the centre of the project and answer three research questions:"),
  numbered("**How much does call duration inflate model performance?**"),
  numbered("**How well can we predict using only information available before the call?**"),
  numbered("**Does feature selection make the models easier to interpret?**"),
  p("The experiment crosses two scenarios (with and without `duration`) with three classic models, giving six results. We then test the realistic models further: without class weights, with fewer features, and on newer calls than the ones they were trained on."),
];

const data = [
  h1("2. Data"),
  p("We use `bank-additional-full.csv` from the UCI Machine Learning Repository. Each row is one phone call of a direct marketing campaign of a Portuguese bank between May 2008 and November 2010. The target `y` records whether the client subscribed to a term deposit. The 20 inputs fall into four groups (Table 1)."),
  ...table(["Group", "Features", "Known before the call?"], [
    ["Client profile", "age, job, marital, education, default, housing, loan", "Yes"],
    ["Last contact", "contact (cellular / telephone), month, day_of_week, **duration**", "Yes, except duration"],
    ["Campaign history", "campaign, pdays, previous, poutcome", "Yes"],
    ["Economic context", "emp.var.rate, cons.price.idx, cons.conf.idx, euribor3m, nr.employed", "Yes"],
  ], [1900, 5026, 2100], "The 20 input features. Only duration is unknown before dialing."),
  h2("2.1 Cleaning"),
  bullet("**Duplicates:** 12 rows were exact duplicates and were removed, leaving 41,176 calls."),
  bullet("**“unknown” values** were kept as their own category. They are frequent in `default` (21% of rows) and informative: clients with an unknown default status said yes 5.2% of the time, against 12.9% for the others."),
  bullet("**pdays = 999** means the client was never contacted before (96% of rows). We split it into a flag (contacted before or not) and a day count that is 0 for clients never contacted, so a linear model does not read 999 as a very long gap."),
  bullet("**Encoding:** categorical features were one-hot encoded and numeric features standardised, inside a scikit-learn pipeline fitted on training data only."),
  bullet("**Time:** the file is in calendar order but has no year column. We recovered the year from the points where the month number goes backwards. It is used only for the time plot and the temporal check."),
  h2("2.2 An imbalanced target"),
  p("Only 11.3% of calls ended in yes (Figure 1). A model that always answers no is 88.7% accurate and finds no customers. Accuracy is therefore a misleading measure here, which shapes how we evaluate (Section 4.4)."),
  ...figure("01_target_balance.png", "Share of calls that ended in yes. 41,176 calls.", 520),
];

const eda = [
  h1("3. Exploratory analysis"),
  p("Figure 2 shows the share of yes in groups of clients. The strongest single signal is the previous campaign: clients who said yes last time (`poutcome = success`, 1,373 calls) said yes again 65% of the time. Clients reached on a mobile phone, students and retirees, and calls in March, September, October and December also stand out."),
  ...figure("02_yes_rate_by_group.png", "Share who said yes by group. The dashed line is the 11% average; orange bars are above it."),
  p("Figure 3 adds the time dimension. Most calls were made in May–August 2008, when fewer than 6% said yes. Later the bank called far fewer people, a much larger share said yes (often above 40%), and the three-month Euribor rate fell from about 5% to below 1%. The five economic indicators move together (the correlation of euribor3m with emp.var.rate is 0.97 and with nr.employed 0.95). In this dataset they therefore also tell a model **when** a call was made. We return to this in Section 5.5."),
  ...figure("04_monthly_yes_rate.png", "Share who said yes per calendar month (bars) and the three-month Euribor rate (line). Pale bars have fewer than 100 calls."),
  p("Figure 4 shows why `duration` leaks the answer. Almost nobody says yes on a call shorter than a minute, while most calls longer than about eight minutes end in yes. The four calls of 0 seconds all ended in no. The relationship is strong because it runs backwards: the call is long *because* the client is interested."),
  ...figure("05_duration_leak.png", "Share who said yes by call length, all 41,176 calls."),
];

const method = [
  h1("4. Method"),
  h2("4.1 Train and test split"),
  p("We split the data into 80% training (32,940 calls) and 20% test (8,236 calls), **stratified** on the target so both parts keep the 11.3% share of yes. All model choices were made by 5-fold stratified cross-validation inside the training part. The test part was used once, at the end."),
  h2("4.2 Two scenarios"),
  bullet("**With duration** (benchmark, leaky): all 20 inputs."),
  bullet("**Without duration** (realistic, pre-call): the 19 inputs known before dialing."),
  p("The difference between the two scenarios is the cost of being realistic."),
  h2("4.3 Three models"),
  bullet("**Logistic Regression:** a simple, interpretable baseline. Tuned: regularisation strength C ∈ {0.01, 0.1, 1, 10}."),
  bullet("**Decision Tree:** readable if-then rules. Tuned: maximum depth ∈ {4, 6, 8, 10, 12} and minimum leaf size ∈ {20, 50, 100}."),
  bullet("**Random Forest:** an ensemble of trees that captures non-linear patterns and interactions. Tuned: maximum depth ∈ {8, 12, 16, none} and minimum leaf size ∈ {1, 5, 20}; final model with 300 trees."),
  p("All three use **balanced class weights**, so that the rare yes counts as much as the frequent no during training. Hyperparameters were chosen by grid search on cross-validated PR-AUC."),
  h2("4.4 Evaluation"),
  p("Our main measure is **PR-AUC** (area under the precision–recall curve, computed as average precision). It summarises, over all thresholds, how many of the clients we would call are real buyers (precision) and how many of the real buyers we would reach (recall). It focuses on the rare class: random guessing scores the share of yes, 0.113. We also report ROC-AUC, and recall, precision, F1 and accuracy at a threshold of 0.5. For each test PR-AUC we give a 95% bootstrap interval from 1,000 resamples of the test set."),
];

const res = [
  h1("5. Results"),
  h2("5.1 Six models"),
  p("Table 2 is the central result of the project. In each column the model with duration is far ahead of the same model without it. The ranking of models is the same in both scenarios: the Random Forest is best, then the Decision Tree, then Logistic Regression, although the bootstrap intervals of the three pre-call models overlap."),
  ...table(["Scenario", "Logistic Regression", "Decision Tree", "Random Forest"], [
    { cells: ["With duration (leaky)", "0.59  (0.56–0.63)", "0.63  (0.60–0.67)", "0.67  (0.64–0.70)"], fill: "F8E1D0" },
    { cells: ["Without duration (pre-call)", "0.45  (0.41–0.48)", "0.47  (0.44–0.51)", "0.48  (0.45–0.52)"], fill: "D7EAE8" },
    ["**Inflation from duration**", "**+33%**", "**+35%**", "**+37%**"],
  ], [2726, 2100, 2100, 2100], "Test PR-AUC with 95% bootstrap intervals. Random guessing scores 0.11."),
  ...figure("06_pr_auc_grid.png", "Test PR-AUC of the six models. The dashed line is random guessing."),
  ...table(["Scenario", "Model", "PR-AUC", "ROC-AUC", "Recall", "Precision", "F1", "Accuracy"], [
    ["With duration", "Log. Regression", "0.592", "0.940", "0.907", "0.450", "0.602", "0.865"],
    ["With duration", "Decision Tree", "0.634", "0.943", "0.936", "0.420", "0.580", "0.847"],
    ["With duration", "Random Forest", "0.666", "0.949", "0.894", "0.497", "0.639", "0.886"],
    ["Without duration", "Log. Regression", "0.446", "0.800", "0.645", "0.359", "0.462", "0.830"],
    ["Without duration", "Decision Tree", "0.470", "0.801", "0.658", "0.370", "0.474", "0.835"],
    ["Without duration", "Random Forest", "0.485", "0.814", "0.633", "0.427", "0.510", "0.863"],
  ], [1400, 1626, 1000, 1000, 1000, 1000, 1000, 1000], "All test metrics. Recall, precision, F1 and accuracy at threshold 0.5."),
  p("Figure 6 shows the full precision–recall curves. At every level of recall, the models that know the call length keep a much higher precision than the pre-call models."),
  ...figure("07_pr_curves.png", "Precision–recall curves on the test set; PR-AUC in brackets. The dashed line is random guessing."),

  h2("5.2 Research question 1: the cost of leakage"),
  p("Call duration inflates PR-AUC by **33% to 37%** and lifts ROC-AUC from about 0.80 to about 0.94, for all three models. Permutation importance confirms how much the leaky forest depends on it: shuffling `duration` on the test set lowers its PR-AUC by 0.29, more than shuffling all 19 other features one by one combined (Figure 10, left). The gain is not real. A bank that deployed the leaky model would have to call a client to compute the score that tells it whether to call that client."),

  h2("5.3 Research question 2: predicting before the call"),
  p("Without duration the best model, the Random Forest, reaches PR-AUC 0.48, 4.3 times random guessing, and ROC-AUC 0.81. A PR-AUC of 0.48 does not tell the bank who will certainly buy, but it orders the list well. Figure 7 sorts the 8,236 test clients by the forest’s score and cuts the list into 100 parts. The first columns have yes rates between about 50% and 77%; after about the first 20% of the list they fall to or below the average."),
  ...figure("08_call_list_gains.png", "Left: share who said yes in each 1% of the call list, best scores first. Right: cumulative share of all buyers reached, for our model, the leaky model and random order."),
  ...table(["Share of list called", "Calls", "Yes", "Yes rate", "Buyers reached", "Example profit (€)"], [
    ["5%", "412", "266", "64.6%", "28.7%", "8,580"],
    ["10%", "824", "435", "52.8%", "46.9%", "13,280"],
    ["20%", "1,647", "612", "37.2%", "65.9%", "16,245"],
    ["30%", "2,471", "689", "27.9%", "74.2%", "15,205"],
    ["50%", "4,118", "781", "19.0%", "84.2%", "10,650"],
    ["100%", "8,236", "928", "11.3%", "100%", "−4,060"],
  ], [1700, 1200, 1100, 1300, 1700, 2026], "Calling the test clients in the order of the pre-call Random Forest. Profit uses example amounts (€5 per call, €40 per yes), not figures from the data."),
  p("In the top 10% of the list, 52.8% of clients say yes, **4.7 times** the average. Calling the top 20% reaches **66% of all buyers** with a fifth of the calls. With example amounts of €5 per call and €40 per yes, profit peaks when about the top 16% are called (€16,795 on the test set), while calling everyone loses money. The best share depends on the real costs, which the bank would enter itself."),

  h2("5.4 Research question 3: feature selection"),
  p("We ranked the 19 pre-call features by permutation importance, using a forest fitted on 75% of the training set and measured on the remaining 25%, so the test set played no part. We then added the features one at a time in this order and measured the forest’s 5-fold cross-validated PR-AUC (Figure 8)."),
  ...figure("12_feature_selection_curve.png", "Cross-validated PR-AUC of the Random Forest using the top-k features. Error bars: one standard deviation over folds."),
  p("Performance climbs steeply up to five features and is flat after about seven. The smallest set within 0.01 of the best cross-validated score has **seven features**: pdays, contact, poutcome, nr.employed, euribor3m, emp.var.rate and campaign. On the test set the forest with these seven reaches PR-AUC 0.476, against 0.485 with all 19; Logistic Regression and the Decision Tree lose similarly little."),
  p("Does this make the model easier to understand? Partly. Seven inputs are far easier to explain than 19. But three of the seven are economic indicators that are almost perfectly correlated, so their individual effects cannot be separated and should not be read one by one. To make the rules visible we fitted a tree of depth three on the seven features. Its eight leaves are eight rules (Table 5). This small tree reaches PR-AUC 0.39, against 0.48 for the full forest: it keeps most of the sorting in a form a manager can read."),
  ...table(["Rule", "Test clients", "Yes rate"], [
    ["nr.employed ≤ 5087.6, contacted before, previous outcome not failure", "215", "71%"],
    ["nr.employed ≤ 5087.6, contacted before, previous outcome failure", "27", "56%"],
    ["nr.employed ≤ 5087.6, never contacted, mobile phone", "606", "41%"],
    ["nr.employed ≤ 5087.6, never contacted, landline", "127", "24%"],
    ["nr.employed > 5087.6, 1.35 < euribor3m ≤ 3.19", "605", "21%"],
    ["nr.employed > 5087.6, euribor3m ≤ 1.35", "1,090", "9%"],
    ["nr.employed > 5193.4, euribor3m > 3.19", "3,978", "5%"],
    ["5087.6 < nr.employed ≤ 5193.4, euribor3m > 3.19", "1,588", "3%"],
  ], [6026, 1500, 1500], "The eight rules of the depth-3 tree, with the share of test calls in each rule that ended in yes (average 11%)."),
  p("The first split is on the number of people employed, which in this dataset largely separates the crowded, low-success period of 2008 from the later period. Within the later period, clients contacted before and clients on a mobile phone are the best prospects."),

  h2("5.5 Robustness checks"),
  p("**No class weights.** Refitting the pre-call models without class weights leaves PR-AUC and ROC-AUC practically unchanged (Table 6), because these measures depend only on the ordering of clients. What changes is the behaviour at a threshold of 0.5: without weights, few clients reach that score, so recall falls from about 0.64 to about 0.22 while accuracy rises to about 0.90. For a call list the ordering is what matters, and the threshold is a business decision."),
  ...table(["Model", "Class weights", "PR-AUC", "ROC-AUC", "Recall", "Precision", "Accuracy"], [
    ["Logistic Regression", "balanced", "0.446", "0.800", "0.645", "0.359", "0.830"],
    ["Logistic Regression", "none", "0.454", "0.800", "0.211", "0.647", "0.898"],
    ["Decision Tree", "balanced", "0.470", "0.801", "0.658", "0.370", "0.835"],
    ["Decision Tree", "none", "0.470", "0.799", "0.235", "0.669", "0.901"],
    ["Random Forest", "balanced", "0.485", "0.814", "0.633", "0.427", "0.863"],
    ["Random Forest", "none", "0.484", "0.811", "0.225", "0.657", "0.899"],
  ], [2026, 1400, 1120, 1120, 1120, 1120, 1120], "Pre-call models with and without class weights (test set, threshold 0.5)."),
  p("**Newer calls.** A random split mixes old and new calls, so the model always sees calls from the same months as the test calls. To imitate real use, we trained on the oldest 80% of calls (May 2008 to May 2009, 6.4% yes) and tested on the newest 20% (May 2009 to November 2010, 30.8% yes), with the same hyperparameters. We compare ROC-AUC, because PR-AUC depends on the share of yes, which changes fivefold between the two periods."),
  ...figure("09_temporal_check.png", "ROC-AUC on a random split and on the newest 20% of calls. Bars start at 0.50 (guessing)."),
  p("Every model ranks the newest calls less well: ROC-AUC falls from 0.81 to **0.73** for the forest, from 0.80 to 0.70 for Logistic Regression and from 0.80 to 0.58 for the Decision Tree. The new calls come from a period with very different economic conditions, which the models never saw. The random-split results are therefore an optimistic estimate for future campaigns."),

  h2("5.6 What the models rely on"),
  p("Figure 10 shows permutation importance for the two forests: the drop in test PR-AUC when one input is shuffled. Without duration the forest relies mostly on the economic indicators, on whether and how recently the client was contacted before (pdays, poutcome) and on the contact type. Client characteristics such as age, job, education and marital status add little once these are known. Because the economic indicators overlap, each one’s bar understates the importance of the group."),
  ...figure("10_permutation_importance.png", "Permutation importance of the Random Forest with duration (left) and without (right). Navy bars are economic indicators."),
];

const discussion = [
  h1("6. Discussion and limitations"),
  p("The headline numbers of many published analyses of this dataset include call duration. Our results show how much of that performance disappears in a usable model: more than a quarter of the PR-AUC obtained with duration (0.67 → 0.48 for the forest). What remains is still valuable. The bank cannot know who will buy, but it can order its list so that most buyers are reached early."),
  p("The main threat to these results is change over time. The data cover the financial crisis, a period when interest rates fell sharply and the bank’s campaigns changed. The economic indicators are among the most important features, but in this dataset they mostly record when a call was made. A model trained on one period meets very different conditions in the next, as the temporal check shows."),
  bullet("**One bank, one product, 2008–2010.** The results may not transfer to other banks, products or periods."),
  bullet("**campaign** counts contacts in the current campaign *including* the last one. A strictly pre-call version would subtract that call; we kept the original, as most studies do."),
  bullet("**Scores are not probabilities.** Class weights shift the scores, so a score of 0.8 does not mean an 80% chance of yes. The scores order clients."),
  bullet("**Example costs.** The profit figures use example amounts chosen for illustration, not costs from the bank."),
  bullet("**Classic models only.** Gradient boosting might score slightly higher, but would not change the leakage finding."),
];

const conclusion = [
  h1("7. Conclusion"),
  p("An honest model predicts before the call. Call duration makes every model look about a third better, but it is only known after the call, so that gain cannot be used. Using only pre-call information, a Random Forest orders clients well enough that the first 10% of the list says yes 4.7 times as often as average and the first 20% contains two thirds of the buyers. Seven features keep most of this performance, and three tree levels turn them into eight readable rules. The main caution is time: on newer calls the same model ranks clients clearly less well, so it should be retrained and checked regularly."),
];

const appendix = [
  h1("References"),
  p("Moro, S., Cortez, P. & Rita, P. (2014). A data-driven approach to predict the success of bank telemarketing. *Decision Support Systems*, 62, 22–31."),
  p("Moro, S., Rita, P. & Cortez, P. (2012). Bank Marketing [Dataset]. UCI Machine Learning Repository. https://doi.org/10.24432/C5K306"),
  p("Pedregosa, F. et al. (2011). Scikit-learn: Machine learning in Python. *Journal of Machine Learning Research*, 12, 2825–2830."),
  h1("Appendix: reproducibility"),
  p("All results come from the notebook `notebooks/bank_marketing.ipynb`, with helper code in `src/bankmarketing.py`. Result tables are saved in `results/` and figures in `figures/`. The random seed is 42 throughout. The selected hyperparameters were:"),
  ...table(["Model", "With duration", "Without duration"], [
    ["Logistic Regression", "C = 10", "C = 1"],
    ["Decision Tree", "max depth 8, min leaf 50", "max depth 12, min leaf 100"],
    ["Random Forest (300 trees)", "max depth 16, min leaf 5", "max depth 12, min leaf 5"],
  ], [3026, 3000, 3000], "Hyperparameters chosen by 5-fold cross-validated PR-AUC."),
];

// ---------------------------------------------------------------- document
const doc = new Document({
  creator: "Data Mining group project",
  title: "Who says yes before the call? Bank Marketing classification and data-leakage analysis",
  styles: {
    default: { document: { run: { font: "Arial", size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: "Arial", size: 32, bold: true, color: NAVY },
        paragraph: { spacing: { before: 360, after: 160 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: "Arial", size: 25, bold: true, color: TEAL },
        paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [
    { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
    { reference: "numbers", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 540, hanging: 360 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } },
      titlePage: true },
    footers: {
      default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
        new TextRun({ text: "Who says “yes” before the call?   ·   ", size: 16, color: "888888" }),
        new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "888888" })] })] }),
      first: new Footer({ children: [new Paragraph({ children: [] })] }),
    },
    children: [...title, ...abstract, ...intro, ...data, ...eda, ...method, ...res, ...discussion, ...conclusion, ...appendix],
  }],
});

const out = path.join(ROOT, "report", "Bank_Marketing_Report.docx");
Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(out, buf); console.log(`wrote ${out} (${figNo} figures, ${tabNo} tables)`); });
