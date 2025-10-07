// ner-ui/src/Result.jsx
import React from "react";
import "./styles.css";

function EntityTable({ entities }) {
  if (!entities || !entities.length) return <div>No entities found.</div>;
  return (
    <table className="entity-table">
      <thead>
        <tr><th>Label</th><th>Text</th><th>Span</th></tr>
      </thead>
      <tbody>
        {entities.map((e, i) => (
          <tr key={i}><td>{e.label}</td><td>{e.text}</td><td>{e.start}-{e.end}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

/** POS table must be top-level so Result can use it */
function PosTable({ tokens }) {
  if (!tokens || !tokens.length) return <div>No POS tokens found.</div>;
  return (
    <table className="entity-table pos-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Token</th>
          <th>POS</th>
          <th>Tag</th>
          <th>Lemma</th>
          <th>Dep</th>
        </tr>
      </thead>
      <tbody>
        {tokens.map((t, i) => (
          <tr key={i}>
            <td>{i + 1}</td>
            <td>{t.text}</td>
            <td>{t.pos || "-"}</td>
            <td>{t.tag || "-"}</td>
            <td>{t.lemma || "-"}</td>
            <td>{t.dep || "-"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Small helper to render highlighted text with entity chips */
function EntityHighlight({ text, entities }) {
  if (!text) return null;
  if (!entities || !entities.length) return <div style={{ whiteSpace: "pre-wrap" }}>{text}</div>;

  const segments = [];
  let cursor = 0;
  const sorted = [...entities].sort((a, b) => (a.start || 0) - (b.start || 0));
  for (const e of sorted) {
    const s = Math.max(0, e.start || 0);
    const en = Math.min(text.length, e.end || s);
    if (s > cursor) segments.push({ type: "text", text: text.slice(cursor, s) });
    segments.push({ type: "entity", text: text.slice(s, en), label: e.label, start: s, end: en });
    cursor = en;
  }
  if (cursor < text.length) segments.push({ type: "text", text: text.slice(cursor) });

  const LABEL_COLORS = {
    PERSON: { bg: "#9ad0ff", text: "#04263b" },
    ORG:    { bg: "#ffd09a", text: "#402400" },
    GPE:    { bg: "#b2ffb0", text: "#052a10" },
    LOC:    { bg: "#ffd6f0", text: "#3b0032" },
    DATE:   { bg: "#ffd8a8", text: "#3b2700" },
    TIME:   { bg: "#c8f0ff", text: "#042b33" },
    MONEY:  { bg: "#ffe6b8", text: "#3b2b00" },
    DEFAULT:{ bg: "#e0e0e0", text: "#04121a" }
  };
  const getLabelStyle = (label) => LABEL_COLORS[label] || LABEL_COLORS.DEFAULT;

  return (
    <div style={{ lineHeight: 1.6, wordBreak: "break-word" }}>
      {segments.map((s, i) =>
        s.type === "text" ? (
          <span key={i}>{s.text}</span>
        ) : (
          <span
            key={i}
            style={{
              display: "inline-block",
              padding: "2px 8px",
              margin: "0 6px 6px 0",
              borderRadius: 10,
              background: getLabelStyle(s.label).bg,
              color: getLabelStyle(s.label).text,
              boxShadow: `0 6px 18px ${getLabelStyle(s.label).bg}55`,
              fontWeight: 700
            }}
            title={`${s.label} (${s.start}-${s.end})`}
          >
            {s.text}
            <small style={{ marginLeft: 8, fontWeight: 600, opacity: 0.9, fontSize: 12 }}>
              {s.label}
            </small>
          </span>
        )
      )}
    </div>
  );
}

export default function Result() {
  // read saved response
  const raw = sessionStorage.getItem("last_response");
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch (e) { data = null; }

  // ---- Export POS CSV helper (added) ----
  function exportPosCsv() {
    const tokens = (data && data.tokens) ? data.tokens : [];
    if (!tokens.length) {
      alert("No POS tokens to export.");
      return;
    }

    const header = ["index","token","pos","tag","lemma","dep"];
    const rows = [header];

    tokens.forEach((t, i) => {
      const vals = [
        (i + 1).toString(),
        (t.text ?? "").toString(),
        (t.pos ?? "").toString(),
        (t.tag ?? "").toString(),
        (t.lemma ?? "").toString(),
        (t.dep ?? "").toString()
      ].map(v => {
        const s = String(v).replace(/"/g, '""');
        return `"${s}"`;
      });
      rows.push(vals);
    });

    const csvContent = rows.map(r => r.join(",")).join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    a.download = `pos_export_${ts}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  // ---- end export helper ----

  function backToInput() {
    // Do NOT clear input_text; just navigate back
    window.location.hash = "#/";
  }

  function backAndClear() {
    sessionStorage.removeItem("last_response");
    sessionStorage.removeItem("input_text");
    window.location.hash = "#/";
    // optional: reload to force App to read empty input_text
    setTimeout(() => window.location.reload(), 40);
  }

  if (!data) {
    return (
      <div className="app-card result-card">
        <h1 className="main-title">Result</h1>
        <div style={{padding:20}}>No result available. Please run a prediction first.</div>
        <div style={{padding:20}}>
          <button className="btn" onClick={() => { window.location.hash = "#/"; }}>Back to Input</button>
        </div>
      </div>
    );
  }

  const method = (data.method || "").toUpperCase();

  // determine effective NER format:
  // prefer explicit saved nerFormat, then fallback to table_format flag, else Highlight
  const effectiveNerFormat = (() => {
    if (!data) return "HIGHLIGHT";
    const nf = (data.nerFormat || "").toString().trim().toUpperCase();
    if (nf) return nf;
    if (data.table_format) return "TABLE";
    return "HIGHLIGHT";
  })();

  // helper for sentiment emoji
  function sentimentEmoji(label) {
    if (!label) return "😐";
    const l = label.toLowerCase();
    if (l === "positive") return "🙂";
    if (l === "negative") return "😞";
    return "😐";
  }

  return (
    <div className="app-card result-card">
      <h1 className="main-title">Result</h1>

      <div className="result-grid">
        <div><strong>Method:</strong></div>
        <div>{method}</div>

        <div><strong>Input text:</strong></div>
        <div style={{ whiteSpace: "pre-wrap" }}>{data.text}</div>

        {/* hide meta by default (you requested meta hidden). If you want to show, remove/comment this) */}
        {/* <div><strong>Meta:</strong></div><div>{JSON.stringify(data.meta || {})}</div> */}
      </div>

      {/* Show method-specific output */}
      <div style={{ marginTop: 20 }}>
        {method === "NER" && (
          <>
            {effectiveNerFormat === "JSON" && (
              <>
                <h3>Entities (JSON)</h3>
                <pre style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(data, null, 2)}</pre>
              </>
            )}

            {effectiveNerFormat === "TABLE" && (
              <>
                <h3>Entities</h3>
                <EntityTable entities={data.entities} />
                <div style={{ marginTop: 10 }}>
                  <strong>Counts:</strong> {JSON.stringify(data.counts || {})}
                </div>
              </>
            )}

            {effectiveNerFormat === "HIGHLIGHT" && (
              <>
                <h3>Highlighted text</h3>
                <EntityHighlight text={data.text} entities={data.entities} />
                <div style={{ marginTop: 10 }}>
                  <strong>Counts:</strong> {JSON.stringify(data.counts || {})}
                </div>
              </>
            )}
          </>
        )}

        {method === "POS" && (
          <>
            <h3 style={{ display: "flex", alignItems: "center", gap: 12 }}>
              POS
              {/* Export button shown only when tokens exist */}
              {data.tokens && data.tokens.length > 0 && (
                <button className="btn btn-sm" onClick={exportPosCsv} style={{ marginLeft: 12 }}>
                  Export POS table
                </button>
              )}
            </h3>
            {/* Render as a table for better readability (default table view) */}
            <PosTable tokens={data.tokens || []} />
          </>
        )}

        {method === "SENTIMENT" && (
          <>
            <h3>Sentiment Analysis</h3>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ fontSize: 28 }}>{sentimentEmoji(data.sentiment?.label)}</div>
              <div>
                <div><strong>Label:</strong> {data.sentiment?.label || "Unknown"}</div>
                <div><strong>Score:</strong> {typeof data.sentiment?.score === "number" ? data.sentiment.score.toFixed(3) : "N/A"}</div>
                {data.sentiment?.raw && (
                  <div style={{ marginTop: 6, color: "#999", fontSize: 13 }}>
                    Raw: {JSON.stringify(data.sentiment.raw)}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <div style={{ marginTop: 22, display: "flex", gap: 14 }}>
        <button className="btn" onClick={backToInput}>Back to Input</button>
        <button className="btn btn-outline" onClick={backAndClear}>Back & Clear</button>
      </div>
    </div>
  );
}
