# SpaceApp2025 Repository Documentation

## 1. Project Overview
- **Primary goal**: Provide an end-to-end system (data prep → model training → API → UI) for classifying Kepler Objects of Interest (KOIs) as confirmed planets or false positives with explainability support.
- **Major subsystems**: FastAPI backend, React + Vite frontend, XGBoost-based ML pipeline, Docker deployment assets, and a curated KOI dataset.
- **Current implementation status**: The backend loads a trained XGBoost model when available and falls back to deterministic heuristics otherwise; SHAP explanations are produced from the trained model while light curve downloads are generated deterministically from KOI catalog parameters when raw photometry is unavailable.

### Tech Stack Summary
| Layer | Technologies |
| --- | --- |
| Backend API | Python 3.11, FastAPI, Pydantic 2, Uvicorn |
| ML & Data | pandas, numpy, scikit-learn, xgboost, shap, matplotlib |
| Frontend | React 18, Vite, Tailwind-style utility classes, Recharts, @react-three/fiber |
| Tooling | Docker / Docker Compose, npm, virtualenv |

### High-Level Flow
1. **Data prep** (`backend/src/data/preprocessing.py`) loads the NASA KOI CSV, filters features, performs imputation, scaling, splits, and writes NumPy/CSV artifacts.
2. **Model training** (`backend/src/models/train_xgboost.py`) consumes processed data, trains an XGBoost classifier, emits metrics, SHAP visuals, and serialized artifacts to `backend/models/`.
3. **Inference API** (`backend/api/main.py`) exposes endpoints for predictions, explanations, light curves, and KOI metadata; it relies on the serialized model and the KOI CSV via dedicated services.
4. **Frontend** (`frontend/`) calls the API for KOI lookups and predictions, displaying SHAP/visual outputs alongside interactive 3D and chart views.

## 2. Repository Layout
- `README.md`: Marketing-style overview; see this document for implementation details.
- `backend/`
  - `api/`: FastAPI application (`main.py`, routers, Pydantic models, service singletons).
  - `src/data/`: KOI preprocessing pipeline.
  - `src/models/`: XGBoost training pipeline.
  - `models/`: Exported model artifacts, SHAP plots, metadata.
  - `data/`: Input CSV (`cumulative_2025.10.03_04.35.46.csv`), processed splits, placeholder lightcurve directory.
  - `requirements.txt`, `Dockerfile`: Backend dependencies and container recipe.
- `frontend/`
  - `src/`: React entry (`main.jsx`, `App.jsx`), page components, visualization widgets, API client.
  - `public/`, `dist/`: Static assets and build output.
  - `Dockerfile`, `Dockerfile.dev`, `tailwind.config.js`, `vite.config.js`: Frontend tooling configuration.
- `docker-compose.yml`: Multi-service orchestration for backend + frontend (and optional dev frontend).
- `docs/`: Documentation hub (this file).
- `notebooks/`: Reserved for exploratory work (currently empty).
- `cumulative_2025.10.03_04.35.46.csv`: Canonical KOI catalog used across the pipeline.

## 3. Backend (FastAPI)
### Application Bootstrap
- `backend/api/main.py` wires the FastAPI app, configures CORS, registers routers, and serves root and health endpoints.
  - `check_models_loaded()` inspects `MODEL_PATH` for `xgboost_model.pkl` to report readiness.
  - Global exception handler converts unhandled errors into `500` JSON responses.

### Routers & Endpoints
| Router | Endpoint | Description |
| --- | --- | --- |
| `predict.py` (`/api`) | `POST /predict` | Merges client-supplied features with KOI catalog values, calls the model service, and returns live SHAP output derived from model contributions. Falls back to heuristics if the XGBoost model is missing. |
| | `POST /batch` | Iterates KOI IDs, skipping unknown entries, and returns aggregated responses and processing time. |
| `koi.py` (`/api`) | `GET /koi/{koi_id}` | Returns KOI metadata from the CSV-backed service. |
| | `GET /kois/search` | Head-limited KOI listing with optional disposition filter. |
| | `GET /kois/stats` | Basic counts per disposition plus column names. |
| `lightcurve.py` (`/api`) | `GET /lightcurve/{koi_id}` | Produces deterministic phase-folded or raw light curves using KOI catalog parameters (period, depth, duration). |
| | `GET /lightcurve/{koi_id}/raw` | Convenience wrapper for non-phase-folded series. |
| | `GET /lightcurve/{koi_id}/download` | Streams the generated light-curve samples as a Base64-encoded CSV payload. |
| `explain.py` (`/api`) | `GET /explain/{koi_id}` | Computes SHAP-style feature attributions from the trained model, renders force/waterfall plots to base64 PNGs, and returns a narrative interpretation.

