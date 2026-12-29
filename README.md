<h1 text-align = "center">Textus Revelio</h1>
Textus Revelio is an interactive NLP web application that allows users to analyze text using different Natural Language Processing techniques like Named Entity Recognition (NER), Part-of-Speech (POS) Tagging, and Sentiment Analysis — all through a clean, visually rich UI.

---

### Project Description
Textus Revelio helps users understand text better by breaking it down linguistically and emotionally.
Users can input any sentence or paragraph, choose an analysis method, and instantly view structured results in a beautiful dark-themed interface.

---

## 📸 Screenshots

### Input Page
![Input Page](screenshots/Input.png)

### Output Page
![Output Page](screenshots/Output.png)

---

### Features
- Named Entity Recognition (NER)
- Part-of-Speech (POS) Tagging
- Sentiment Analysis (Positive / Neutral / Negative)
- Structured result tables
- Export POS results
- Dark, modern UI with smooth UX
- Back & clear navigation between input and output

--- 

### Tech Stack
Frontend:
  - HTML5
  - CSS3
  - JavaScript

Backend / NLP:
  - Python
  - FastAPI
  - spaCy
  - NLTK / VADER

---

###  Folder Structure 
    ```text
    Textus-Revelio/
    │
    ├── ner-ui/
    │   ├── index.html
    │   ├── style.css
    │   ├── script.js
    │   └── assets/
    │
    ├── backend/
    │   ├── main.py
    │   ├── models/
    │   └── requirements.txt
    │
    ├── screenshots/
    │   ├── input-preview.png
    │   ├── output-preview.png 
    │
    └── README.md

---

###  Installation & Run
    1️. Clone the repository
       git clone https://github.com/MuleManogna5/Textus-Revelio.git
       cd Textus-Revelio
    2️. Backend setup
       python -m venv venv
       venv\Scripts\activate   
       pip install -r requirements.txt
       uvicorn main:app --reload
       python app.py
    3️. Frontend
       cd ner-ui
       npm install
       npm run dev


---

###  Use Case / Who Is This For?
- Students learning NLP
- Beginners exploring spaCy & text analysis
- AI/ML project demos
- UI/UX + NLP combined projects
- Resume & portfolio showcase

---

### Learning Outcomes
- Practical NLP workflow understanding
- Using spaCy for POS & NER
- Sentiment analysis using VADER
- Frontend–backend integration
- Designing clean result-driven UI

---

###  Author
Manogna M
B.Tech Student
Email: manognareddymule@gmail.com
GitHub: https://github.com/Manogna-Mule



  





