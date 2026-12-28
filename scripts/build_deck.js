// Builds report/Bank_Marketing_Presentation.pptx from results/deck_data.json.
// Run from the project root:
//   python scripts/export_deck_data.py && NODE_PATH=node_modules node scripts/build_deck.js
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const ROOT = path.resolve(__dirname, "..");
const D = JSON.parse(fs.readFileSync(path.join(ROOT, "results", "deck_data.json"), "utf8"));
const OUT = path.join(ROOT, "report", "Bank_Marketing_Presentation.pptx");
const SKILL_THEME = process.env.APPLY_THEME;   // path to the pptx skill's apply_theme.js

// ------------------------------------------------------------------ theme
const HEX = {
  navy: "14213D", cream: "F5F3EE", orange: "E8833A", teal: "1F7A7A", white: "FFFFFF",
  sand: "ECE7DF", ink: "1B2433", muted: "5B6573", grey: "B8C4CE", peach: "F6DCC8", mint: "D4E7E5",
};
const THEME = {
  name: "Who says yes", headFontFace: "Arial", bodyFontFace: "Arial",
  colors: {
    dk1: HEX.ink, lt1: HEX.white, dk2: HEX.navy, lt2: HEX.cream,
    accent1: HEX.orange, accent2: HEX.teal, accent3: HEX.grey, accent4: HEX.sand,
    accent5: HEX.peach, accent6: HEX.mint, hlink: HEX.teal, folHlink: HEX.muted,
  },
};

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9"; // 10 x 5.625 in
pres.title = "Who says yes before the call?";
pres.author = "Data Mining group project 2026–2027";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const ORANGE = C.accent1, TEAL = C.accent2, GREY = C.accent3, SAND = C.accent4, PEACH = C.accent5, MINT = C.accent6;
const NAVY = C.text2, INK = C.text1, CREAM = C.background2, WHITE = C.background1;

const pct = (v, d = 0) => `${(v * 100).toFixed(d)}%`;
const f2 = (v) => v.toFixed(2);
const R = (scen, model) => D.results.find((r) => r.Scenario === scen && r.Model === model);
const MODELS = ["Logistic Regression", "Decision Tree", "Random Forest"];

// ------------------------------------------------------------------ layouts
const kicker = { x: 0.6, y: 0.42, w: 8.8, h: 0.3, fontSize: 11, bold: true, charSpacing: 3, margin: 0, valign: "top" };
const titleBox = { x: 0.6, y: 0.72, w: 8.8, h: 0.7, fontSize: 28, bold: true, margin: 0, valign: "top", align: "left", fontFace: "Arial" };
const pageNo = { x: 9.0, y: 5.2, w: 0.6, h: 0.25, fontSize: 9, align: "right" };

