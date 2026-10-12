import os

import torch
import torch.nn as nn

from torch.utils.data import DataLoader
from torchvision import transforms
from torchvision.datasets import ImageFolder


# ============================================================
# Configuration
# ============================================================

PROJECT_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..")
)

DATA_DIR = os.path.join(
    PROJECT_ROOT,
    "data",
    "mvtec",
    "pill",
    "train"
)

MODEL_DIR = os.path.join(
    PROJECT_ROOT,
    "ml",
    "models"
)

MODEL_PATH = os.path.join(
    MODEL_DIR,
    "pill_autoencoder.pth"
)

IMAGE_SIZE = 128
BATCH_SIZE = 8
EPOCHS = 20
LEARNING_RATE = 0.001


# ============================================================
# Device
# ============================================================

device = torch.device("cpu")

print("=" * 60)
print("PharmaInspect AI - Autoencoder Training")
print("=" * 60)

print("Device:", device)
print("Dataset:", DATA_DIR)
print("Model:", MODEL_PATH)


# ============================================================
# Image Preprocessing
# ============================================================

transform = transforms.Compose([
    transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
    transforms.ToTensor()
])


# ============================================================
# Dataset
# ============================================================

if not os.path.exists(DATA_DIR):
    raise FileNotFoundError(
        f"Training dataset not found:\n{DATA_DIR}"
    )

dataset = ImageFolder(
    root=DATA_DIR,
    transform=transform
)

print("\nTraining images:", len(dataset))
print("Classes:", dataset.classes)


# ============================================================
# Safety Check
# ============================================================

if dataset.classes != ["good"]:
    raise ValueError(
        f"Expected only the 'good' class for training, "
        f"but found: {dataset.classes}"
    )


# ============================================================
# DataLoader
# ============================================================

dataloader = DataLoader(
    dataset,
    batch_size=BATCH_SIZE,
    shuffle=True,
    num_workers=0
)


# ============================================================
# Convolutional Autoencoder
# ============================================================

class Autoencoder(nn.Module):

    def __init__(self):
        super().__init__()

        # ----------------------------------------------------
        # Encoder
        # ----------------------------------------------------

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

        # ----------------------------------------------------
        # Decoder
        # ----------------------------------------------------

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
# Create Model
# ============================================================

model = Autoencoder().to(device)

criterion = nn.MSELoss()

optimizer = torch.optim.Adam(
    model.parameters(),
    lr=LEARNING_RATE
)


# ============================================================
# Training
# ============================================================

print("\nStarting training...\n")

for epoch in range(EPOCHS):

    model.train()

    total_loss = 0.0

    for images, _ in dataloader:

        images = images.to(device)

        # Forward pass
        reconstructed = model(images)

        # Reconstruction loss
        loss = criterion(
            reconstructed,
            images
        )

        # Backpropagation
        optimizer.zero_grad()

        loss.backward()

        optimizer.step()

        total_loss += loss.item()

    average_loss = total_loss / len(dataloader)

    print(
        f"Epoch [{epoch + 1:02d}/{EPOCHS}] "
        f"Loss: {average_loss:.6f}"
    )


# ============================================================
# Save Trained Model
# ============================================================

os.makedirs(
    MODEL_DIR,
    exist_ok=True
)

torch.save(
    model.state_dict(),
    MODEL_PATH
)


# ============================================================
# Finished
# ============================================================

print("\n" + "=" * 60)
print("Training completed successfully!")
print("=" * 60)

print("Model saved to:")
print(MODEL_PATH)