# ML Experiment Dashboard — Backend

FastAPI backend for the Machine Learning Experiment Dashboard. Integrates 32 pre-trained models (SVM, CNN, ResNet, VGG, LoRA) for inference and experiment metadata management.

## Quick Start

### Prerequisites

- Python 3.10+
- PyTorch 2.x with torchvision

### Installation

```bash
cd backend
pip install -r requirements.txt
```

### Configuration

Copy `.env.example` to `.env` and adjust as needed:

```bash
cp .env.example .env
```

Key settings in `.env`:
- `MODEL_DIR` — path to the exported models folder (default: `../model export validation`)
- `DEVICE` — `auto`, `cpu`, or `cuda`
- `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` — database connection (optional)

### Run the Server

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Or use the convenience script:
```bash
python -m app.main
```

The API is available at `http://localhost:8000/api/v1/`.

### Interactive Documentation

Visit these URLs when the server is running:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

## Project Structure

```
backend/
├── app/
│   ├── main.py                  # FastAPI application entry point
│   ├── config.py                # Settings via pydantic-settings
│   │
│   ├── api/
│   │   ├── routes/
│   │   │   ├── health.py        # GET /health
│   │   │   ├── experiments.py   # Experiment CRUD + comparison
│   │   │   ├── predictions.py   # Single & compare predictions
│   │   │   └── history.py       # Prediction history
│   │   └── dependencies.py      # Shared dependency injection
│   │
│   ├── services/
│   │   ├── model_registry.py    # Scan & discover 32 models
│   │   ├── model_loader.py      # Lazy loading with caching
│   │   ├── cache_manager.py     # In-memory model cache
│   │   ├── experiment_service.py # Metadata queries & filtering
│   │   └── prediction_service.py # Inference orchestration
│   │
│   ├── schemas/
│   │   ├── experiment.py        # Pydantic models for experiments
│   │   ├── prediction.py        # Pydantic models for predictions
│   │   └── response.py          # Generic API response wrapper
│   │
│   ├── preprocessing/           # Image preprocessing (copied from experiments)
│   │   ├── classical_features.py  # HOG, Histogram, LBP extraction
│   │   └── dl_transforms.py       # Resize→Crop→Normalize transforms
│   │
│   ├── architectures/           # Model architecture definitions
│   │   └── model_architectures.py  # CNN/ResNet/VGG/LoRA builders
│   │
│   └── database/
│       ├── supabase.py            # Supabase client setup
│       └── repositories/          # DB operations (optional)
│
├── tests/                       # Pytest test suite
├── .env                         # Environment configuration
├── .env.example                 # Template
├── requirements.txt             # Python dependencies
└── README.md                    # This file
```

## API Endpoints

### Health Check
```
GET /api/v1/health
```

### Experiments
```
GET  /api/v1/experiments                     # List all experiments
GET  /api/v1/experiments/{experiment_id}     # Get detail
POST /api/v1/experiments/compare             # Compare metrics
```

### Predictions
```
POST /api/v1/predict/{experiment_id}         # Single model prediction
POST /api/v1/predict/compare                 # Multi-model comparison
```

### History
```
GET    /api/v1/predictions/                   # List prediction history
GET    /api/v1/predictions/{prediction_id}    # Get detail
DELETE /api/v1/predictions/{prediction_id}    # Delete record
```

## Running Tests

```bash
# All tests
pytest

# Specific categories
pytest tests/test_model_registry.py   # Registry & cache
pytest tests/test_health.py           # Health endpoint
pytest tests/test_experiments.py      # Experiment API
pytest tests/test_history.py          # History API
pytest tests/test_prediction_comprehensive.py  # Real model inference
```

## Deployment Notes

- **Single worker recommended** during initial deployment (model cache is in-process memory).
- Models are loaded lazily on first request — no cold start penalty for listing experiments.
- Set `DEVICE=cuda` if GPU is available; defaults to auto-detection.
- Supabase integration is optional — backend works without it but prediction history won't persist.

## Troubleshooting

- **"Model file not found"**: Verify `MODEL_DIR` in `.env` points to the correct location relative to the `backend/` directory.
- **Slow startup**: First prediction of each model type triggers loading. Subsequent requests use the cached model.
- **CUDA errors**: Ensure PyTorch CUDA version matches your GPU driver. Fall back to CPU with `DEVICE=cpu`.
