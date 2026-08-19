from pathlib import Path
import json

import joblib
import pandas as pd
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
)

PROJECT_DIR = Path(__file__).resolve().parents[1]
DATA_PATH = PROJECT_DIR / "data" / "processed" / "training_features.csv"
MODEL_PATH = PROJECT_DIR / "models" / "hotspot_model.joblib"
OUTPUT_PATH = PROJECT_DIR / "models" / "model_evaluation.json"


def evaluate_model():
    df = pd.read_csv(DATA_PATH, parse_dates=["date"]).sort_values("date")

    model_package = joblib.load(MODEL_PATH)
    model = model_package["model"]
    feature_columns = model_package["feature_columns"]

    # Use the newest 20% of dates as unseen test data.
    unique_dates = sorted(df["date"].unique())
    split_index = int(len(unique_dates) * 0.80)
    split_date = unique_dates[split_index]

    test_df = df[df["date"] >= split_date]

    X_test = test_df[feature_columns]
    y_test = test_df["is_hotspot"]

    predictions = model.predict(X_test)
    probabilities = model.predict_proba(X_test)[:, 1]

    metrics = {
        "evaluation_method": "Time-based holdout validation",
        "test_start_date": str(pd.Timestamp(split_date).date()),
        "test_rows": int(len(test_df)),
        "accuracy": round(float(accuracy_score(y_test, predictions)), 4),
        "precision": round(
            float(precision_score(y_test, predictions, zero_division=0)),
            4,
        ),
        "recall": round(
            float(recall_score(y_test, predictions, zero_division=0)),
            4,
        ),
        "f1_score": round(
            float(f1_score(y_test, predictions, zero_division=0)),
            4,
        ),
    }

    if y_test.nunique() > 1:
        metrics["roc_auc"] = round(
            float(roc_auc_score(y_test, probabilities)),
            4,
        )

    with open(OUTPUT_PATH, "w", encoding="utf-8") as file:
        json.dump(metrics, file, indent=2)

    print("Model evaluation completed:\n")
    for name, value in metrics.items():
        print(f"{name}: {value}")

    print(f"\nSaved results to: {OUTPUT_PATH}")


if __name__ == "__main__":
    evaluate_model()