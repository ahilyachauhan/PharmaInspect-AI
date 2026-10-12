from PIL import Image
import torch
from torchvision import transforms


# -----------------------------------------
# Configuration
# -----------------------------------------

IMAGE_SIZE = 128


# -----------------------------------------
# Preprocessing pipeline
# -----------------------------------------

transform = transforms.Compose([
    transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
    transforms.ToTensor()
])


# -----------------------------------------
# Preprocess image
# -----------------------------------------

def preprocess_image(image_path):
    """
    Load and preprocess an image for
    PharmaInspect Autoencoder inference.
    """

    image = Image.open(image_path).convert("RGB")

    tensor = transform(image)

    # Add batch dimension
    tensor = tensor.unsqueeze(0)

    return tensor