### Service Layer
- `backend/api/services/koi_service.py`
  - `KOIDataService` searches for the KOI CSV in several locations and loads it into a pandas DataFrame; KOI lookups map relevant columns into feature dicts.
  - `search_kois` and `get_statistics` operate on the cached DataFrame.
  - A module-level singleton `koi_service` is instantiated at import time.
- `backend/api/services/model_service.py`
  - `ModelService` resolves trained artifacts via `MODEL_PATH`/`DATA_PATH`, loading `xgboost_model.pkl` alongside scaler/imputer metadata, optional auxiliary models (radius regressor, habitability classifier), and a logistic surrogate stored in `cnn_model.json`.
  - If the model artifacts are missing, `_fallback_prediction` applies rule-based adjustments (e.g., KOI FP flags, SNR) and fabricates confidence levels.
  - `generate_shap_explanation` uses XGBoost `pred_contribs` to compute real, per-feature attributions.
  - Module-level singleton `model_service` is created at import time.

### Error Handling & Logging
- Routers log request lifecycles (`predict.py`, `koi.py`, `lightcurve.py`, `explain.py`).
- Exceptions bubble up to FastAPI’s handler; domain-specific `HTTPException`s return client-friendly messages.
- Health checks rely on `MODEL_PATH`; ensure `MODEL_PATH` matches mount paths in Docker (`/app/models`).

## 4. Machine Learning Workflow
### Data Preprocessing (`backend/src/data/preprocessing.py`)
1. Loads the KOI CSV (default absolute path) and filters for `CONFIRMED` vs `FALSE POSITIVE` targets.
2. Selects curated feature groups (FP flags, transit properties, signal quality, stellar metrics, planet properties) and engineers additional ratios and log transforms.
3. Adds missing value indicators, imputes numerics with a median `SimpleImputer`, and scales features with `StandardScaler`.
4. Splits into train/validation/test (70/15/15 equivalent) using stratified splits.
5. Persists NumPy arrays, raw CSV splits, scaler/imputer pickles, metadata, and a summary JSON under `backend/data/processed/`.

### Model Training (`backend/src/models/train_xgboost.py`)
1. Loads processed data and metadata to recover feature ordering.
2. Configures `XGBClassifier` with tuned hyperparameters (max_depth=8, learning_rate=0.05, etc.).
3. Performs stratified 5-fold cross-validation, fits on the training set, evaluates on the test set, and logs metrics.
4. Builds SHAP explainers/visualizations (summary, feature importance, dependence plots) and confusion matrix figures.
5. Serializes the model, SHAP explainer, and metadata into `backend/models/` for the API to consume.

### Auxiliary Models
- `backend/src/models/train_radius_regressor.py`: trains an `XGBRegressor` on transit + stellar features (depth, period, impact, stellar radius/mass/temperature, engineered ratios) to fill missing planetary radii. Extreme outliers (>30 R⊕) are removed prior to training.
- `backend/src/models/train_habitability_classifier.py`: derives a habitable/not-habitable label using the criteria (200–350 K equilibrium temperature, ≤2 R⊕ radius, optional insolation window) and trains an `XGBClassifier` to reproduce that judgement.
- Metadata for each head is written to `backend/models/*_metadata.json`, and the API loads the pickles at startup when available.

### Artifacts & Fallbacks
- `backend/models/` contains the classifier (`xgboost_model.pkl`), SHAP plots, logistic CNN surrogate, the planetary-radius regressor (`radius_regressor.pkl`), and the habitability classifier (`habitability_classifier.pkl`) plus their respective metadata.
- CNN/ensemble functionality is provided by a lightweight logistic surrogate that mirrors the CNN scoring path and supplies `cnn` probabilities whenever the surrogate weights are present.
- Deterministic light curves are synthesised from KOI orbital parameters; the download endpoint returns the generated series as CSV data.
- Ensure the API has read access to both the `cumulative_*.csv` file and the `models/` directory; otherwise, all predictions will use the heuristic fallback.

## 5. Frontend (React + Vite)
### Application Shell
- `frontend/src/main.jsx` renders `<App />` within a Tailwind-inspired global theme.
- `frontend/src/App.jsx` configures `react-router-dom` routes for `/`, `/analyze`, and `/about` while wrapping content in common layout styling.

### Pages
- `pages/HomePage.jsx`: Landing view with feature highlights and getting-started call-to-action (static content).
- `pages/AnalysisPage.jsx`: Core workflow; handles KOI search, prediction requests, loading/error states, and renders visual components once results arrive.
- `pages/AboutPage.jsx`: Static copy describing mission, technology, and team (metrics reflect aspirational values rather than live telemetry).

