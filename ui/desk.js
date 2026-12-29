const $ = (id) => document.getElementById(id),
  esc = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  pct = (x) => (100 * x).toFixed(1) + "%",
  num = (x) => Number(x.toFixed(3));
let current = null,
  records = [],
  pending = false,
  version = 0;
function notice(s = "") {
  $("notice").hidden = !s;
  $("notice").textContent = s;
}
async function api(path, d) {
  const res = await fetch(
    "/" + path,
    d === undefined
      ? {}
      : {
          method: "POST",
          headers: {
            "X-Desk": "1",
            ...(d instanceof FormData
              ? {}
              : { "Content-Type": "application/json" }),
          },
          body: d instanceof FormData ? d : JSON.stringify(d),
        },
  );
  const data = await res.json();
  if (!res.ok)
    throw Error(
      Array.isArray(data.detail)
        ? data.detail.map((x) => x.loc.join(" ") + " — " + x.msg).join(", ")
        : data.detail || "Request failed",
    );
  return data;
}
async function task(s, fn) {
  if (pending) return;
  pending = true;
  notice(s);
  document
    .querySelectorAll(
      "main button, main select, main input, main textarea,nav button",
    )
    .forEach((x) => (x.disabled = true));
  try {
    await fn();
    notice();
  } catch (e) {
    notice(e.message);
  } finally {
    pending = false;
    document
      .querySelectorAll("button,select,input,textarea")
      .forEach((x) => (x.disabled = false));
  }
}
const demo = {
  name: "Sample 01",
  q: "Explain two causes of the French Revolution.",
  criteria: [
    {
      text: "The tax burden fell disproportionately on the Third Estate.\nOrdinary people were taxed heavily while others were exempt.",
      weight: 2,
    },
    {
      text: "The French state faced a financial crisis due to debt and war spending.\nThe government owed large debts because of wars.",
      weight: 2,
    },
  ],
  answer:
    "Common people paid heavy taxes while privileged groups enjoyed exemptions. Wars left the government deep in debt.",
  docs: "Many commoners in the Third Estate paid taxes from which privileged groups were largely exempt.\nWar expenditure and debt service put severe pressure on the French treasury.\nThe National Assembly adopted the Declaration of the Rights of Man and of the Citizen in August 1789.",
};
const science = {
  name: "Sample 02",
  q: "You used several methods to separate and identify the substances in mock rocks. How did you separate the salt from the water?",
  criteria: [
    { text: "The water was evaporated, leaving the salt.", weight: 2 },
  ],
  answer: "I let the water evaporate. The salt stayed behind in the dish.",
  docs: "Dissolved salt remains as a solid when the water evaporates.\nFiltration separates an insoluble solid from a liquid.",
};
function criterion(c = { text: "", weight: 1 }) {
  if ($("criteria").children.length >= 12)
    return notice("Maximum of 12 criteria.");
  $("criteria").insertAdjacentHTML(
    "beforeend",
    '<div class="criterion"><textarea rows="2" aria-label="Criterion" maxlength="500" placeholder="One independently scorable idea">' +
      esc(c.text) +
      '</textarea><input aria-label="Points" type="number" min=".01" max="100" step="any" value="' +
      Number(c.weight) +
      '"><button aria-label="Remove criterion">×</button></div>',
  );
  total();
}
function rubric() {
  return [...document.querySelectorAll(".criterion")].map((e) => ({
    text: e.querySelector("textarea").value.trim(),
    weight: Number(e.querySelector("input").value),
  }));
}
function total() {
  $("total").textContent =
    num(rubric().reduce((s, c) => s + c.weight, 0)) + " points";
  $("count").textContent = $("docs").value.trim() ? "Attached" : "Optional";
}
function input() {
  return { q: $("q").value, criteria: rubric(), docs: $("docs").value };
}
function reset() {
  version++;
  current = null;
  total();
  $("report").innerHTML =
    '<div class="line"><h2>Grading report</h2><span class="pill">Draft</span></div><div class="empty"><div class="logo">✓</div><h2>Ready for a review</h2><p>Grade the response to inspect each proposed mark, the student’s evidence and passages from your notes.</p><button class="primary" id="start">Grade answer</button></div><details><summary>How scoring works</summary><p>Each criterion receives zero, half or full credit. A trained model compares language, meaning and related graded answers. A separate model checks for contradictions. Always review unfamiliar topics.</p></details>';
  $("start").onclick = grade;
}
function load(o) {
  for (const id of ["name", "q", "answer", "docs"]) $(id).value = o[id] || "";
  $("criteria").replaceChildren();
  (o.criteria || [{}]).forEach((c) =>
    criterion(c.text === undefined ? undefined : c),
  );
  $("ocr").hidden = true;
  reset();
  if (o.result) report(o);
}
$("new").onclick = () => load({});
$("example").onchange = (e) => {
  if (e.target.value)
    load(
      e.target.value === "history"
        ? demo
        : e.target.value === "science"
          ? science
          : {
              ...science,
              name: "Sample 03",
              answer: "The salt evaporated and the water stayed in the dish.",
            },
    );
  e.target.value = "";
};
$("add").onclick = () => {
  criterion();
  reset();
};
$("criteria").onclick = (e) => {
  if (e.target.matches("button") && $("criteria").children.length > 1) {
    e.target.parentNode.remove();
    reset();
  }
};
document.querySelector(".layout>div").oninput = (e) => {
  if (e.target.type !== "file" && e.target.tagName !== "BUTTON") reset();
};
function grade() {
  task(
    "Scoring the answer locally. The first run also loads the models…",
    async () => {
      const o = await api("grade", {
        ...input(),
        name: $("name").value,
        answer: $("answer").value,
      });
      report(o);
      if (innerWidth < 821) $("report").scrollIntoView();
    },
  );
}
$("grade").onclick = grade;
function report(o) {
  current = o;
  const a = o.result,
    f = o.final;
  $("report").innerHTML =
    '<div class="line"><h2>Grading report</h2><span class="pill ' +
    (!f ? "amber" : "") +
    '">' +
    (f ? "Approved" : "Needs approval") +
    "</span></div>" +
    '<div class="summary"><div class="score">' +
    num(f ? f.marks.reduce((s, x) => s + x, 0) : a.score) +
    "<span> / " +
    num(a.maximum) +
    "</span></div><div><b>" +
    esc(o.name || "Anonymous") +
    "</b><p>" +
    (f
      ? "Teacher total · AI suggested " + num(a.score)
      : "Suggested total · " + a.items.length + " criteria") +
    "</p></div></div>" +
    a.items
      .map(
        (z, i) =>
          '<div class="chunk"><div class="line"><span class="pill ' +
          (z.label === "Partial"
            ? "amber"
            : z.label === "Correct"
              ? ""
              : "red") +
          '">' +
          z.label +
          " · " +
          num(z.points) +
          " / " +
          z.weight +
          '</span><span class="hint">Initial model · ' +
          esc(z.base) +
          " " +
          pct(Math.max(...z.probabilities)) +
          "</span></div>" +
          "<h3>" +
          esc(z.text.split("\n")[0]) +
          '</h3><div class="quote">' +
          esc(z.evidence) +
          "</div><p>" +
          esc(z.feedback) +
          "</p>" +
          (z.reasons.length
            ? '<p class="danger">' + esc(z.reasons.join(" · ")) + "</p>"
            : "") +
          "<details><summary>Evidence and verification</summary><p>Support " +
          pct(z.support) +
          " · Contradiction " +
          pct(z.contradiction) +
          ". These are model estimates, not measured accuracy.</p>" +
          z.sources
            .map(
              (s) => "<p><b>Passage " + s.id + "</b> · " + esc(s.text) + "</p>",
            )
            .join("") +
          z.examples
            .map(
              (s) =>
                "<p><b>Human example · " +
                esc(s.label) +
                "</b> " +
                esc(s.answer) +
                "</p>",
            )
            .join("") +
          "</details>" +
          '<div class="line"><button class="link" data-draft="' +
          i +
          '">Draft practice question</button><label>Teacher mark &nbsp;<input class="mark" type="number" step="any" min="0" max="' +
          z.weight +
          '" value="' +
          (f ? f.marks[i] : num(z.points)) +
          '"></label></div></div>',
      )
      .join("") +
    '<label for="note">Teacher feedback</label><textarea id="note" rows="4" placeholder="Add a note or draft a practice question…">' +
    esc(f?.note || "") +
    '</textarea><button id="save" class="primary full">' +
    (f ? "Update review" : "Approve marks") +
    '</button><div class="line"><button class="link" id="download">Export JSON</button><button class="link" id="print">Print report</button></div>';
  $("save").onclick = () =>
    task("Saving review…", async () => {
      const marks = [...document.querySelectorAll(".mark")].map(
        (e) => e.valueAsNumber,
      );
      if (marks.some((x) => !Number.isFinite(x)))
        throw Error("Enter every mark.");
      report(
        await api("work/" + o.id + "/review", { marks, note: $("note").value }),
      );
    });
  $("download").onclick = () =>
    download("assessment-" + o.id + ".json", JSON.stringify(o, null, 2));
  $("print").onclick = () => window.print();
  $("report")
    .querySelectorAll("[data-draft]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          task("Generating a practice question locally…", async () => {
            const d = await api(
              "work/" + o.id + "/draft/" + b.dataset.draft,
              {},
            );
            $("note").value = [$("note").value, d.draft]
              .filter(Boolean)
              .join("\n");
            $("note").focus();
          })),
    );
}
for (const [id, target] of [
  ["docfile", "docs"],
  ["scan", "answer"],
])
  $(id).onchange = () =>
    task("Reading the document locally…", async () => {
      const form = new FormData();
      form.append("file", $(id).files[0]);
      $(id).value = "";
      const { text } = await api("extract", form);
      if (text.length > $(target).maxLength)
        throw Error("Text too long. Upload fewer pages.");
      $(target).value = text;
      reset();
      $("ocr").hidden = false;
    });
