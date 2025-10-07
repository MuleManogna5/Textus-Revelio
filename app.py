# app.py
import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import spacy
import uvicorn

# ------------------------------
# Sentiment imports
# ------------------------------
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
analyzer = SentimentIntensityAnalyzer()

# ------------------------------
# Load spaCy model robustly
# ------------------------------
# safe model load: try trf -> md -> sm
nlp = None
loaded_model_name = None

for model_name in ("en_core_web_trf", "en_core_web_md", "en_core_web_sm"):
    try:
        nlp = spacy.load(model_name)
        loaded_model_name = model_name
        print(f"Loaded spaCy model: {model_name}")
        break
    except Exception as e:
        print(f"Could not load {model_name}: {e}")
        nlp = None

if not nlp:
    print("WARNING: No spaCy model loaded. Run: python -m spacy download en_core_web_sm")

# Optional: small custom-name fallback via EntityRuler
if nlp is not None:
    try:
        from spacy.pipeline import EntityRuler
        CUSTOM_NAMES = ["Tejaswini", "Manogna", "Harry Potter", "Albus Dumbledore"]  # edit as needed
        if "entity_ruler" not in nlp.pipe_names:
            ruler = nlp.add_pipe("entity_ruler", before="ner")
        else:
            ruler = nlp.get_pipe("entity_ruler")
        patterns = [{"label": "PERSON", "pattern": name} for name in CUSTOM_NAMES]
        ruler.add_patterns(patterns)
        print(f"Added {len(patterns)} custom name patterns to entity_ruler.")
    except Exception as exc:
        print("Warning: could not add EntityRuler fallback:", exc)

# ------------------------------
# FastAPI app + CORS
# ------------------------------
app = FastAPI(title="NER / POS / Sentiment API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # in production restrict this
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ------------------------------
# Request / Response models
# ------------------------------
class PredictIn(BaseModel):
    text: str
    method: Optional[str] = "ner"   # "ner" | "pos" | "sentiment"
    options: Optional[Dict[str, Any]] = None
    tokens: Optional[List[str]] = None
    domain: Optional[str] = None
    multi: Optional[bool] = False

# ------------------------------
# Helpers
# ------------------------------
def entities_to_list(doc):
    return [
        {"start": ent.start_char, "end": ent.end_char, "label": ent.label_, "text": ent.text}
        for ent in doc.ents
    ]

def tokens_to_list(doc):
    return [
        {
            "text": token.text,
            "start": token.idx,
            "end": token.idx + len(token.text),
            "pos": token.pos_,
            "tag": token.tag_,
            "lemma": token.lemma_,
            "dep": token.dep_,
        }
        for token in doc
    ]

def analyze_sentiment(text: str) -> Dict[str, Any]:
    vs = analyzer.polarity_scores(text or "")
    c = vs.get("compound", 0.0)
    if c >= 0.05:
        label = "Positive"
    elif c <= -0.05:
        label = "Negative"
    else:
        label = "Neutral"
    return {"label": label, "score": c, "raw": vs}

# ------------------------------
# Endpoints
# ------------------------------
@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": bool(nlp)}

@app.post("/predict")
async def predict(payload: PredictIn):
    text = (payload.text or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="text is required")
    method = (payload.method or "ner").lower()
    opts = payload.options or {}

    if method in ("ner", "pos") and not nlp:
        raise HTTPException(status_code=500, detail="spaCy model not loaded (run: python -m spacy download en_core_web_trf)")

    try:
        doc = nlp(text) if nlp else None

        if method == "ner":
            if doc is None:
                raise HTTPException(status_code=500, detail="spaCy model not available")
            entities = entities_to_list(doc)

            allowed = opts.get("entity_types")
            if allowed and isinstance(allowed, list):
                allowed_set = set([a.upper() for a in allowed])
                entities = [e for e in entities if e["label"].upper() in allowed_set]

            if opts.get("unique_only"):
                seen = set(); uniq = []
                for e in entities:
                    key = (e["text"].strip().lower(), e["label"])
                    if key not in seen:
                        seen.add(key); uniq.append(e)
                entities = uniq

            counts = {}
            for e in entities:
                counts[e["label"]] = counts.get(e["label"], 0) + 1

            resp = {
                "text": text,
                "method": "ner",
                "entities": entities,
                "counts": counts,
                "meta": {"model": "spaCy en_core_web_trf"},
            }
            resp["table_format"] = bool(opts.get("table_format", False))
            return resp

        elif method == "pos":
            if doc is None:
                raise HTTPException(status_code=500, detail="spaCy model not available")
            tokens = tokens_to_list(doc)

            pos_mode = opts.get("pos_detail", "simplified")
            if pos_mode not in ("simplified", "detailed"):
                pos_mode = "simplified"

            if pos_mode == "simplified":
                for t in tokens:
                    t.pop("tag", None)

            counts = {}
            for t in tokens:
                key = t.get("pos")
                counts[key] = counts.get(key, 0) + 1

            resp = {
                "text": text,
                "method": "pos",
                "tokens": tokens,
                "counts": counts,
                "meta": {"model": "spaCy en_core_web_trf", "pos_mode": pos_mode},
            }
            resp["export_pos"] = bool(opts.get("export_pos", False))
            return resp

        elif method == "sentiment":
            sentiment = analyze_sentiment(text)
            return {
                "text": text,
                "method": "sentiment",
                "sentiment": sentiment,
                "meta": {"analyzer": "VADER SentimentIntensityAnalyzer"}
            }

        else:
            raise HTTPException(status_code=400, detail=f"Unknown method: {method}")

    except HTTPException:
        raise
    except Exception as ex:
        raise HTTPException(status_code=500, detail=f"Model/runtime error: {ex}")

# ------------------------------
# Run via: uvicorn app:app --reload --port 8000
# ------------------------------
if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