### Shared Components
- Data display: `PredictionCard.jsx`, `ResultsPanel.jsx`, `ModelBreakdown.jsx`, `ConfidenceMeter.jsx` (summaries of prediction results).
- Explainability: `SHAPPlot.jsx` renders waterfall/feature impact charts; consumes live SHAP data returned by the backend.
- Visualization: `LightCurvePlot.jsx` (Recharts phase-folded light curve), `PlanetViewer3D.jsx` (Three.js orbit visualization), `VisualizationPanel.jsx` (layout orchestration).
- UX enhancements: `Navigation.jsx`, `Header.jsx`, `LoadingSpinner.jsx`, `SearchBar.jsx`.

### API Client
- `frontend/src/utils/api.js`
  - Configures an Axios instance targeting `/api` (proxied through nginx or the dev server).
  - Provides wrappers (`predictKOI`, `predictBatch`, `getKOIData`, `getLightCurve`, etc.) with basic console logging and error normalization.
  - 404/500 responses are converted into user-facing `Error` messages consumed by the Analysis page.

### Styling
- Tailwind-style utility classes are defined in `index.css`; `tailwind.config.js` augments color palette with NASA-inspired tokens.
- Components rely heavily on gradient backgrounds and dark-mode theming.

## 6. Operations & Deployment
### Docker Compose (`docker-compose.yml`)
- **backend** service
  - Builds from `backend/Dockerfile`, exposes port `8000`, mounts `backend/models`, `backend/data`, and the KOI CSV into the container.
  - Environment variables: `MODEL_PATH=/app/models`, `DATA_PATH=/app/data`, `CORS_ORIGINS` list.
  - Health check polls `/health` every 30 seconds.
- **frontend** service
  - Builds the production bundle via `frontend/Dockerfile`, serves it with nginx on port `80`, depends on `backend`.
- **frontend-dev** (profile `dev`)
  - Optional hot-reload React server on port `3000`, mounting the source tree and preserving `node_modules` inside the container.

### Local Development
1. **Backend**
   - Create/activate virtualenv inside `backend/`.
   - `pip install -r requirements.txt`.
   - Place `cumulative_2025.10.03_04.35.46.csv` where `KOIDataService` can find it (defaults to project root).
   - Optionally run `python src/data/preprocessing.py` then `python src/models/train_xgboost.py` to regenerate artifacts.
   - Start API with `uvicorn api.main:app --reload`.
2. **Frontend**
   - `npm install` inside `frontend/`.
   - `npm run dev` (Vite) → defaults to `http://localhost:5173`.
   - Ensure Vite proxy routes `/api` to the FastAPI instance (configure Vite if running on a different host/port).

### Environment Expectations
- Configure paths via environment variables: `MODEL_PATH` (model artifacts), `DATA_PATH` (processed arrays), `KOI_DATA_PATH` (raw KOI CSV), and optional `KOI_DATA_FILENAME`. Sensible defaults resolve relative to the repository when unset.
- Backend assumes CPU-only inference; TensorFlow is listed but not currently invoked.

## 7. Data Assets & Notebooks
- `cumulative_2025.10.03_04.35.46.csv`: Primary KOI dataset (must remain accessible for both preprocessing and runtime lookups).
- `backend/data/processed/`: Generated train/val/test arrays and metadata after running the preprocessing pipeline.
- `backend/data/lightcurves/`: Placeholder directory for future raw light curve downloads (currently unused).
- `notebooks/`: Empty scaffold for exploratory analysis; integrate Jupyter workflows here as needed.

## 8. Testing & Quality
- `backend/tests/` exists but contains no test modules; automated verification is presently absent.
- No frontend unit or integration tests are defined; manual QA is required.
- Recommended next steps: add FastAPI endpoint tests (pytest + httpx), snapshot tests for React components, and ML validation notebooks comparing heuristic fallback vs model predictions.

## 9. Known Limitations & Follow-Up Work
- CNN/ensemble surrogate currently relies on a logistic model trained on KOI features; replace with a true light-curve CNN when temporal datasets are integrated.
- Light curve downloads are procedural; integrate Lightkurve-based fetchers or archived FITS data for production parity.
- Hard-coded filesystem paths reduce portability; refactor to use environment variables exclusively.
- Docker images run Uvicorn with `--reload`, which is convenient for development but not ideal for production deployments.
- Frontend metrics depend on `/api/stats`; ensure metadata is regenerated after retraining to keep UI values current.

## 10. Maintenance Tips
- When updating the KOI dataset, rerun preprocessing and training scripts to keep model artifacts synchronized; verify metadata aligns with feature names expected by the API.
- Keep `requirements.txt` and `package.json` dependency versions aligned with the runtime images to avoid build mismatches.
- Document any schema changes to the KOI CSV or prediction payload in this doc and update `api/models.py` accordingly.

---
This document should be treated as the canonical reference for developers onboarding to the SpaceApp2025 codebase.
