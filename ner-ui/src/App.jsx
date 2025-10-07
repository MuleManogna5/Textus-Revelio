// ner-ui/src/App.jsx
import React, { useState } from "react";
import './styles.css';

/* simple label colors (used only for highlighted display) */
const LABEL_COLORS = {
  PERSON: { bg: "#9ad0ff", text: "#04263b" },
  ORG:    { bg: "#ffd09a", text: "#402400" },
  GPE:    { bg: "#b2ffb0", text: "#052a10" },
  DEFAULT:{ bg: "#e0e0e0", text: "#04121a" }
};
function getLabelStyle(label) {
  return LABEL_COLORS[label] || LABEL_COLORS.DEFAULT;
}

function EntityHighlight({ text, entities }) {
  if (!entities || entities.length === 0) {
    return <div style={{ whiteSpace: "pre-wrap" }}>{text}</div>;
  }
  const segments = [];
  let cursor = 0;
  const sorted = [...entities].sort((a, b) => a.start - b.start);
  for (const e of sorted) {
    const s = Math.max(0, e.start || 0);
    const en = Math.min(text.length, e.end || s);
    if (s > cursor) segments.push({ type: "text", text: text.slice(cursor, s) });
    segments.push({ type: "entity", text: text.slice(s, en), label: e.label, start: s, end: en });
    cursor = en;
  }
  if (cursor < text.length) segments.push({ type: "text", text: text.slice(cursor) });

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

export default function App() {
  const [text, setText] = useState(sessionStorage.getItem("input_text") || "");
  const [selectedMethod, setSelectedMethod] = useState("ner");
  const [nerEntities, setNerEntities] = useState([]);
  const [nerFormat, setNerFormat] = useState("");
  const [posDetail, setPosDetail] = useState("simplified");
  const [exportPos, setExportPos] = useState(true);
  // TRANSLATE state removed (targetLang, preserveEntities)
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  function toggleEntityType(t) {
    setNerEntities(prev => {
      if (prev.includes(t)) return prev.filter(x => x !== t);
      return [...prev, t];
    });
  }

  async function callPredict() {
    if (!text.trim()) {
      alert("Please enter text");
      return;
    }
    setLoading(true);
    setResult(null);

    const options = {};
    if (selectedMethod === "ner") {
      options.entity_types = nerEntities;
      options.table_format = (nerFormat === "TABLE");
      options.unique_only = false;
    } else if (selectedMethod === "pos") {
      options.pos_detail = posDetail;
      options.export_pos = exportPos;
    } else if (selectedMethod === "sentiment") {
      // no special options by default for sentiment
    }

    try {
      // If you use Vite proxy, "/predict" will forward to backend. Otherwise use full URL.
      const res = await fetch("/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, method: selectedMethod, options })
      });
      const data = await res.json();

            if (!res.ok) {
        setResult({ error: data.detail || "Server error" });
      } else {
        // Normalize response
        const normalized = {
          ...data,
          tokens: Array.isArray(data.tokens) ? data.tokens : [],
          text: data.text || text
        };

        // DEBUG: log what backend returned (helps trace missing sentiment)
        console.log("predict response normalized:", normalized);

        // Quick sanity check for sentiment route: ensure backend returned sentiment object
        if (selectedMethod === "sentiment") {
          const s = normalized.sentiment;
          if (!s || (typeof s.label === "undefined" && typeof s.score === "undefined")) {
            // backend likely didn't return sentiment — show helpful error instead of blank result
            console.error("Backend did not return sentiment field as expected:", normalized);
            setResult({ error: "Sentiment not returned by backend. Check server logs or network response (open DevTools -> Network)." });
            setLoading(false);
            return;
          }
        }

        // Save input and response in sessionStorage BEFORE navigation
        sessionStorage.setItem("input_text", text);
        sessionStorage.setItem("last_response", JSON.stringify({
          ...normalized,
          nerFormat
        }));

        // optional: keep result locally
        setResult(normalized);

        // DEBUG: confirm sessionStorage saved (reads back)
        try {
          const saved = JSON.parse(sessionStorage.getItem("last_response") || "null");
          console.log("saved last_response:", saved);
        } catch (err) {
          console.warn("Could not read saved last_response", err);
        }

        // navigate AFTER saving so result page can read it
        window.location.hash = "#/result";
      }
    } catch (err) {
      setResult({ error: String(err) });
    } finally {
      setLoading(false);
    }
  }

  function renderMethodOptions() {
    if (selectedMethod === "ner") {
      return (
        <>
          <div className="subheading">Entity types</div>
          <div className="entity-checkboxes">
            {["PERSON","ORG","GPE","LOC","DATE","TIME","MONEY"].map(t => (
              <label key={t} className={`check-label ${nerEntities.includes(t) ? "selected" : ""}`}>
                <input
                  type="checkbox"
                  checked={nerEntities.includes(t)}
                  onChange={() => toggleEntityType(t)}
                />
                {t}
              </label>
            ))}
          </div>

          <div className="subheading" style={{marginTop:12}}>Output format</div>
          <div className="format-row">
            <label className={`format-option ${nerFormat === "HIGHLIGHT" ? "selected" : ""}`} onClick={()=>setNerFormat("HIGHLIGHT")}>
              <input type="radio" name="nerfmt" checked={nerFormat==="HIGHLIGHT"} readOnly /> Highlighted
            </label>
            <label className={`format-option ${nerFormat === "JSON" ? "selected" : ""}`} onClick={()=>setNerFormat("JSON")}>
              <input type="radio" name="nerfmt" checked={nerFormat==="JSON"} readOnly /> JSON
            </label>
            <label className={`format-option ${nerFormat === "TABLE" ? "selected" : ""}`} onClick={()=>setNerFormat("TABLE")}>
              <input type="radio" name="nerfmt" checked={nerFormat==="TABLE"} readOnly /> Table
            </label>
          </div>
        </>
      );
    }

    if (selectedMethod === "pos") {
  return (
    <>
      <div className="pos-subheading">POS Methods</div>

      <div className="pos-methods">
        {[
          { key: "simplified", label: "Simplified" },
          { key: "detailed", label: "Detailed" },
        ].map((opt) => (
          <label
            key={opt.key}
            className={`pos-label ${posDetail === opt.key ? "selected" : ""}`}
            onClick={() => setPosDetail(opt.key)}
          >
            <input
              type="radio"
              name="posdet"
              value={opt.key}
              checked={posDetail === opt.key}
              onChange={() => setPosDetail(opt.key)}
            />
            {opt.label}
          </label>
        ))}
      </div>

      <div className="pos-subheading" style={{ marginTop: 18 }}>Export POS Table</div>

      <div style={{ marginTop: 12 }}>
        <label
          className={`checkbox-inline pos-export ${exportPos ? "checked" : ""}`}
          onClick={() => setExportPos(v => !v)}
        >
          <input
            type="checkbox"
            checked={exportPos}
            onChange={() => setExportPos(v => !v)}
            style={{ display: "none" }}
          />
          <span className="pos-export-inner">
            {exportPos ? "Export ✓" : "Export"}
          </span>
        </label>
      </div>
    </>
  );
}


    if (selectedMethod === "sentiment") {
      return (
        <>
          <div className="subheading">Sentiment Analysis</div>
          <div style={{ color: "#bbb", fontSize: 13, marginTop: 8 }}>
            The model will return sentiment classification (Positive / Neutral / Negative) and a confidence score.
          </div>
        </>
      );
    }

    return null;
  }

  // -----------------------------
  // NEW: determine whether Run button should be enabled
  // -----------------------------
  const textNotEmpty = Boolean((text || "").trim());
  let canRun = textNotEmpty && !loading;

  if (selectedMethod === "ner") {
    // require at least one entity type AND an output format
    canRun = canRun && nerEntities.length > 0 && Boolean(nerFormat);
  } else if (selectedMethod === "pos") {
    // for POS: require text (already checked) - no extra required options
    canRun = canRun;
  } else if (selectedMethod === "sentiment") {
    // for sentiment: just text is enough
    canRun = canRun;
  }
  return (
    <div className="app-card">
      <h1 className="main-title">Textus Revelio 🪄</h1>
      <label className="text-heading">Text</label>
      <textarea
        rows={5}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type your text here..."
      />

      {/* Methods */}
      <h3 className="methods-heading">Methods to choose</h3>
      <div className="methods-row">
        <button className={`method-btn ${selectedMethod==="ner"? "active":""}`} onClick={()=>setSelectedMethod("ner")}>NER</button>
        <button className={`method-btn ${selectedMethod==="pos"? "active":""}`} onClick={()=>setSelectedMethod("pos")}>POS</button>
        <button className={`method-btn ${selectedMethod==="sentiment"? "active":""}`} onClick={()=>setSelectedMethod("sentiment")}>Sentiment</button>
      </div>

      {/* Options container - shows sub-options for chosen method */}
      <div className="options-container">
        {renderMethodOptions()}
      </div>

      {/* Run centered */}
      <div className="run-container">
        <button className="run-btn" onClick={callPredict} disabled={!canRun}>
          {loading ? "Running..." : "Run"}
        </button>
      </div>
    </div>
  );
}
