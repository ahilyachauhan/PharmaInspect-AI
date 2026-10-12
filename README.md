# PharmaInspect AI

AI visual inspection for pharmaceutical quality control. A convolutional autoencoder trained on defect-free pills (MVTec AD `pill`) reconstructs each uploaded image; the reconstruction error gives an anomaly score and a heatmap that localizes suspected defects.

- **Backend** — FastAPI (`backend/main.py`) serving inference from `ml/inference/predict.py`
- **Frontend** — Next.js dashboard (`frontend/`) with original / overlay / heatmap / compare views
- **Model** — `ml/models/pill_autoencoder.pth` (128×128 RGB autoencoder)

## Run locally

Backend (Python 3.11), from the repo root:

```bash
python -m venv venv
venv\Scripts\activate            # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --host 127.0.0.1 --port 8001
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. The frontend calls the backend at `http://127.0.0.1:8001`; override with `NEXT_PUBLIC_API_URL`. The backend allows CORS from ports 3000 and 3001.

## Dataset

The MVTec AD dataset is not included. Download it from https://www.mvtec.com/company/research/datasets/mvtec-ad and extract the `pill` category to `data/mvtec/pill/` to retrain (`ml/training/train_autoencoder.py`) or evaluate.

## Known limitations

The decision threshold in `ml/inference/predict.py` (`0.005`) is a placeholder and is far above the scores observed on defective test images, so most defects are currently classified as NORMAL. Heatmap colors are scaled per image and show relative reconstruction error, not defect probability.
