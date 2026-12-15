"""Health risk prediction API."""
from pathlib import Path
from typing import Literal

import joblib
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

BASE = Path(__file__).parent
model = joblib.load(BASE / "trained_model.pkl")          # sklearn Pipeline
FEATURES = list(model.steps[-1][1].feature_names_in_)    # exact training column order

app = FastAPI(title="Health Risk Predictor", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class PatientData(BaseModel):
    Age: float = Field(..., ge=0, le=120)
    BMI: float = Field(..., ge=10, le=60)
    Blood_Pressure: float = Field(..., ge=50, le=250)
    Cholesterol: float = Field(..., ge=100, le=400)
    Glucose_Level: float = Field(..., ge=50, le=400)
    Heart_Rate: float = Field(..., ge=30, le=220)
    Sleep_Hours: float = Field(..., ge=0, le=24)
    Exercise_Hours: float = Field(..., ge=0, le=40)
    Water_Intake: float = Field(..., ge=0, le=15)
    Stress_Level: float = Field(..., ge=0, le=10)
    # Lifestyle levels: 0, 1 or 2
    Smoking: int = Field(..., ge=0, le=2)
    Alcohol: int = Field(..., ge=0, le=2)
    Diet: int = Field(..., ge=0, le=2)
    MentalHealth: int = Field(..., ge=0, le=2)
    PhysicalActivity: int = Field(..., ge=0, le=2)
    MedicalHistory: int = Field(..., ge=0, le=2)
    Allergies: int = Field(..., ge=0, le=2)
    Diet_Type: Literal["Non-Vegetarian", "Vegetarian", "Vegan"] = "Non-Vegetarian"
    Blood_Group: Literal["A", "B", "AB", "O"] = "A"


class PredictionResponse(BaseModel):
    prediction: int
    risk_probability: float
    risk_level: Literal["Low", "Moderate", "High"]
    probabilities: dict[str, float]


def to_frame(p: PatientData) -> pd.DataFrame:
    row = p.model_dump()
    diet, group = row.pop("Diet_Type"), row.pop("Blood_Group")
    row["Diet_Type__Vegan"] = int(diet == "Vegan")
    row["Diet_Type__Vegetarian"] = int(diet == "Vegetarian")
    for g in ("AB", "B", "O"):
        row[f"Blood_Group_{g}"] = int(group == g)
    return pd.DataFrame([row])[FEATURES]


@app.get("/health")
def health():
    return {"status": "ok", "features": len(FEATURES)}


@app.post("/predict", response_model=PredictionResponse)
def predict(data: PatientData):
    X = to_frame(data)
    proba = model.predict_proba(X)[0]
    classes = [int(c) for c in model.classes_]
    p1 = float(proba[classes.index(1)])
    return PredictionResponse(
        prediction=int(model.predict(X)[0]),
        risk_probability=round(p1, 4),
        risk_level="Low" if p1 < 0.4 else "Moderate" if p1 < 0.6 else "High",
        probabilities={str(c): round(float(p), 4) for c, p in zip(classes, proba)},
    )


# Serve the front-end from the same folder -> open http://localhost:8000
@app.get("/", include_in_schema=False)
def index():
    return FileResponse(BASE / "index.html")

@app.get("/style.css", include_in_schema=False)
def css():
    return FileResponse(BASE / "style.css")

@app.get("/script.js", include_in_schema=False)
def js():
    return FileResponse(BASE / "script.js")