function download(name, s) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([s], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function page(name) {
  document
    .querySelectorAll("section")
    .forEach((s) => (s.hidden = s.id !== name));
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.classList.toggle("active", b.dataset.page === name));
  if (name === "history")
    task("Opening reviews…", async () => {
      records = await api("work");
      list();
    });
  if (name === "lab")
    task("Opening evaluation…", async () => {
      $("using").textContent =
        "Current question · " + $("q").value + " · " + $("total").textContent;
      $("comparison").replaceChildren();
      const m = await api("results"),
        p = m.pooled;
      $("metrics").innerHTML =
        '<h2>GradeGuard 2 · SciEntsBank short answers</h2><div class="summary">' +
        [
          [p.matches + " / " + p.n, "Exact matches"],
          [pct(p.accuracy), "Exact agreement"],
          [p.macro_f1.toFixed(3), "Macro F1"],
          [p.qwk.toFixed(3), "Weighted kappa"],
        ]
          .map(
            ([n, s]) =>
              '<div><div class="score">' + n + "</div>" + s + "</div>",
          )
          .join("") +
        '</div><div class="scroll"><table><tr><th>Test split</th><th>Count</th><th>Agreement</th><th>Previous engine</th><th>Overlap removed</th></tr>' +
        ["test-ua", "test-uq", "test-ud"]
          .map(
            (k, i) =>
              "<tr><td>" +
              ["New answers", "New questions", "New domains"][i] +
              "</td><td>" +
              m[k].n +
              "</td><td>" +
              pct(m[k].accuracy) +
              '<div class="meter"><i style="width:' +
              pct(m[k].accuracy) +
              '"></i></div></td><td>' +
              pct(m[k].previous.accuracy) +
              "</td><td>" +
              pct(m[k].clean.accuracy) +
              " (n=" +
              m[k].clean.n +
              ")</td></tr>",
          )
          .join("") +
        '</table></div><p>All text responses count, including uncertain decisions. OCR, teacher corrections and generated feedback are excluded.</p><a href="/predictions.csv">Download predictions</a><details open><summary>Comparison on identical answers</summary><p>Exact agreement changed from ' +
        pct(p.previous.accuracy) +
        " to " +
        pct(p.accuracy) +
        ". The new model fixed " +
        p.improved +
        " decisions and introduced " +
        p.regressed +
        " errors. After removing training overlap, agreement is " +
        pct(p.clean.accuracy) +
        " across " +
        p.clean.n +
        " responses.</p>" +
        '<div class="scroll"><table><tr><th>Human label</th><th>Predicted incorrect</th><th>Partial</th><th>Correct</th><th>Recall</th></tr>' +
        p.confusion
          .map(
            (row, i) =>
              "<tr><td>" +
              ["Incorrect", "Partial", "Correct"][i] +
              "</td>" +
              row.map((n) => "<td>" + n + "</td>").join("") +
              "<td>" +
              pct(p.recall[i]) +
              "</td></tr>",
          )
          .join("") +
        "</table></div><p>The 99% target requires " +
        p.target_count +
        " matches. The measured total is " +
        p.matches +
        '.</p><a href="/audit.csv">Download errors</a></details>';
    });
}
document
  .querySelectorAll("nav button")
  .forEach((b) => (b.onclick = () => page(b.dataset.page)));
