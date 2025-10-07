// static/main.js
document.addEventListener("DOMContentLoaded", () => {
  const optionsArea = document.getElementById("optionsArea");
  const runBtn = document.getElementById("runBtn");
  const status = document.getElementById("status");
  const inputText = document.getElementById("inputText");

  function renderOptions(method) {
    optionsArea.innerHTML = "";
    if (method === "ner") {
      optionsArea.innerHTML = `
        <div style="font-weight:700;margin-bottom:8px">NER options</div>
        <div><label><input type="checkbox" value="PERSON" checked /> PERSON</label>
              <label><input type="checkbox" value="ORG" checked /> ORG</label>
              <label><input type="checkbox" value="GPE" checked /> GPE</label></div>
        <div style="margin-top:8px"><label><input id="uniqueOnly" type="checkbox" /> Unique only</label></div>`;
    } else if (method === "pos") {
      optionsArea.innerHTML = `
        <div style="font-weight:700;margin-bottom:8px">POS options</div>
        <label><input type="radio" name="pos_detail" value="simplified" checked /> Simplified</label>
        <label><input type="radio" name="pos_detail" value="detailed" /> Detailed</label>`;
    } else if (method === "translate") {
      optionsArea.innerHTML = `
        <div style="font-weight:700;margin-bottom:8px">Translate options</div>
        <label>Target:
          <select id="targetLang"><option value="hi">Hindi</option><option value="te">Telugu</option><option value="es">Spanish</option></select>
        </label>
        <div style="margin-top:8px"><label><input id="preserveEnt" type="checkbox" checked /> Preserve entities</label></div>`;
    }
  }

  const methodEls = document.getElementsByName("method");
  let method = Array.from(methodEls).find(e=>e.checked).value;
  renderOptions(method);

  methodEls.forEach(el => el.addEventListener("change", (ev) => {
    method = ev.target.value;
    renderOptions(method);
  }));

  runBtn.addEventListener("click", async () => {
    status.innerText = "";
    const text = inputText.value || "";
    if (!text.trim()) { status.innerText = "Please enter text."; return; }

    const options = {};
    if (method === "ner") {
      const boxes = optionsArea.querySelectorAll('input[type="checkbox"][value]');
      const list = Array.from(boxes).filter(b => b.checked).map(b => b.value);
      options.entity_types = list;
      options.unique_only = !!document.getElementById("uniqueOnly") && document.getElementById("uniqueOnly").checked;
    } else if (method === "pos") {
      options.pos_detail = optionsArea.querySelector('input[name="pos_detail"]:checked').value;
    } else if (method === "translate") {
      options.target_lang = (document.getElementById("targetLang") || {}).value || "hi";
      options.preserve_entities = !!document.getElementById("preserveEnt") && document.getElementById("preserveEnt").checked;
    }

    runBtn.disabled = true; runBtn.innerText = "Running...";
    try {
      const res = await fetch("http://127.0.0.1:8000/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, method, options })
    });

      const data = await res.json();
      if (!res.ok) {
        status.innerText = data.detail || "Server error";
        console.error(data);
      } else {
        sessionStorage.setItem("last_response", JSON.stringify(data));
        window.location.href = "/result";
      }
    } catch (err) {
      status.innerText = String(err);
    } finally {
      runBtn.disabled = false; runBtn.innerText = "Run";
    }
  });
});
