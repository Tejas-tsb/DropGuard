# DropGuard

DropGuard is a student academic-risk prediction and counseling application. Its fitted Scikit-learn Random Forest pipeline estimates an **academic-risk proxy**: `academic_risk = 1` when `G3 < 10`. This is not actual dropout prediction or an observed dropout outcome. Predictions use the 32 features in `backend/data/metadata.json`; neither `G3` nor `academic_risk` is accepted as a prediction input.

The supplied model, dataset, metadata, and evaluation artifacts are preserved. The application does not train or replace the model.

## Project structure

```text
DropGuard/
├── .python-version           # Vercel Python runtime pin
├── backend/
│   ├── app/
│   │   ├── api/routes/       # Health, prediction, analytics, and model routers
│   │   ├── core/             # Paths and environment configuration
│   │   ├── schemas/          # Strict prediction request/response schema
│   │   └── services/         # Cached model, dataset, and evaluation services
│   ├── data/                 # Supplied CSVs and metadata
│   ├── models/               # Supplied fitted Joblib pipeline
│   ├── tests/
│   ├── .python-version       # Local Python compatibility pin
│   ├── requirements.txt
│   └── requirements-dev.txt
├── index.py                  # Vercel FastAPI entrypoint + SPA frontend
├── requirements.txt          # Root Vercel Python dependency manifest
├── pyproject.toml             # Vercel entrypoint/static configuration
├── vercel.json               # Vercel build and function bundle settings
├── frontend/                 # React, TypeScript, Vite, Tailwind, Recharts
├── scripts/dev-backend.mjs   # Python venv/dependency bootstrap and Uvicorn
├── package.json              # npm workspace and combined dev launcher
└── README.md
```

## One-command development setup

Requirements: Node.js 20+ with npm, and Python 3.12 available as `python3.12`. Python 3.12 is used to preserve compatibility with the supplied Scikit-learn **1.6.1** model.

Open the repository root in VS Code, then run:

```bash
npm install
npm run dev
```

This starts Vite at `http://127.0.0.1:5173` and FastAPI at `http://127.0.0.1:8000` in the same terminal. On the first `npm run dev`, the launcher creates `backend/.venv` and installs `backend/requirements-dev.txt`. It hashes the requirements file and skips pip installation on later starts unless the file changes. If Python 3.12 is missing or either server fails, the launcher prints an error and stops the other process. Press Ctrl+C to shut down both services.

For local development, the frontend sends same-origin `/api` requests and Vite proxies them to `VITE_DEV_API_TARGET` (`http://127.0.0.1:8000` by default). Copy `.env.example` to `.env` to configure local settings. Production builds always call same-origin `/api` paths; `VITE_API_BASE_URL` is only an optional development override. The API docs are at `http://127.0.0.1:8000/docs`.

## Vercel-only deployment

DropGuard is configured to run as one Vercel project and one deployment: Vite builds the React app into `frontend/dist`; the root [`index.py`](index.py) exposes the existing FastAPI app as a Python Function; FastAPI's `app.frontend()` publishes the built SPA through Vercel's static CDN with `index.html` fallback for client-side routes. The API remains on the same hostname at `/api/*`. There is no separate backend host, external API URL, Render or Railway dependency. The backend entrypoint does not change the local two-process development workflow above.

Vercel resolves Python from the root [`requirements.txt`](requirements.txt), which includes the maintained backend dependency list. The root `.python-version` selects Python 3.12; Scikit-learn remains pinned to 1.6.1 and SHAP to 0.54.1. The [`vercel.json`](vercel.json) function include rule explicitly packages `backend/models/**` and `backend/data/**`; model/data paths are resolved from the repository and are not downloaded at runtime. [`pyproject.toml`](pyproject.toml) registers the function entrypoint and tells Vercel to keep CDN-served frontend files out of the Python bundle.

### Create the Vercel project