pres.defineSlideMaster({
  title: "LIGHT", background: { color: CREAM },
  slideNumber: { ...pageNo, color: C.accent3 },
  objects: [
    { placeholder: { options: { name: "kicker", type: "body", ...kicker, color: ORANGE }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", ...titleBox, color: NAVY }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "DARK", background: { color: NAVY },
  slideNumber: { ...pageNo, color: C.accent3 },
  objects: [
    { placeholder: { options: { name: "kicker", type: "body", ...kicker, color: ORANGE }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", ...titleBox, color: WHITE }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "ACCENT", background: { color: ORANGE },
  slideNumber: { ...pageNo, color: NAVY },
  objects: [
    { placeholder: { options: { name: "kicker", type: "body", ...kicker, color: NAVY }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", ...titleBox, y: 0.8, h: 2.2, fontSize: 36, color: NAVY }, text: "" } },
  ],
});
pres.defineSlideMaster({ title: "COVER", background: { color: NAVY } });

function slide(master, section, kick, title, notes) {
  const s = pres.addSlide({ masterName: master, sectionTitle: section });
  if (kick) s.addText(kick, { placeholder: "kicker" });
  if (title) s.addText(title, { placeholder: "title" });
  if (notes) s.addNotes(notes);
  return s;
}
const txt = (s, text, o) => s.addText(text, { isTextBox: true, margin: 0, color: INK, fontSize: 14, valign: "top", ...o });
const card = (s, o) => s.addShape(pres.shapes.ROUNDED_RECTANGLE, { rectRadius: 0.12, line: { type: "none" }, fill: { color: SAND }, ...o });

// chart styling shared by every chart, so labels look the same throughout
const chartBase = () => ({
  catAxisLabelColor: "5B6573", valAxisLabelColor: "5B6573", catAxisLabelFontSize: 11, valAxisLabelFontSize: 10,
  catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", dataLabelFontFace: "+mn-lt",
  dataLabelFontSize: 10, dataLabelColor: "1B2433", valGridLine: { color: "E2DDD5", size: 0.75 },
  catGridLine: { style: "none" }, catAxisLineShow: false, valAxisLineShow: false, legendFontFace: "+mn-lt",
  legendFontSize: 11, legendColor: "1B2433",
});

// ================================================================== 1 cover
pres.addSection({ title: "Introduction" });
{
  const s = pres.addSlide({ masterName: "COVER", sectionTitle: "Introduction" });
  txt(s, "DATA MINING · GROUP PROJECT · 2026–2027", { x: 0.6, y: 0.7, w: 6, h: 0.3, fontSize: 11, bold: true, charSpacing: 3, color: ORANGE });
  s.addText("Who says “yes” before the call?", { isTextBox: true, margin: 0, x: 0.6, y: 1.1, w: 5.8, h: 1.7, fontSize: 40, bold: true, color: WHITE, valign: "top", fontFace: "Arial" });
  txt(s, "Bank Marketing: classification and data-leakage analysis", { x: 0.6, y: 2.85, w: 5.6, h: 0.4, fontSize: 15, color: "C9D3E0" });
  txt(s, "TEAM", { x: 0.6, y: 3.95, w: 2, h: 0.25, fontSize: 11, bold: true, charSpacing: 3, color: ORANGE });
  const team = ["Gamze Erkan", "Efe Taycı", "Efe Lazut", "Alim Aldemir", "Doğukan Toprak"];
  let x = 0.6;
  team.forEach((n) => {
    const w = 0.22 + n.length * 0.088;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 4.3, w, h: 0.36, rectRadius: 0.18, fill: { color: "25335A" }, line: { type: "none" } });
    txt(s, n, { x, y: 4.3, w, h: 0.36, fontSize: 11, color: WHITE, align: "center", valign: "middle" });
    x += w + 0.12;
  });
  // 10 x 10 dot grid: 11 orange dots = 11 in 100 said yes
  const yesDots = Math.round(D.yes_rate * 100);
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10), c = i % 10;
    s.addShape(pres.shapes.OVAL, { x: 6.75 + c * 0.27, y: 0.9 + r * 0.27, w: 0.19, h: 0.19, line: { type: "none" },
      fill: { color: i >= 100 - yesDots ? ORANGE : "2E3B5E" } });
  }
  txt(s, `Out of every 100 clients called, about ${yesDots} said “yes”.`, { x: 6.75, y: 3.65, w: 2.7, h: 0.5, fontSize: 11, color: "C9D3E0" });
  s.addNotes("Introduce the team and the question: can a bank tell, before dialing, which clients will say yes to a term deposit?");
}

// ================================================================== 2 problem
{
  const s = slide("LIGHT", "Introduction", "THE PROBLEM", "Banks call thousands. Most say no",
    "Every call costs agent time, and about 89 of 100 calls end in no. If we can order the list, the bank reaches the buyers with far fewer calls.");
  const steps = [["1", "Pick a client", "From a list of thousands"], ["2", "Call and pitch", "Offer a term deposit"], ["3", "Yes or no?", "Usually no: time wasted"]];
  steps.forEach(([n, h, b], i) => {
    const x = 0.6 + i * 3.0;
    card(s, { x, y: 1.95, w: 2.6, h: 1.45 });
    s.addShape(pres.shapes.OVAL, { x: x + 0.25, y: 2.15, w: 0.42, h: 0.42, fill: { color: TEAL }, line: { type: "none" } });
    txt(s, n, { x: x + 0.25, y: 2.15, w: 0.42, h: 0.42, fontSize: 14, bold: true, color: WHITE, align: "center", valign: "middle" });
    txt(s, h, { x: x + 0.25, y: 2.7, w: 2.2, h: 0.3, fontSize: 15, bold: true, color: NAVY });
    txt(s, b, { x: x + 0.25, y: 3.02, w: 2.2, h: 0.3, fontSize: 13, color: C.text1 });
    if (i < 2) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.65, y: 2.55, w: 0.3, h: 0.25, fill: { color: ORANGE }, line: { type: "none" } });
  });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 3.8, w: 8.6, h: 0.75, rectRadius: 0.12, fill: { color: TEAL }, line: { type: "none" } });
  txt(s, "Our goal: spot likely subscribers before dialing", { x: 0.9, y: 3.8, w: 8.0, h: 0.75, fontSize: 18, bold: true, color: WHITE, valign: "middle" });
}

// ================================================================== 3 data
pres.addSection({ title: "Data and method" });
{
  const s = slide("LIGHT", "Data and method", "THE DATA · UCI BANK MARKETING", "One table, ready to mine",
    `41,188 calls from one Portuguese bank, May 2008 to November 2010. We removed 12 duplicates and kept "unknown" as its own group. Only 11.3% said yes, so accuracy is misleading.`);
  const stats = [[D.n_calls.toLocaleString("en-US"), "client calls (after removing 12 duplicates)", NAVY],
                 ["20", "input features", NAVY], [pct(D.yes_rate, 1), "said “yes”", ORANGE]];
  stats.forEach(([v, l, col], i) => {
    const x = 0.6 + i * 2.95;
    card(s, { x, y: 1.85, w: 2.7, h: 1.35 });
    txt(s, v, { x: x + 0.25, y: 1.98, w: 2.3, h: 0.7, fontSize: 40, bold: true, color: col });
    txt(s, l, { x: x + 0.25, y: 2.7, w: 2.3, h: 0.45, fontSize: 12, color: C.text1 });
  });
  const noW = 8.55 * (1 - D.yes_rate);
  s.addShape(pres.shapes.RECTANGLE, { x: 0.6, y: 3.45, w: noW, h: 0.45, fill: { color: GREY }, line: { type: "none" } });
  s.addShape(pres.shapes.RECTANGLE, { x: 0.6 + noW, y: 3.45, w: 8.55 - noW, h: 0.45, fill: { color: ORANGE }, line: { type: "none" } });
  txt(s, `No · ${pct(1 - D.yes_rate, 1)}`, { x: 0.8, y: 3.45, w: 3, h: 0.45, fontSize: 13, bold: true, color: NAVY, valign: "middle" });
  txt(s, "Yes", { x: 0.6 + noW, y: 3.45, w: 8.55 - noW, h: 0.45, fontSize: 13, bold: true, color: NAVY, align: "center", valign: "middle" });
  txt(s, "Heavily imbalanced target: this shapes how we measure success.", { x: 0.6, y: 3.97, w: 8, h: 0.3, fontSize: 12, color: C.text1 });
  ["Client profile", "Last contact", "Campaign history", "Economy context"].forEach((g, i) => {
    const x = 0.6 + i * 2.17;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 4.45, w: 2.0, h: 0.42, rectRadius: 0.21, fill: { color: SAND }, line: { type: "none" } });
    txt(s, g, { x, y: 4.45, w: 2.0, h: 0.42, fontSize: 12, color: NAVY, align: "center", valign: "middle" });
  });
}

