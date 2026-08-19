from pathlib import Path
import sys

import h3

sys.path.append(str(Path(__file__).resolve().parent))
from load_data import load_garbage_events

PROJECT_DIR = Path(__file__).resolve().parents[1]
OUTPUT_PATH = PROJECT_DIR / "data" / "processed" / "garbage_events_with_hex.csv"

# Resolution 8 gives hexagons roughly suitable for neighbourhood-level hotspots.
H3_RESOLUTION = 8


def add_hexagons(df):
    df["hex_id"] = df.apply(
        lambda row: h3.latlng_to_cell(
            row["latitude"],
            row["longitude"],
            H3_RESOLUTION
        ),
        axis=1
    )

    # Centre point of the hexagon; useful for showing it on the map later.
    df[["hex_center_latitude", "hex_center_longitude"]] = df["hex_id"].apply(
        lambda hex_id: h3.cell_to_latlng(hex_id)
    ).apply(lambda point: __import__("pandas").Series(point))

    return df


if __name__ == "__main__":
    events_df = load_garbage_events()
    events_with_hex_df = add_hexagons(events_df)

    events_with_hex_df.to_csv(OUTPUT_PATH, index=False)

    print("\nHexagons created successfully")
    print(f"Unique map areas: {events_with_hex_df['hex_id'].nunique()}")
    print(f"Saved file: {OUTPUT_PATH}")
    print(
        events_with_hex_df[
            ["event_id", "latitude", "longitude", "hex_id"]
        ].head()
    )