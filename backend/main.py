from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

import os
import uuid

from ml.inference.predict import predict_anomaly


# ============================================================
# APPLICATION
# ============================================================

app = FastAPI(
    title="PharmaInspect AI",
    description="AI-powered visual inspection and quality intelligence platform",
    version="1.0.0"
)


# ============================================================
# CORS
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# PROJECT PATHS
# ============================================================

PROJECT_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..")
)

UPLOAD_DIRECTORY = os.path.join(
    PROJECT_ROOT,
    "data",
    "raw"
)

RESULT_DIRECTORY = os.path.join(
    PROJECT_ROOT,
    "ml",
    "results"
)

os.makedirs(UPLOAD_DIRECTORY, exist_ok=True)
os.makedirs(RESULT_DIRECTORY, exist_ok=True)


# ============================================================
# HOME
# ============================================================

@app.get("/")
def home():

    return {
        "project": "PharmaInspect AI",
        "status": "running",
        "model": "pill_autoencoder"
    }


# ============================================================
# HEALTH CHECK
# ============================================================

@app.get("/health")
def health_check():

    return {
        "status": "healthy",
        "model": "pill_autoencoder",
        "model_status": "loaded"
    }


# ============================================================
# AI INSPECTION
# ============================================================

@app.post("/inspect/upload")
async def upload_inspection_image(
    file: UploadFile = File(...)
):

    # --------------------------------------------------------
    # Validate image
    # --------------------------------------------------------

    allowed_types = {
        "image/jpeg",
        "image/jpg",
        "image/png"
    }

    if file.content_type not in allowed_types:

        return {
            "success": False,
            "error": "Only JPG, JPEG and PNG images are supported."
        }


    # --------------------------------------------------------
    # Create inspection ID
    # --------------------------------------------------------

    inspection_id = (
        f"INS-{uuid.uuid4().hex[:8].upper()}"
    )


    # --------------------------------------------------------
    # Create stored filename
    # --------------------------------------------------------

    extension = os.path.splitext(
        file.filename
    )[1].lower()

    stored_filename = (
        f"{inspection_id}{extension}"
    )

    file_path = os.path.join(
        UPLOAD_DIRECTORY,
        stored_filename
    )


    # --------------------------------------------------------
    # Save uploaded image
    # --------------------------------------------------------

    contents = await file.read()

    with open(
        file_path,
        "wb"
    ) as buffer:

        buffer.write(contents)


    # --------------------------------------------------------
    # RUN TRAINED AUTOENCODER
    # --------------------------------------------------------

    try:

        prediction = predict_anomaly(
            file_path
        )

    except Exception as error:

        return {
            "success": False,
            "inspection_id": inspection_id,
            "error": str(error)
        }


    # --------------------------------------------------------
    # Extract prediction result
    # --------------------------------------------------------

    heatmap_path = prediction.get(
        "heatmap_path"
    )

    heatmap_filename = None

    if heatmap_path:

        heatmap_filename = os.path.basename(
            heatmap_path
        )

    overlay_path = prediction.get(
        "overlay_path"
    )

    overlay_filename = None

    if overlay_path:

        overlay_filename = os.path.basename(
            overlay_path
        )


    # --------------------------------------------------------
    # Final API response
    # --------------------------------------------------------

    return {

        "success": True,

        "inspection_id": inspection_id,

        "original_filename": file.filename,

        "stored_filename": stored_filename,

        "file_size": len(contents),

        "content_type": file.content_type,

        "status": "INSPECTION_COMPLETED",

        # AI result
        "prediction": prediction.get(
            "prediction"
        ),

        "severity": prediction.get(
            "severity"
        ),

        "anomaly_score": prediction.get(
            "anomaly_score"
        ),

        "threshold": prediction.get(
            "threshold"
        ),

        # Heatmap
        "heatmap": heatmap_filename,

        "overlay": overlay_filename
    }


# ============================================================
# HEATMAP
# ============================================================

@app.get("/inspect/heatmap/{filename}")
def get_heatmap(filename: str):

    heatmap_path = os.path.join(
        RESULT_DIRECTORY,
        filename
    )

    if not os.path.exists(heatmap_path):

        return {
            "success": False,
            "error": "Heatmap not found."
        }

    return FileResponse(
        heatmap_path,
        media_type="image/png"
    )