// ================================================================== 4 trap
{
  const s = slide("DARK", "Data and method", "THE TWIST", "The duration trap",
    "Call length is recorded when the call ends. It predicts the answer very well, because interested people stay on the line, but the bank never has it when deciding whom to call. That is data leakage.");
  const boxes = [["BEFORE THE CALL", "Client data", "Age, job, loans, past campaigns, economy", "Known: we predict here", MINT, "4FB3B3"],
                 ["DURING THE CALL", "Conversation", "The pitch happens", "Outcome still open", "C9D3E0", null],
                 ["AFTER THE CALL", "Duration", "Call length is recorded and strongly predicts the answer", "Data leakage", PEACH, "E8833A"]];
  boxes.forEach(([k, h, b, foot, kc, border], i) => {
    const x = 0.6 + i * 3.0;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.85, w: 2.65, h: 2.1, rectRadius: 0.12, fill: { color: "25335A" },
      line: border ? { color: border, width: 1.5 } : { type: "none" } });
    txt(s, k, { x: x + 0.25, y: 2.05, w: 2.2, h: 0.25, fontSize: 10, bold: true, charSpacing: 2, color: kc });
    txt(s, h, { x: x + 0.25, y: 2.35, w: 2.2, h: 0.4, fontSize: 18, bold: true, color: WHITE });
    txt(s, b, { x: x + 0.25, y: 2.8, w: 2.2, h: 0.65, fontSize: 12, color: "C9D3E0" });
    txt(s, foot, { x: x + 0.25, y: 3.5, w: 2.2, h: 0.3, fontSize: 12, bold: true, color: WHITE });
    if (i < 2) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.7, y: 2.78, w: 0.25, h: 0.22, fill: { color: GREY }, line: { type: "none" } });
  });
  s.addText([
    { text: "With duration, models look great on paper — ", options: { color: WHITE } },
    { text: "but nobody knows the call length before dialing.", options: { color: ORANGE } },
  ], { isTextBox: true, margin: 0, x: 0.6, y: 4.25, w: 8.6, h: 0.7, fontSize: 18, bold: true, valign: "top" });
}

// ================================================================== 5 evidence
{
  const s = slide("LIGHT", "Data and method", "WHY IT LEAKS", "Long calls end in yes",
    "Almost nobody says yes on a call under a minute; above about 8 minutes, most calls end in yes. The call is long because the client is interested, not the other way round.");
  s.addChart(pres.charts.BAR, [{ name: "Share who said yes", labels: D.duration_bins.labels, values: D.duration_bins.yes_rate }], {
    ...chartBase(), x: 0.5, y: 1.7, w: 6.3, h: 3.55, barDir: "col", chartColors: ["E8833A"], barGapWidthPct: 40,
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0%", valAxisLabelFormatCode: "0%",
    valAxisMaxVal: 0.7, valAxisMinVal: 0, showLegend: false, catAxisLabelFontSize: 9,
    showCatAxisTitle: true, catAxisTitle: "Call length (seconds)", catAxisTitleFontSize: 10, catAxisTitleColor: "5B6573", catAxisTitleFontFace: "+mn-lt",
  });
  card(s, { x: 7.1, y: 1.85, w: 2.3, h: 3.2, fill: { color: WHITE } });
  txt(s, "0%", { x: 7.35, y: 2.05, w: 1.9, h: 0.55, fontSize: 30, bold: true, color: NAVY });
  txt(s, "said yes on calls under one minute", { x: 7.35, y: 2.6, w: 1.9, h: 0.5, fontSize: 12 });
  txt(s, pct(D.duration_bins.yes_rate.at(-1)), { x: 7.35, y: 3.3, w: 1.9, h: 0.55, fontSize: 30, bold: true, color: ORANGE });
  txt(s, "said yes on calls over 1,000 seconds", { x: 7.35, y: 3.85, w: 1.9, h: 0.5, fontSize: 12 });
  txt(s, "All 41,176 calls", { x: 7.35, y: 4.6, w: 1.9, h: 0.3, fontSize: 10, color: C.text1, italic: true });
}

