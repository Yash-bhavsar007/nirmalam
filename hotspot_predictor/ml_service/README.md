# Garbage Hotspot ML Service

## Run the project

Open PowerShell inside the `ml_service` folder.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

If PowerShell blocks activation, run this once and retry:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

## Generate the demo model and hotspot map data

```powershell
python src\run_ml_pipeline.py --source demo
```

## Start the ML API

```powershell
$env:ML_ADMIN_KEY = "demo-admin-key"
uvicorn api.main:app --reload
```

Open these links in a browser:

- API documentation: `http://127.0.0.1:8000/docs`
- Hotspot map: `http://127.0.0.1:8000/static/hotspot_map.html`
- Map data for frontend: `http://127.0.0.1:8000/hotspots/geojson`

## Main API endpoints

| Endpoint | What it does |
| --- | --- |
| `POST /events` | Save a new garbage report or collection update. |
| `GET /hotspots/geojson` | Return predicted hotspot areas for the map. |
| `GET /hotspots` | Return simple hotspot data for dashboards. |
| `GET /model-metrics` | Return model evaluation metrics. |
| `POST /retrain?source=live` | Retrain from real data; needs the `x-api-key` header. |

## Important

- Use `--source demo` for the hackathon demo.
- Real reports are stored locally and must never be pushed to GitHub.
- Do not commit `.venv`, `models`, or `data/processed`; `.gitignore` handles this.
