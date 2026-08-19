from pathlib import Path
import json

import h3
import joblib
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]
INPUT_PATH = PROJECT_DIR / "data" / "processed" / "daily_hexagon_data.csv"
MODEL_PATH = PROJECT_DIR / "models" / "hotspot_model.joblib"
OUTPUT_CSV_PATH = PROJECT_DIR / "data" / "processed" / "hotspot_predictions.csv"
OUTPUT_JSON_PATH = PROJECT_DIR / "data" / "processed" / "hotspot_predictions.json"


def add_prediction_features(df):
    df = df.sort_values(["hex_id", "date"]).copy()

    df["reports_last_1d"] = df.groupby("hex_id")[
        "garbage_reports"
    ].shift(1).fillna(0)

    df["reports_last_7d"] = df.groupby("hex_id")[
        "garbage_reports"
    ].transform(lambda values: values.shift(1).rolling(7, min_periods=1).sum())

    df["reports_last_30d"] = df.groupby("hex_id")[
        "garbage_reports"
    ].transform(lambda values: values.shift(1).rolling(30, min_periods=1).sum())

    df["collections_last_7d"] = df.groupby("hex_id")[
        "collections"
    ].transform(lambda values: values.shift(1).rolling(7, min_periods=1).sum())

    df["unresolved_last_7d"] = df.groupby("hex_id")[
        "unresolved_reports"
    ].transform(lambda values: values.shift(1).rolling(7, min_periods=1).sum())

    df["waste_last_7d_kg"] = df.groupby("hex_id")[
        "total_waste_kg"
    ].transform(lambda values: values.shift(1).rolling(7, min_periods=1).sum())

    return df


def get_risk_level(probability):
    if probability >= 0.70:
        return "high"
    if probability >= 0.40:
        return "medium"
    return "low"
def create_prediction_reason(row):
    reasons = []

    if row["reports_last_7d"] >= 5:
        reasons.append(
            f"{int(row['reports_last_7d'])} garbage reports in the last 7 days"
        )

    if row["unresolved_last_7d"] >= 2:
        reasons.append(
            f"{int(row['unresolved_last_7d'])} unresolved complaints"
        )

    if row["collections_last_7d"] == 0:
        reasons.append("no recent collection recorded")

    if row["waste_last_7d_kg"] >= 50:
        reasons.append(
            f"{row['waste_last_7d_kg']:.0f} kg recent reported waste"
        )

    if not reasons:
        return "Risk based on recent location and time-based activity patterns."

    return "; ".join(reasons[:3])

def predict_hotspots():
    model_package = joblib.load(MODEL_PATH)
    model = model_package["model"]
    feature_columns = model_package["feature_columns"]

    daily_df = pd.read_csv(INPUT_PATH, parse_dates=["date"])
    feature_df = add_prediction_features(daily_df)

    # Predict for the newest date available in our data.
    latest_date = feature_df["date"].max()
    latest_df = feature_df[feature_df["date"] == latest_date].copy()

    latest_df["risk_score"] = model.predict_proba(
        latest_df[feature_columns]
    )[:, 1]

    latest_df["risk_level"] = latest_df["risk_score"].apply(get_risk_level)
    latest_df["prediction_reason"] = latest_df.apply(
    create_prediction_reason,
    axis=1,
)

    latest_df[["latitude", "longitude"]] = latest_df["hex_id"].apply(
        h3.cell_to_latlng
    ).apply(pd.Series)

    output_columns = [
        "hex_id",
        "latitude",
        "longitude",
        "risk_score",
        "risk_level",
        "reports_last_7d",
        "unresolved_last_7d",
        "collections_last_7d",
        "prediction_reason",
    ]

    predictions_df = latest_df[output_columns].sort_values(
        "risk_score",
        ascending=False
    )

    predictions_df.to_csv(OUTPUT_CSV_PATH, index=False)

    hotspot_records = predictions_df[
        predictions_df["risk_level"].isin(["medium", "high"])
    ].to_dict(orient="records")

    response = {
        "prediction_date": str(latest_date.date()),
        "prediction_period": "next_7_days",
        "total_hexagons_checked": len(predictions_df),
        "hotspots": hotspot_records,
    }

    with open(OUTPUT_JSON_PATH, "w", encoding="utf-8") as file:
        json.dump(response, file, indent=2)

    print(f"Predictions created for: {latest_date.date()}")
    print(f"Total map areas checked: {len(predictions_df)}")
    print(f"Medium/high-risk hotspots: {len(hotspot_records)}")
    print("\nTop 10 hotspot predictions:")
    print(predictions_df.head(10).to_string(index=False))
    print(f"\nCSV saved to: {OUTPUT_CSV_PATH}")
    print(f"JSON saved to: {OUTPUT_JSON_PATH}")


if __name__ == "__main__":
    predict_hotspots()