// ================================================================== 6 questions
{
  const s = slide("LIGHT", "Data and method", "RESEARCH QUESTIONS", "Three questions we answer",
    "These three questions structure the results section.");
  const qs = [["01", "How much does ", "duration", " inflate model performance?"],
              ["02", "How well can we predict using ", "only pre-call", " information?"],
              ["03", "Does ", "feature selection", " make models easier to interpret?"]];
  qs.forEach(([n, a, b, c], i) => {
    const x = 0.6 + i * 2.95;
    card(s, { x, y: 1.85, w: 2.7, h: 2.9 });
    txt(s, n, { x: x + 0.3, y: 2.1, w: 2, h: 0.7, fontSize: 36, bold: true, color: ORANGE });
    s.addText([{ text: a }, { text: b, options: { bold: true, color: NAVY } }, { text: c }],
      { isTextBox: true, margin: 0, x: x + 0.3, y: 3.0, w: 2.15, h: 1.5, fontSize: 16, color: INK, valign: "top" });
  });
}

// ================================================================== 7 method
{
  const s = slide("LIGHT", "Data and method", "METHOD", "From raw table to insight",
    "Stratified 80/20 split. All tuning is 5-fold cross-validation on the training part; the test set is used once. All models use balanced class weights. Two scenarios: 20 inputs with duration, 19 without.");
  const steps = [["Load", "UCI data, 41k rows"], ["Clean", "Drop duplicates, keep “unknown”"], ["Split", "Stratified 80 / 20"],
                 ["Train", "3 models × 2 scenarios"], ["Evaluate", "PR-AUC, recall, F1"], ["Explain", "Importance, small tree"]];
  steps.forEach(([h, b], i) => {
    const x = 0.6 + i * 1.47;
    card(s, { x, y: 1.85, w: 1.3, h: 1.45 });
    s.addShape(pres.shapes.OVAL, { x: x + 0.15, y: 2.0, w: 0.34, h: 0.34, fill: { color: TEAL }, line: { type: "none" } });
    txt(s, String(i + 1), { x: x + 0.15, y: 2.0, w: 0.34, h: 0.34, fontSize: 12, bold: true, color: WHITE, align: "center", valign: "middle" });
    txt(s, h, { x: x + 0.15, y: 2.45, w: 1.05, h: 0.3, fontSize: 14, bold: true, color: NAVY });
    txt(s, b, { x: x + 0.15, y: 2.75, w: 1.08, h: 0.5, fontSize: 10.5, color: C.text1 });
  });
  const models = [["Logistic Regression", "Simple, interpretable baseline"], ["Decision Tree", "Readable if-then rules"], ["Random Forest", "300 trees, non-linear patterns"]];
  models.forEach(([h, b], i) => {
    const x = 0.6 + i * 2.95;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 3.6, w: 2.7, h: 0.95, rectRadius: 0.12, fill: { color: NAVY }, line: { type: "none" } });
    txt(s, h, { x: x + 0.25, y: 3.72, w: 2.3, h: 0.35, fontSize: 15, bold: true, color: WHITE });
    txt(s, b, { x: x + 0.25, y: 4.08, w: 2.3, h: 0.35, fontSize: 12, color: "C9D3E0" });
  });
  txt(s, "Tuned by grid search on cross-validated PR-AUC · balanced class weights · seed 42", { x: 0.6, y: 4.75, w: 8.6, h: 0.3, fontSize: 11, color: C.text1, italic: true });
}

// ================================================================== 8 accuracy
{
  const s = slide("ACCENT", "Data and method", "WHY NOT ACCURACY?", "A model that always says “no” is 88.7% accurate — and finds zero customers",
    "That is why PR-AUC is our main measure. Random guessing scores the share of yes, 0.11, so every PR-AUC should be read against 0.11, not 0.5.");
  const m = [["PR-AUC", "Quality of the ranking across all thresholds. Random guessing scores 0.11"], ["Recall", "How many real subscribers we catch"], ["F1", "Balance of precision and recall"]];
  m.forEach(([h, b], i) => {
    const x = 0.6 + i * 2.95;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 3.55, w: 2.7, h: 1.35, rectRadius: 0.12, fill: { color: NAVY }, line: { type: "none" } });
    txt(s, h, { x: x + 0.25, y: 3.72, w: 2.3, h: 0.4, fontSize: 18, bold: true, color: ORANGE });
    txt(s, b, { x: x + 0.25, y: 4.15, w: 2.3, h: 0.7, fontSize: 12, color: WHITE });
  });
}

