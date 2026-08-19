from pathlib import Path

import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]
INPUT_PATH = PROJECT_DIR / "data" / "processed" / "daily_hexagon_data.csv"
OUTPUT_PATH = PROJECT_DIR / "data" / "processed" / "training_features.csv"


def create_features(df):
    df = df.sort_values(["hex_id", "date"]).copy()

    # Historical features: only use information available before the current day.
    grouped_reports = df.groupby("hex_id")["garbage_reports"]

    df["reports_last_1d"] = grouped_reports.shift(1).fillna(0)

    df["reports_last_7d"] = grouped_reports.transform(
        lambda values: values.shift(1).rolling(7, min_periods=1).sum()
    )

    df["reports_last_30d"] = grouped_reports.transform(
        lambda values: values.shift(1).rolling(30, min_periods=1).sum()
    )

    df["collections_last_7d"] = df.groupby("hex_id")["collections"].transform(
        lambda values: values.shift(1).rolling(7, min_periods=1).sum()
    )

    df["unresolved_last_7d"] = df.groupby(
        "hex_id"
    )["unresolved_reports"].transform(
        lambda values: values.shift(1).rolling(7, min_periods=1).sum()
    )

    df["waste_last_7d_kg"] = df.groupby(
        "hex_id"
    )["total_waste_kg"].transform(
        lambda values: values.shift(1).rolling(7, min_periods=1).sum()
    )

    # Target: total garbage reports during the NEXT seven days.
    df["future_reports_7d"] = df.groupby("hex_id")[
        "garbage_reports"
    ].transform(
        lambda values: (
            values.iloc[::-1]
            .rolling(7, min_periods=7)
            .sum()
            .iloc[::-1]
            .shift(-1)
        )
    )

    # Last seven days have no complete future window, so they cannot train a model.
    df = df.dropna(subset=["future_reports_7d"]).copy()

    # A hotspot is an area in the top 25% of future garbage-report activity.
    hotspot_threshold = df["future_reports_7d"].quantile(0.75)
    df["is_hotspot"] = (
        df["future_reports_7d"] >= hotspot_threshold
    ).astype(int)

    print(f"Hotspot threshold: {hotspot_threshold:.2f} future reports in 7 days")
    print("\nTarget distribution:")
    print(df["is_hotspot"].value_counts())
    print("\nHotspot percentage:")
    print(f"{df['is_hotspot'].mean() * 100:.2f}%")

    return df


if __name__ == "__main__":
    daily_df = pd.read_csv(INPUT_PATH, parse_dates=["date"])
    training_df = create_features(daily_df)

    training_df.to_csv(OUTPUT_PATH, index=False)

    print(f"\nSaved training data to: {OUTPUT_PATH}")
    print(f"Final training rows: {len(training_df)}")