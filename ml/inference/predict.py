import os
import cv2
import numpy as np
from PIL import Image

import torch
import torch.nn as nn
from torchvision import transforms


# ============================================================
# Configuration
# ============================================================

IMAGE_SIZE = 128

PROJECT_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..")
)

MODEL_PATH = os.path.join(
    PROJECT_ROOT,
    "ml",
    "models",
    "pill_autoencoder.pth"
)

RESULTS_DIR = os.path.join(
    PROJECT_ROOT,
    "ml",
    "results"
)

DEVICE = torch.device("cpu")


# ============================================================
# Image Preprocessing
# ============================================================

transform = transforms.Compose([
    transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
    transforms.ToTensor()
])


# ============================================================
# Autoencoder
# ============================================================

class Autoencoder(nn.Module):

    def __init__(self):
        super().__init__()

        # Encoder
        self.encoder = nn.Sequential(

            nn.Conv2d(
                3,
                32,
                kernel_size=3,
                stride=2,
                padding=1
            ),
            nn.ReLU(),

            nn.Conv2d(
                32,
                64,
                kernel_size=3,
                stride=2,
                padding=1
            ),
            nn.ReLU(),

            nn.Conv2d(
                64,
                128,
                kernel_size=3,
                stride=2,
                padding=1
            ),
            nn.ReLU(),

            nn.Conv2d(
                128,
                256,
                kernel_size=3,
                stride=2,
                padding=1
            ),
            nn.ReLU()
        )

        # Decoder
        self.decoder = nn.Sequential(

            nn.ConvTranspose2d(
                256,
                128,
                kernel_size=4,
                stride=2,
                padding=1
            ),
            nn.ReLU(),

            nn.ConvTranspose2d(
                128,
                64,
                kernel_size=4,
                stride=2,
                padding=1
            ),
            nn.ReLU(),

            nn.ConvTranspose2d(
                64,
                32,
                kernel_size=4,
                stride=2,
                padding=1
            ),
            nn.ReLU(),

            nn.ConvTranspose2d(
                32,
                3,
                kernel_size=4,
                stride=2,
                padding=1
            ),
            nn.Sigmoid()
        )

    def forward(self, x):

        encoded = self.encoder(x)

        decoded = self.decoder(encoded)

        return decoded


# ============================================================
# Load Trained Model
# ============================================================

def load_model():

    if not os.path.exists(MODEL_PATH):
        raise FileNotFoundError(
            f"Trained model not found:\n{MODEL_PATH}"
        )

    model = Autoencoder().to(DEVICE)

    model.load_state_dict(
        torch.load(
            MODEL_PATH,
            map_location=DEVICE
        )
    )

    model.eval()

    return model


# ============================================================
# Anomaly Prediction
# ============================================================

def predict_anomaly(image_path):

    if not os.path.exists(image_path):
        raise FileNotFoundError(
            f"Image not found:\n{image_path}"
        )

    # Load model
    model = load_model()

    # Load original image
    original_image = Image.open(
        image_path
    ).convert("RGB")

    # Preprocess image
    image_tensor = transform(
        original_image
    ).unsqueeze(0).to(DEVICE)

    # Run inference
    with torch.no_grad():

        reconstructed = model(
            image_tensor
        )

    # --------------------------------------------------------
    # Reconstruction error
    # --------------------------------------------------------

    error_map = torch.mean(
        (image_tensor - reconstructed) ** 2,
        dim=1
    )

    anomaly_score = error_map.mean().item()

    # --------------------------------------------------------
    # Create heatmap
    # --------------------------------------------------------

    heatmap = error_map.squeeze().cpu().numpy()

    # Smooth single-pixel noise so defect regions stand out
    heatmap = cv2.GaussianBlur(
        heatmap,
        (0, 0),
        sigmaX=2
    )

    # Percentile scaling: one hot pixel must not wash out
    # the rest of the map (plain min-max did exactly that)
    heatmap_low = np.percentile(heatmap, 1)
    heatmap_high = np.percentile(heatmap, 99.5)

    if heatmap_high > heatmap_low:

        heatmap = np.clip(
            (heatmap - heatmap_low)
            / (heatmap_high - heatmap_low),
            0,
            1
        )

    else:

        heatmap = np.zeros_like(
            heatmap
        )

    heatmap_uint8 = (
        heatmap * 255
    ).astype(np.uint8)

    # Resize heatmap to original image size
    heatmap_uint8 = cv2.resize(
        heatmap_uint8,
        original_image.size,
        interpolation=cv2.INTER_CUBIC
    )

    # --------------------------------------------------------
    # Create colored heatmap and overlay
    # --------------------------------------------------------

    colored_heatmap = cv2.cvtColor(
        cv2.applyColorMap(
            heatmap_uint8,
            cv2.COLORMAP_JET
        ),
        cv2.COLOR_BGR2RGB
    )

    overlay = cv2.addWeighted(
        np.array(original_image),
        0.55,
        colored_heatmap,
        0.45,
        0
    )

    # --------------------------------------------------------
    # Save heatmap and overlay
    # --------------------------------------------------------

    os.makedirs(
        RESULTS_DIR,
        exist_ok=True
    )

    image_name = os.path.splitext(
        os.path.basename(image_path)
    )[0]

    heatmap_path = os.path.join(
        RESULTS_DIR,
        f"{image_name}_heatmap.png"
    )

    overlay_path = os.path.join(
        RESULTS_DIR,
        f"{image_name}_overlay.png"
    )

    Image.fromarray(colored_heatmap).save(
        heatmap_path
    )

    Image.fromarray(overlay).save(
        overlay_path
    )

    # --------------------------------------------------------
    # Temporary threshold
    # --------------------------------------------------------

    threshold = 0.005

    if anomaly_score >= threshold:

        prediction = "ANOMALOUS"
        severity = "HIGH"

    else:

        prediction = "NORMAL"
        severity = "LOW"

    # --------------------------------------------------------
    # Return result
    # --------------------------------------------------------

    return {
        "anomaly_score": round(
            anomaly_score,
            6
        ),
        "threshold": threshold,
        "prediction": prediction,
        "severity": severity,
        "heatmap_path": heatmap_path,
        "overlay_path": overlay_path
    }


# ============================================================
# Direct Test
# ============================================================

if __name__ == "__main__":

    test_folder = os.path.join(
        PROJECT_ROOT,
        "data",
        "mvtec",
        "pill",
        "test"
    )

    # Find the first available test image
    test_image = None

    for root, _, files in os.walk(test_folder):

        for filename in files:

            if filename.lower().endswith(
                (".png", ".jpg", ".jpeg")
            ):

                test_image = os.path.join(
                    root,
                    filename
                )

                break

        if test_image:
            break

    if test_image is None:

        raise FileNotFoundError(
            f"No test image found in:\n{test_folder}"
        )

    print("=" * 60)
    print("PharmaInspect AI - Model Inference Test")
    print("=" * 60)

    print("\nModel:")
    print(MODEL_PATH)

    print("\nTest image:")
    print(test_image)

    result = predict_anomaly(
        test_image
    )

    print("\nPrediction Result:")
    print("-" * 60)

    print(
        "Anomaly Score:",
        result["anomaly_score"]
    )

    print(
        "Threshold:",
        result["threshold"]
    )

    print(
        "Prediction:",
        result["prediction"]
    )

    print(
        "Severity:",
        result["severity"]
    )

    print(
        "Heatmap:",
        result["heatmap_path"]
    )

    print("\nInference completed successfully.")