// ================================================================== 9 grid
pres.addSection({ title: "Results" });
{
  const s = slide("LIGHT", "Results", "EXPERIMENT · 2 SCENARIOS × 3 MODELS", "Six results on 8,236 test calls",
    "Test PR-AUC with 95% bootstrap intervals. The gap between the two rows is the cost of being realistic: about a third for every model.");
  const colX = [3.05, 5.15, 7.25], colW = 1.95;
  MODELS.forEach((m, i) => txt(s, m, { x: colX[i], y: 1.8, w: colW, h: 0.3, fontSize: 13, bold: true, color: NAVY, align: "center" }));
  const rows = [["With duration", "Benchmark · leaky", "With duration", PEACH, ORANGE], ["Without duration", "Realistic · pre-call", "Without duration", MINT, TEAL]];
  rows.forEach(([h, sub, scen, fill, edge], r) => {
    const y = 2.2 + r * 1.15;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y, w: 2.3, h: 1.0, rectRadius: 0.1, fill: { color: NAVY }, line: { type: "none" } });
    s.addShape(pres.shapes.OVAL, { x: 0.78, y: y + 0.2, w: 0.16, h: 0.16, fill: { color: edge }, line: { type: "none" } });
    txt(s, h, { x: 1.02, y: y + 0.14, w: 1.8, h: 0.3, fontSize: 14, bold: true, color: WHITE });
    txt(s, sub, { x: 1.02, y: y + 0.5, w: 1.8, h: 0.3, fontSize: 11, color: "C9D3E0" });
    MODELS.forEach((m, i) => {
      const res = R(scen, m);
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: colX[i], y, w: colW, h: 1.0, rectRadius: 0.1, fill: { color: fill }, line: { type: "none" } });
      txt(s, f2(res["PR-AUC"]), { x: colX[i] + 0.2, y: y + 0.1, w: colW - 0.4, h: 0.5, fontSize: 28, bold: true, color: NAVY });
      txt(s, `PR-AUC · ${res["PR-AUC 95% CI"].replace("–", " – ")}`, { x: colX[i] + 0.2, y: y + 0.62, w: colW - 0.3, h: 0.3, fontSize: 10, color: C.text1 });
    });
  });
  txt(s, "Inflation", { x: 0.6, y: 4.6, w: 2.3, h: 0.35, fontSize: 14, bold: true, color: ORANGE });
  MODELS.forEach((m, i) => {
    const inf = R("With duration", m)["PR-AUC"] / R("Without duration", m)["PR-AUC"] - 1;
    txt(s, `+${pct(inf)}`, { x: colX[i], y: 4.55, w: colW, h: 0.45, fontSize: 22, bold: true, color: ORANGE, align: "center" });
  });
}

// ================================================================== 10 Q1
{
  const s = slide("LIGHT", "Results", "QUESTION 1 · THE COST OF LEAKAGE", "Duration flatters every model",
    "PR-AUC rises 33 to 37 percent and ROC-AUC jumps from about 0.80 to 0.94. Shuffling duration costs the leaky forest more than all other features together. The gain cannot be used, because the length exists only after the call.");
  s.addChart(pres.charts.BAR, [
    { name: "With duration", labels: MODELS, values: MODELS.map((m) => R("With duration", m)["PR-AUC"]) },
    { name: "Without duration", labels: MODELS, values: MODELS.map((m) => R("Without duration", m)["PR-AUC"]) },
  ], { ...chartBase(), x: 0.5, y: 1.7, w: 5.9, h: 3.55, barDir: "col", chartColors: ["E8833A", "1F7A7A"], barGapWidthPct: 60,
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", valAxisMaxVal: 0.8, valAxisMinVal: 0, valAxisLabelFormatCode: "0.0",
    showLegend: true, legendPos: "t" });
  card(s, { x: 6.75, y: 1.85, w: 2.65, h: 1.5, fill: { color: WHITE } });
  txt(s, "+33–37%", { x: 7.0, y: 1.98, w: 2.3, h: 0.55, fontSize: 28, bold: true, color: ORANGE });
  txt(s, "higher PR-AUC with duration, for every model", { x: 7.0, y: 2.55, w: 2.2, h: 0.7, fontSize: 12 });
  card(s, { x: 6.75, y: 3.55, w: 2.65, h: 1.5, fill: { color: WHITE } });
  txt(s, f2(D.duration_importance), { x: 7.0, y: 3.68, w: 2.3, h: 0.55, fontSize: 28, bold: true, color: NAVY });
  txt(s, `PR-AUC lost when duration is shuffled; all 19 others together: ${f2(D.others_importance_sum_leaky)}`, { x: 7.0, y: 4.25, w: 2.25, h: 0.75, fontSize: 12 });
}

// ================================================================== 11 Q2
{
  const g = D.gains;
  const top10 = g[0], top20 = g[1];
  const s = slide("LIGHT", "Results", "QUESTION 2 · BEFORE THE CALL", "Top 20% of the list: 66% of buyers",
    `Pre-call Random Forest: PR-AUC ${f2(R("Without duration", "Random Forest")["PR-AUC"])}, ROC-AUC ${f2(R("Without duration", "Random Forest")["ROC-AUC"])}. It does not say who will certainly buy; it orders the list. With example costs of 5 euro per call and 40 euro per yes, profit peaks at about the top 16 percent.`);
  s.addChart(pres.charts.BAR, [{ name: "Share who said yes", labels: g.map((r) => `${(r.part - 1) * 10}–${r.part * 10}%`), values: g.map((r) => r.yes_rate) }], {
    ...chartBase(), x: 0.5, y: 1.7, w: 6.0, h: 3.55, barDir: "col", barGapWidthPct: 35, showLegend: false,
    chartColors: g.map((r) => (r.part <= 2 ? "E8833A" : "B8C4CE")), invertedColors: g.map((r) => (r.part <= 2 ? "E8833A" : "B8C4CE")),
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0%", valAxisLabelFormatCode: "0%", valAxisMaxVal: 0.6, valAxisMinVal: 0,
    catAxisLabelFontSize: 9, showCatAxisTitle: true, catAxisTitle: "Clients sorted by model score, best first (each bar = 10%)",
    catAxisTitleFontSize: 10, catAxisTitleColor: "5B6573", catAxisTitleFontFace: "+mn-lt",
  });
  card(s, { x: 6.85, y: 1.85, w: 2.55, h: 1.5, fill: { color: WHITE } });
  txt(s, `${top10.lift.toFixed(1)}×`, { x: 7.1, y: 1.98, w: 2.2, h: 0.55, fontSize: 30, bold: true, color: ORANGE });
  txt(s, `yes rate in the top 10% (${pct(top10.yes_rate)} vs ${pct(D.test_yes_rate)} average)`, { x: 7.1, y: 2.55, w: 2.15, h: 0.7, fontSize: 12 });
  card(s, { x: 6.85, y: 3.55, w: 2.55, h: 1.5, fill: { color: WHITE } });
  txt(s, pct(top20.cum_share_of_buyers), { x: 7.1, y: 3.68, w: 2.2, h: 0.55, fontSize: 30, bold: true, color: TEAL });
  txt(s, "of all buyers are in the top 20% of the list", { x: 7.1, y: 4.25, w: 2.15, h: 0.7, fontSize: 12 });
}

