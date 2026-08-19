from pathlib import Path

import joblib
import pandas as pd
from sklearn.metrics import classification_report, roc_auc_score
from xgboost import XGBClassifier

PROJECT_DIR = Path(__file__).resolve().parents[1]
INPUT_PATH = PROJECT_DIR / "data" / "processed" / "training_features.csv"
MODEL_PATH = PROJECT_DIR / "models" / "hotspot_model.joblib"

FEATURE_COLUMNS = [
    "reports_last_1d",
    "reports_last_7d",
    "reports_last_30d",
    "collections_last_7d",
    "unresolved_last_7d",
    "waste_last_7d_kg",
    "day_of_week",
    "month",
    "is_weekend",
]


def train_hotspot_model():
    df = pd.read_csv(INPUT_PATH, parse_dates=["date"])
    df = df.sort_values("date").copy()

    # Train on older dates and test on newer dates.
    # This matches real life: predict the future from the past.
    unique_dates = sorted(df["date"].unique())
    split_index = int(len(unique_dates) * 0.80)
    split_date = unique_dates[split_index]

    train_df = df[df["date"] < split_date]
    test_df = df[df["date"] >= split_date]

    X_train = train_df[FEATURE_COLUMNS]
    y_train = train_df["is_hotspot"]

    X_test = test_df[FEATURE_COLUMNS]
    y_test = test_df["is_hotspot"]

    positive_count = y_train.sum()
    negative_count = len(y_train) - positive_count
    scale_pos_weight = negative_count / max(positive_count, 1)

    model = XGBClassifier(
        n_estimators=250,
        max_depth=5,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        scale_pos_weight=scale_pos_weight,
        random_state=42,
        eval_metric="logloss",
    )

    model.fit(X_train, y_train)

    predictions = model.predict(X_test)
    probabilities = model.predict_proba(X_test)[:, 1]

    print(f"Training rows: {len(train_df)}")
    print(f"Testing rows: {len(test_df)}")
    print(f"Train/Test split date: {pd.Timestamp(split_date).date()}")

    print("\nModel evaluation:")
    print(classification_report(y_test, predictions, digits=3))

    if y_test.nunique() > 1:
        auc_score = roc_auc_score(y_test, probabilities)
        print(f"ROC-AUC score: {auc_score:.3f}")

    feature_importance = pd.DataFrame({
        "feature": FEATURE_COLUMNS,
        "importance": model.feature_importances_
    }).sort_values("importance", ascending=False)

    print("\nMost important prediction signals:")
    print(feature_importance.to_string(index=False))

    model_package = {
        "model": model,
        "feature_columns": FEATURE_COLUMNS,
        "h3_resolution": 8,
        "prediction_window_days": 7,
    }

    joblib.dump(model_package, MODEL_PATH)
    print(f"\nSaved model to: {MODEL_PATH}")


if __name__ == "__main__":
    train_hotspot_model()