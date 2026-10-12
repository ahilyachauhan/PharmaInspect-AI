import os
import torch
import torch.nn as nn
import numpy as np

from PIL import Image
from torchvision import transforms

import matplotlib.pyplot as plt


# --------------------------------------------------
# Configuration
# --------------------------------------------------

MODEL_PATH = "ml/models/pill_autoencoder.pth"

IMAGE_PATH = "data/mvtec/pill/test/crack/000.png"

OUTPUT_DIR = "results/heatmaps"

OUTPUT_PATH = os.path.join(
    OUTPUT_DIR,
    "crack_000_heatmap.png"
)

IMAGE_SIZE = 128

DEVICE = torch.device("cpu")


# --------------------------------------------------
# Autoencoder
# --------------------------------------------------

class Autoencoder(nn.Module):

    def __init__(self):
        super().__init__()

        self.encoder = nn.Sequential(

            nn.Conv2d(3, 32, 3, 2, 1),
            nn.ReLU(),

            nn.Conv2d(32, 64, 3, 2, 1),
            nn.ReLU(),

            nn.Conv2d(64, 128, 3, 2, 1),
            nn.ReLU(),

            nn.Conv2d(128, 256, 3, 2, 1),
            nn.ReLU()
        )

        self.decoder = nn.Sequential(

            nn.ConvTranspose2d(
                256, 128, 4, 2, 1
            ),
            nn.ReLU(),

            nn.ConvTranspose2d(
                128, 64, 4, 2, 1
            ),
            nn.ReLU(),

            nn.ConvTranspose2d(
                64, 32, 4, 2, 1
            ),
            nn.ReLU(),

            nn.ConvTranspose2d(
                32, 3, 4, 2, 1
            ),

            nn.Sigmoid()
        )


    def forward(self, x):

        encoded = self.encoder(x)

        decoded = self.decoder(encoded)

        return decoded


# --------------------------------------------------
# Load trained model
# --------------------------------------------------

model = Autoencoder().to(DEVICE)

model.load_state_dict(
    torch.load(
        MODEL_PATH,
        map_location=DEVICE
    )
)

model.eval()

print("Model loaded successfully.")


# --------------------------------------------------
# Load test image
# --------------------------------------------------

image = Image.open(
    IMAGE_PATH
).convert("RGB")

print("Image:", IMAGE_PATH)
print("Original size:", image.size)


# --------------------------------------------------
# Preprocess
# --------------------------------------------------

transform = transforms.Compose([
    transforms.Resize(
        (IMAGE_SIZE, IMAGE_SIZE)
    ),
    transforms.ToTensor()
])

input_tensor = transform(
    image
).unsqueeze(0)


# --------------------------------------------------
# Reconstruct image
# --------------------------------------------------

with torch.no_grad():

    reconstructed = model(
        input_tensor
    )


# --------------------------------------------------
# Calculate pixel-level difference
# --------------------------------------------------

difference = torch.abs(
    input_tensor - reconstructed
)

heatmap = difference.mean(
    dim=1
).squeeze(0).numpy()


# --------------------------------------------------
# Normalize heatmap
# --------------------------------------------------

heatmap = (
    heatmap - heatmap.min()
) / (
    heatmap.max() - heatmap.min() + 1e-8
)


# --------------------------------------------------
# Create output directory
# --------------------------------------------------

os.makedirs(
    OUTPUT_DIR,
    exist_ok=True
)


# --------------------------------------------------
# Create visualization
# --------------------------------------------------

plt.figure(figsize=(12, 4))


# Original
plt.subplot(1, 3, 1)

plt.imshow(
    image.resize(
        (IMAGE_SIZE, IMAGE_SIZE)
    )
)

plt.title("Original")

plt.axis("off")


# Reconstruction
plt.subplot(1, 3, 2)

plt.imshow(
    reconstructed.squeeze(0)
    .permute(1, 2, 0)
    .numpy()
)

plt.title("Reconstructed")

plt.axis("off")


# Anomaly heatmap
plt.subplot(1, 3, 3)

plt.imshow(
    image.resize(
        (IMAGE_SIZE, IMAGE_SIZE)
    )
)

plt.imshow(
    heatmap,
    alpha=0.6
)

plt.title("Anomaly Heatmap")

plt.axis("off")


plt.tight_layout()

plt.savefig(
    OUTPUT_PATH,
    dpi=150,
    bbox_inches="tight"
)

plt.close()


print("\nHeatmap generated successfully!")

print(
    "Saved to:",
    OUTPUT_PATH
)