// ================================================================== 12 Q3 curve
{
  const s = slide("LIGHT", "Results", "QUESTION 3 · FEATURE SELECTION", `${D.k_selected} of 19 features are enough`,
    "Features ranked by permutation importance on a validation part of the training set, then added one at a time. The smallest set within 0.01 of the best cross-validated score has seven features. Three of them are overlapping economic indicators.");
  const cv = D.curve;
  s.addChart(pres.charts.LINE, [{ name: "CV PR-AUC", labels: cv.map((r) => String(r.k)), values: cv.map((r) => r.pr_auc) }], {
    ...chartBase(), x: 0.5, y: 1.7, w: 5.6, h: 3.55, chartColors: ["1F7A7A"], lineSize: 2.5, lineDataSymbol: "circle", lineDataSymbolSize: 7,
    showLegend: false, valAxisMinVal: 0.2, valAxisMaxVal: 0.5, valAxisLabelFormatCode: "0.00",
    showCatAxisTitle: true, catAxisTitle: "Number of features (most important first)", catAxisTitleFontSize: 10, catAxisTitleColor: "5B6573", catAxisTitleFontFace: "+mn-lt",
    showValAxisTitle: true, valAxisTitle: "CV PR-AUC", valAxisTitleFontSize: 10, valAxisTitleColor: "5B6573", valAxisTitleFontFace: "+mn-lt",
  });
  txt(s, "The selected features", { x: 6.45, y: 1.85, w: 3, h: 0.3, fontSize: 14, bold: true, color: NAVY });
  const econ = ["emp.var.rate", "cons.price.idx", "cons.conf.idx", "euribor3m", "nr.employed"];
  D.selected.forEach((f, i) => {
    const y = 2.25 + i * 0.37;
    const e = econ.includes(f);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.45, y, w: 2.95, h: 0.3, rectRadius: 0.15, fill: { color: e ? NAVY : SAND }, line: { type: "none" } });
    txt(s, `${i + 1}. ${f}`, { x: 6.6, y, w: 2.7, h: 0.3, fontSize: 12, color: e ? WHITE : NAVY, valign: "middle" });
  });
  txt(s, "Dark: economic indicators that move together, so they cannot be read one by one", { x: 6.45, y: 4.88, w: 2.95, h: 0.4, fontSize: 10, color: C.text1, italic: true });
}

// ================================================================== 13 rules
{
  const s = slide("LIGHT", "Results", "QUESTION 3 · A READABLE MODEL", "Eight rules do most of the sorting",
    `A depth-3 decision tree on the seven features. PR-AUC 0.39 against 0.48 for the full forest. The first split on employment separates the crowded 2008 period from the later, more successful one.`);
  const head = ["Rule (test set)", "Clients", "Yes rate"].map((t, i) => ({ text: t, options: { bold: true, color: "FFFFFF", fill: { color: HEX.navy }, align: i ? "center" : "left" } }));
  const nice = (r) => r.replace(/ AND /g, " · ").replace("poutcome != failure", "last campaign not failure").replace("poutcome == failure", "last campaign failure")
    .replace("contact != telephone", "mobile phone").replace("contact == telephone", "landline");
  const body = D.rules.map((r) => {
    const hi = r.yes_rate >= 0.2;
    const fill = { color: hi ? HEX.peach : HEX.white };
    return [{ text: nice(r.rule), options: { fill } }, { text: r.clients.toLocaleString("en-US"), options: { fill, align: "center" } },
            { text: pct(r.yes_rate), options: { fill, align: "center", bold: true, color: hi ? HEX.navy : HEX.ink } }];
  });
  s.addTable([head, ...body], { x: 0.6, y: 1.75, w: 8.8, colW: [6.4, 1.2, 1.2], fontSize: 12, fontFace: "Arial", color: HEX.ink,
    border: { type: "solid", color: "DDD6CC", pt: 0.75 }, rowH: 0.37, margin: [0.03, 0.1, 0.03, 0.1], valign: "middle" });
  txt(s, "Orange rows: yes rate at least twice the 11% average", { x: 0.6, y: 5.12, w: 6, h: 0.25, fontSize: 10, color: C.text1, italic: true });
}