function list() {
  $("records").innerHTML =
    records
      .filter(
        (o) =>
          (o.name + " " + o.q)
            .toLowerCase()
            .includes($("search").value.toLowerCase()) &&
          ["All", o.final ? "Approved" : "Pending"].includes($("filter").value),
      )
      .map(
        (o) =>
          '<div class="record"><div><b>' +
          esc(o.name || "Anonymous") +
          "</b><p>" +
          esc(o.q) +
          '</p></div><span class="pill ' +
          (o.final ? "" : "amber") +
          '">' +
          (o.final ? "Approved" : "Pending") +
          "</span><b>" +
          num(
            o.final ? o.final.marks.reduce((s, x) => s + x, 0) : o.result.score,
          ) +
          " / " +
          o.result.maximum +
          '</b><button data-open="' +
          o.id +
          '">Review</button><button class="danger" data-del="' +
          o.id +
          '">Delete</button></div>',
      )
      .join("") || "<p>No matching assessments.</p>";
}
$("records").onclick = (e) => {
  const { open, del } = e.target.dataset;
  if (open) {
    load(records.find((o) => o.id === Number(open)));
    page("desk");
  }
  if (del && confirm("Permanently delete this local review?"))
    task("Deleting…", async () => {
      await api("work/" + del + "/remove", {});
      records = records.filter((o) => o.id !== Number(del));
      if (current?.id === Number(del)) load({});
      list();
    });
};
$("filter").onchange = $("search").oninput = list;
$("export").onclick = () =>
  download("reviews.json", JSON.stringify(records, null, 2));