1. In the Vercel dashboard choose **Add New → Project**, import `Tejas-tsb/DropGuard`, and set **Root Directory** to `./` (the repository root). Do not select `frontend/` as the project root.
2. Keep the checked-in Vercel settings: Framework Preset **FastAPI**, Install Command `npm install`, Build Command `npm run build`. Leave Output Directory unset so Vercel uses FastAPI's frontend/CDN integration.
3. Add environment variable `APP_ENV=production` for Production and Preview. Do not set `VITE_API_BASE_URL`; production code always calls `/api` on its own domain. Production omits CORS middleware: the browser uses same-origin requests, and cross-origin browser callers receive no CORS permission. Local development continues to allow the two localhost origins in `.env.example`.
4. Deploy from the dashboard after reviewing the build configuration. Assign the desired Vercel production domain and test the endpoints below. This repository has not been deployed or pushed by this change.

Vercel system environment variables and project configuration are documented in [Vercel's project settings](https://vercel.com/docs/projects/environment-variables). Required project variable: `APP_ENV`. `CORS_ORIGINS` is used only for local development; production API access is same-origin. `VITE_API_BASE_URL` is not needed. Never place credentials in `VITE_` variables; they are public browser values.

### Local Vercel checks

Install the Vercel CLI and use the Vercel local build/dev workflow from the repository root:

```bash
npm install
npx vercel build
npx vercel dev
```

`vercel build` creates the deployable output locally; `vercel dev` serves the same-origin static frontend and function routes for smoke checks. These commands are separate from `npm run dev`, which remains the recommended full local development setup.

### Platform limits and operational notes

Vercel documents a 500 MB uncompressed maximum for standard Python Function bundles; the ML stack includes native scientific-computing dependencies, so check the reported function bundle size on each Vercel build. Large Functions up to 5 GB are currently documented as beta and are not assumed here. The function is configured for 60 seconds; Vercel's duration and memory quotas depend on the account plan. Cold starts can include Python runtime initialization, loading NumPy/Pandas/Scikit-learn/SHAP, and loading the fitted model and dataset. The model and dataset services cache them per warm function instance, but serverless instances can scale independently and cold start again. Vercel Function request and response bodies are limited to 4.5 MB.

The API has no user authentication, authorization, or request rate limiting. CORS is not access control. Before using identifiable student records, establish access controls, data-handling policy, monitoring, and an appropriate privacy review. Production API errors are sanitized; no secrets belong in the repository.

## API endpoints

All endpoints are under `/api`. JSON validation errors use HTTP 422. Model/data service failures use HTTP 503. Dataset statistics and model results are read from the supplied artifacts.

### Health

`GET /api/health` reports API status and model readiness. At startup, the complete fitted pipeline is loaded once and the supplied dataset is validated and cached. Startup fails if either required artifact cannot be loaded.

Example response:

```json
{"status":"ok","model_loaded":true,"model_load_error":null}
```

### Prediction

`POST /api/predict` accepts all 32 input fields as defined in the metadata. Categorical values use the source dataset labels; numeric fields must be JSON integers. Missing fields, unexpected fields (including `G3` and `academic_risk`), out-of-range ratings/grades, and invalid category values return 422 with field-level details.

Example request:

```json
{
  "school":"GP","sex":"F","age":16,"address":"U","famsize":"GT3","Pstatus":"T",
  "Medu":3,"Fedu":3,"Mjob":"other","Fjob":"other","reason":"reputation","guardian":"mother",
  "traveltime":3,"studytime":2,"failures":0,"schoolsup":"yes","famsup":"yes","paid":"no",
  "activities":"yes","nursery":"yes","higher":"yes","internet":"no","romantic":"no",
  "famrel":5,"freetime":3,"goout":2,"Dalc":1,"Walc":1,"health":4,"absences":2,"G1":13,"G2":14
}
```

Example response:

```json
{
  "predicted_class":0,
  "academic_risk_probability":0.015007266707489449,
  "risk_category":"No elevated academic risk indicated",
  "classification_threshold":0.5,
  "classification_rule":"The fitted Scikit-learn classifier's predict() result (highest class probability); class 0 wins an exact tie.",
  "target_definition":"1 if G3 < 10, otherwise 0",
  "explanation": {
    "available": true,
    "summary": "Family relationship rating (5) increased the model's academic-risk estimate, while Second-period grade (G2) (14) reduced it.",
    "factors": [
      {"feature":"G2","feature_label":"Second-period grade (G2)","value":"14","direction":"reduces","contribution":-0.0339935637492772},
      {"feature":"G1","feature_label":"First-period grade (G1)","value":"13","direction":"reduces","contribution":-0.018774096249330796},
      {"feature":"famrel","feature_label":"Family relationship rating","value":"5","direction":"increases","contribution":0.005934990214257141}
    ],
    "baseline_probability":0.10704955047045224,
    "reconstructed_probability":0.014929422061771683,
    "reconstruction_error":0.00007784464571776624,
    "disclaimer":"These factors describe how the model arrived at its estimate. They do not establish the causes of a student's academic performance."
  }
}
```

The response excerpt above comes from a real supplied-dataset record. The backend pins SHAP `0.54.1`; individual explanations use the class-1 probability from the fitted Random Forest, and SHAP values for one-hot columns are added back together under their original input feature. The baseline plus grouped contributions is checked against the model probability with a `1e-4` tolerance. If SHAP cannot produce a valid explanation, the prediction still succeeds and the response sets `explanation.available` to `false` with an empty factor list; the UI states that an explanation is unavailable.

The threshold is Scikit-learn's default binary `predict()` decision boundary (argmax of class probabilities), not a separately tuned counseling threshold. The class returned by `predict()` determines the risk category. Explanation factors describe the model's estimate and do not establish causes. Neither the prediction nor its probability is an actual dropout likelihood.

### Appearance

The header toggle switches between the existing dark theme and a light theme. The selection is stored in browser `localStorage` (`dropguard-theme`) and restored before the React application paints, including when navigating between dashboard modules.

### Dataset analytics

- `GET /api/analytics/overview` — dataset row count, missing cells, input count, and observed target counts/rates. Example: `{"row_count":649,"input_feature_count":32,"academic_risk_distribution":[{"class":0,"count":549},{"class":1,"count":100}]}` (the response also includes percentages and target notes).
- `GET /api/analytics/distribution` — observed value counts for every input feature plus the academic-risk label. Response excerpt from the supplied data: `{"row_count":649,"categorical":{"school":[{"value":"GP","count":423},{"value":"MS","count":226}],"sex":[{"value":"F","count":383},{"value":"M","count":266}]}`. The response also includes all other feature counts.
- `GET /api/analytics/grades` — count, mean, median, standard deviation, min/max for G1, G2, and G3, plus means by supplied academic-risk label. Response excerpt: `{"grades":{"G1":{"count":649,"mean":11.399075500770415},"G2":{"count":649,"mean":11.570107858243452},"G3":{"count":649,"mean":11.906009244992296}}`.
- `GET /api/analytics/factors` — unadjusted group counts and observed academic-risk rates for each of the 32 input features. Response excerpt: `{"factors":{"school":[{"value":"GP","student_count":423,"academic_risk_count":32,"academic_risk_rate":0.07565011820330969},{"value":"MS","student_count":226,"academic_risk_count":68,"academic_risk_rate":0.3008849557522124}]}}`. These summaries describe associations and do not establish causes.

G3 and the label are used only for descriptive analytics and supplied-label group summaries. Neither is passed to the prediction pipeline.

### Model performance and comparison

- `GET /api/model/metrics` — test metrics from `metadata.json` and the Random Forest training time from `test_model_comparison.csv`, plus Random Forest cross-validation metrics from `cv_model_comparison.csv`. Response excerpt: `{"model_name":"Random Forest","test":{"accuracy":0.9153846153846154,"precision":0.6956521739130435,"recall":0.8,"f1_score":0.7441860465116279,"roc_auc":0.9459090909090909,"training_time_seconds":0.5032076835632324},"classification_threshold":0.5}`. The response also contains all cross-validation metrics and source/limitation notes.
- `GET /api/model/comparison` — test and cross-validation results for all models present in both supplied comparison CSVs, plus metrics recomputed from each held-out prediction/probability pair. The original `test` and `cross_validation` fields are retained. Response excerpt for Random Forest: `{"model":"Random Forest","test":{"accuracy":0.9153846153846154,"precision":0.6956521739130435,"recall":0.8,"f1_score":0.7441860465116279,"roc_auc":0.9459090909090909,"training_time_seconds":0.5032076835632324},"held_out_predictions":{"accuracy":0.9153846153846154,"precision":0.6956521739130435,"recall":0.8,"f1_score":0.7441860465116279,"per_class_metrics":[{"class":0,"precision":0.9626168224299065,"recall":0.9363636363636364,"f1_score":0.9493087557603687,"support":110},{"class":1,"precision":0.6956521739130435,"recall":0.8,"f1_score":0.7441860465116279,"support":20}],"roc_auc":0.9459090909090909,"sample_count":130}}`. The response includes all five models.
- `GET /api/model/confusion-matrix` — calculates each model's matrix from `y_true` and its `*_prediction` column. Label order is `[0,1]`; rows are true labels and columns are predicted labels. Example for Random Forest: `{"model":"Random Forest","labels":[0,1],"matrix":[[103,7],[4,16]],"true_negative":103,"false_positive":7,"false_negative":4,"true_positive":16}`. Both class labels also include precision, recall, F1, and support. Predictions are never derived from probabilities.
- `GET /api/model/roc-data` — returns one ROC curve per model, calculating FPR/TPR from `y_true` and that model's probability column (the probability of class 1). Each model entry includes `auc`, aligned `fpr`, `tpr`, and `thresholds` arrays. For example, Random Forest AUC is `0.9459090909090909`, matching the exported test metric. A `null` first threshold represents scikit-learn's positive-infinity starting threshold; corresponding FPR/TPR values are zero. The route does not use prediction columns to build ROC curves.

The held-out file `backend/data/test_predictions.csv` must contain 130 rows, both `y_true` classes, all five prediction/probability column pairs, no missing/non-finite values, labels limited to 0/1, and probabilities in [0, 1]. It is read once and cached per backend process. Invalid files make the evaluation endpoints return HTTP 503 with the validation error; no predictions are generated or retrained.

### Explainability

`GET /api/model/feature-importance` extracts impurity-based importances from the fitted Random Forest. It returns transformed one-hot feature names and aggregates them back to the 32 original inputs where possible. Example item from the supplied model: `{"feature":"G2","importance":0.26476009319586186}`. The response explicitly cautions that feature importance is not causal explanation.

### Model verification

`GET /api/model/verify` loads the supplied complete pipeline if necessary, validates the 32-feature schema, and predicts on the first supplied CSV row using only those input features. Example response: `{"status":"verified","model_name":"Random Forest","model_type":"Pipeline","input_feature_count":32,"sample_prediction":0,"sample_probabilities":{"0":0.8623286825795636,"1":0.1376713174204369},"target_definition":"1 if G3 < 10, otherwise 0","prediction_stage":"After the second grading period","sample_source":"first supplied dataset row; G3 and academic_risk excluded"}`. The returned values come from the current model inference.

## Tests

The pytest suite exercises every endpoint, checks valid and invalid prediction payloads, compares analytics to the CSV, validates the held-out evaluation data, and checks confusion matrices, per-class metrics, and ROC coordinates/AUC against the exported metrics for all five models. With SHAP installed, prediction-explanation tests also verify three actual student rows, class-1 probability reconstruction, feature mapping, contribution directions, and explicit failure behavior. Install the development requirements before running it:

```bash
cd backend
source .venv/bin/activate
pip install -r requirements-dev.txt
pytest
pip check
```

No training or model replacement occurs in tests or during development startup.