// ================================================================== 14 temporal
{
  const s = slide("LIGHT", "Results", "CHALLENGE · NEWER CALLS", "Newer calls are harder to rank",
    "Train on the oldest 80 percent of calls, test on the newest 20 percent. The share of yes jumps from 6 to 31 percent, so we compare ROC-AUC, which does not depend on that share. Random-split results are optimistic for future campaigns.");
  const t = D.temporal;
  s.addChart(pres.charts.BAR, [
    { name: "Random split", labels: t.map((r) => r.Model), values: t.map((r) => r["ROC-AUC random split"]) },
    { name: "Newest 20% of calls", labels: t.map((r) => r.Model), values: t.map((r) => r["ROC-AUC newest 20%"]) },
  ], { ...chartBase(), x: 0.5, y: 1.7, w: 5.9, h: 3.55, barDir: "col", chartColors: ["1F7A7A", "E8833A"], barGapWidthPct: 60,
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", valAxisMinVal: 0.5, valAxisMaxVal: 0.9, valAxisLabelFormatCode: "0.00",
    showLegend: true, legendPos: "t", showValAxisTitle: true, valAxisTitle: "ROC-AUC (0.50 = guessing)", valAxisTitleFontSize: 10, valAxisTitleColor: "5B6573", valAxisTitleFontFace: "+mn-lt" });
  const rf = t.find((r) => r.Model === "Random Forest");
  card(s, { x: 6.75, y: 1.85, w: 2.65, h: 1.5, fill: { color: WHITE } });
  txt(s, `${f2(rf["ROC-AUC random split"])} → ${f2(rf["ROC-AUC newest 20%"])}`, { x: 7.0, y: 1.98, w: 2.3, h: 0.55, fontSize: 26, bold: true, color: ORANGE });
  txt(s, "Random Forest ROC-AUC on calls it never saw", { x: 7.0, y: 2.55, w: 2.2, h: 0.7, fontSize: 12 });
  card(s, { x: 6.75, y: 3.55, w: 2.65, h: 1.5, fill: { color: WHITE } });
  txt(s, "6% → 31%", { x: 7.0, y: 3.68, w: 2.3, h: 0.55, fontSize: 26, bold: true, color: NAVY });
  txt(s, "share of yes, oldest vs newest calls", { x: 7.0, y: 4.25, w: 2.2, h: 0.7, fontSize: 12 });
}

// ================================================================== 15 importance + weights
{
  const s = slide("LIGHT", "Results", "WHAT THE FOREST RELIES ON", "Timing and history matter most",
    "Drop in test PR-AUC when one input is shuffled. Overlapping economic indicators share credit, so together they matter more than each bar shows. Class weights do not change the ranking: PR-AUC is the same with or without them; only recall at 0.5 changes.");
  const imp = Object.entries(D.importance_precall).slice(0, 10).reverse();
  s.addChart(pres.charts.BAR, [{ name: "Drop in PR-AUC", labels: imp.map((e) => e[0]), values: imp.map((e) => e[1]) }], {
    ...chartBase(), x: 0.5, y: 1.65, w: 5.6, h: 3.65, barDir: "bar", chartColors: ["1F7A7A"], barGapWidthPct: 35, showLegend: false,
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.000", valAxisLabelFormatCode: "0.00", catAxisLabelFontSize: 10,
    valAxisMaxVal: 0.05, valAxisMinVal: 0,
  });
  card(s, { x: 6.45, y: 1.85, w: 2.95, h: 3.2, fill: { color: WHITE } });
  txt(s, "Class weights", { x: 6.7, y: 2.0, w: 2.5, h: 0.3, fontSize: 14, bold: true, color: NAVY });
  const rfw = D.class_weights.filter((r) => r.Model === "Random Forest");
  const bal = rfw.find((r) => r["Class weights"] === "balanced"), none = rfw.find((r) => r["Class weights"] === "none");
  const rowsCW = [["", "balanced", "none"], ["PR-AUC", f2(bal["PR-AUC"]), f2(none["PR-AUC"])], ["Recall at 0.5", f2(bal.Recall), f2(none.Recall)], ["Accuracy", f2(bal.Accuracy), f2(none.Accuracy)]];
  rowsCW.forEach((r, i) => r.forEach((c, j) => txt(s, c, { x: j === 0 ? 6.7 : j === 1 ? 7.7 : 8.6, y: 2.45 + i * 0.4, w: j === 0 ? 1.0 : j === 1 ? 0.9 : 0.7, h: 0.3, fontSize: 12,
    bold: i === 0 || j === 0, color: i === 0 ? C.text1 : NAVY, align: j ? "center" : "left" })));
  txt(s, "Random Forest, pre-call. The ranking is the same; the threshold is a business choice.", { x: 6.7, y: 4.15, w: 2.5, h: 0.8, fontSize: 11, color: C.text1 });
}