$("sample").onclick = () =>
  download("template.csv", "answer,human,competitor\n");
function parseCSV(s) {
  let a = [],
    row = [],
    v = "",
    quoted = false;
  s = s.replace(/^\uFEFF/, "");
  for (let i = 0; i <= s.length; i++) {
    let c = s[i] ?? "\n";
    if (c === '"') {
      if (quoted && s[i + 1] === '"') {
        v += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n")) {
      row.push(v.trim());
      v = "";
      if (c === "\n") {
        if (row.some(Boolean)) a.push(row);
        row = [];
      }
    } else v += c;
  }
  if (quoted || !a.length) throw Error("Invalid CSV.");
  const keys = a.shift().map((k) => k.toLowerCase());
  if (!["answer,human", "answer,human,competitor"].includes(keys.join(",")))
    throw Error("Use the template columns.");
  return a.map((r, i) => {
    if (
      !r[0] ||
      !r[1] ||
      !Number.isFinite(+r[1]) ||
      (r[2] && !Number.isFinite(+r[2])) ||
      r.length > keys.length
    )
      throw Error("Invalid row " + (i + 2));
    return { answer: r[0], human: +r[1], competitor: r[2] ? +r[2] : null };
  });
}
$("csv").onchange = () =>
  task(
    "Evaluating locally. Large batches may take several minutes…",
    async () => {
      const file = $("csv").files[0];
      $("csv").value = "";
      const cases = parseCSV(await file.text());
      const d = await api("evaluate", { ...input(), cases });
      $("comparison").innerHTML =
        "<h3>" +
        d.model.n +
        " answers</h3>" +
        [
          [d.model, "GradeGuard"],
          [d.competitor, "Comparison system"],
        ]
          .filter(([m]) => m)
          .map(
            ([m, k]) =>
              "<p>" +
              k +
              " · Exact " +
              pct(m.exact) +
              " · Mean absolute error " +
              m.mae.toFixed(3) +
              " points</p>",
          )
          .join("") +
        '<button id="saveTest">Export comparison</button><div class="scroll"><table><tr><th>Answer</th><th>Human</th><th>AI</th><th>Other</th></tr>' +
        d.rows
          .map(
            (r) =>
              "<tr><td>" +
              esc(r.answer) +
              "</td><td>" +
              r.human +
              "</td><td>" +
              num(r.grade) +
              "</td><td>" +
              (r.competitor ?? "—") +
              "</td></tr>",
          )
          .join("") +
        "</table></div>";
      $("saveTest").onclick = () =>
        download("evaluation.json", JSON.stringify(d, null, 2));
    },
  );
load(demo);