// ================================================================== 16 answers
pres.addSection({ title: "Wrap-up" });
{
  const s = slide("LIGHT", "Wrap-up", "ANSWERS", "Three questions, three answers",
    "Summary of the findings for the three research questions.");
  const rf = R("Without duration", "Random Forest");
  const ans = [["+33–37%", "How much does duration inflate results?", "Every model looks about a third better with call length. That number exists only after the call, so the gain is not real.", ORANGE],
               [`${D.gains[0].lift.toFixed(1)}×`, "What can we predict before the call?", `PR-AUC ${f2(rf["PR-AUC"])} vs 0.11 random. The top 10% of the list says yes ${D.gains[0].lift.toFixed(1)} times as often; the top 20% holds ${pct(D.gains[1].cum_share_of_buyers)} of buyers.`, TEAL],
               [`${D.k_selected} of 19`, "Do fewer features help interpretation?", "Seven features keep most of the performance and fit in eight rules, but three are overlapping economic indicators.", NAVY]];
  ans.forEach(([big, q, a, col], i) => {
    const x = 0.6 + i * 2.95;
    card(s, { x, y: 1.85, w: 2.7, h: 3.2, fill: { color: WHITE } });
    txt(s, big, { x: x + 0.25, y: 2.0, w: 2.3, h: 0.6, fontSize: 30, bold: true, color: col });
    txt(s, q, { x: x + 0.25, y: 2.7, w: 2.25, h: 0.6, fontSize: 13, bold: true, color: NAVY });
    txt(s, a, { x: x + 0.25, y: 3.35, w: 2.25, h: 1.6, fontSize: 12 });
  });
}

// ================================================================== 17 team + limits
{
  const s = slide("LIGHT", "Wrap-up", "TEAM AND LIMITS", "Five people, one honest model",
    "Who did what, and the limits a listener should keep in mind.");
  const team = [["GE", "Gamze Erkan", "Project lead · report"], ["ET", "Efe Taycı", "Data cleaning · EDA"], ["EL", "Efe Lazut", "Logistic Regression · Decision Tree"],
                ["AA", "Alim Aldemir", "Random Forest · tuning"], ["DT", "Doğukan Toprak", "Evaluation · visuals"]];
  team.forEach(([ini, n, r], i) => {
    const y = 1.85 + i * 0.62;
    s.addShape(pres.shapes.OVAL, { x: 0.6, y, w: 0.48, h: 0.48, fill: { color: NAVY }, line: { type: "none" } });
    txt(s, ini, { x: 0.6, y, w: 0.48, h: 0.48, fontSize: 11, bold: true, color: WHITE, align: "center", valign: "middle" });
    txt(s, n, { x: 1.25, y: y + 0.01, w: 3.2, h: 0.25, fontSize: 14, bold: true, color: NAVY });
    txt(s, r, { x: 1.25, y: y + 0.26, w: 3.4, h: 0.22, fontSize: 11, color: C.text1 });
  });
  card(s, { x: 5.0, y: 1.85, w: 4.4, h: 3.2, fill: { color: WHITE } });
  txt(s, "Limits", { x: 5.25, y: 2.0, w: 3.9, h: 0.3, fontSize: 14, bold: true, color: ORANGE });
  s.addText([
    { text: "One bank, one product, 2008–2010, during the financial crisis", options: { bullet: true, breakLine: true } },
    { text: "Economic indicators mostly encode when a call was made", options: { bullet: true, breakLine: true } },
    { text: "campaign includes the last contact", options: { bullet: true, breakLine: true } },
    { text: "Scores order clients; they are not probabilities", options: { bullet: true } },
  ], { isTextBox: true, x: 5.25, y: 2.4, w: 3.95, h: 2.5, fontSize: 13, color: INK, paraSpaceAfter: 8, valign: "top", margin: 0 });
}

// ================================================================== 18 takeaway
{
  const s = pres.addSlide({ masterName: "COVER", sectionTitle: "Wrap-up" });
  txt(s, "TAKEAWAY", { x: 0.6, y: 0.7, w: 4, h: 0.3, fontSize: 11, bold: true, charSpacing: 3, color: ORANGE });
  s.addText([{ text: "An honest model predicts ", options: { color: WHITE } }, { text: "before", options: { color: ORANGE } }, { text: " the call.", options: { color: WHITE } }],
    { isTextBox: true, margin: 0, x: 0.6, y: 1.1, w: 8.5, h: 1.5, fontSize: 40, bold: true, valign: "top", fontFace: "Arial" });
  txt(s, "Thank you — questions?", { x: 0.6, y: 2.75, w: 6, h: 0.4, fontSize: 16, color: "C9D3E0" });
  txt(s, "Moro, S., Cortez, P. & Rita, P. (2014). A data-driven approach to predict the success of bank telemarketing. Decision Support Systems, 62, 22–31.", { x: 0.6, y: 4.4, w: 8.6, h: 0.4, fontSize: 10, color: "9AA6B8" });
  txt(s, "UCI Machine Learning Repository — Bank Marketing dataset (bank-additional-full).", { x: 0.6, y: 4.85, w: 8.6, h: 0.3, fontSize: 10, color: "9AA6B8" });
  s.addNotes("Close: duration flatters every model, a pre-call model still orders the list well, and it should be retrained as conditions change.");
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  if (SKILL_THEME) {
    const { applyTheme } = require(SKILL_THEME);
    await applyTheme(OUT, THEME);
  }
  console.log(`wrote ${OUT}`);
})();
