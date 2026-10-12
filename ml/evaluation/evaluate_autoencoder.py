import os
import torch
import torch.nn as nn
from PIL import Image
from torchvision import transforms
from collections import defaultdict


MODEL_PATH = "ml/models/pill_autoencoder.pth"
TEST_DIR = "data/mvtec/pill/test"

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
            nn.ConvTranspose2d(256, 128, 4, 2, 1),
            nn.ReLU(),

            nn.ConvTranspose2d(128, 64, 4, 2, 1),
            nn.ReLU(),

            nn.ConvTranspose2d(64, 32, 4, 2, 1),
            nn.ReLU(),

            nn.ConvTranspose2d(32, 3, 4, 2, 1),
            nn.Sigmoid()
        )

    def forward(self, x):
        return self.decoder(self.encoder(x))


# --------------------------------------------------
# Load model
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
# Transform
# --------------------------------------------------

transform = transforms.Compose([
    transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
    transforms.ToTensor()
])


# --------------------------------------------------
# Calculate anomaly scores
# --------------------------------------------------

criterion = nn.MSELoss(reduction="mean")

scores_by_category = defaultdict(list)


for category in os.listdir(TEST_DIR):

    category_path = os.path.join(TEST_DIR, category)

    if not os.path.isdir(category_path):
        continue

    for filename in os.listdir(category_path):

        if not filename.lower().endswith(
            (".png", ".jpg", ".jpeg")
        ):
            continue

        image_path = os.path.join(
            category_path,
            filename
        )

        image = Image.open(image_path).convert("RGB")

        tensor = transform(image).unsqueeze(0)

        with torch.no_grad():

            reconstructed = model(tensor)

            error = criterion(
                reconstructed,
                tensor
            ).item()

        scores_by_category[category].append(error)


# --------------------------------------------------
# Print category statistics
# --------------------------------------------------

print("\nAnomaly Score Statistics")
print("=" * 75)

for category in sorted(scores_by_category):

    scores = scores_by_category[category]

    average = sum(scores) / len(scores)

    minimum = min(scores)
    maximum = max(scores)

    print(
        f"{category:20} "
        f"images={len(scores):3d}  "
        f"avg={average:.6f}  "
        f"min={minimum:.6f}  "
        f"max={maximum:.6f}"
    )


# --------------------------------------------------
# Normal vs anomalous comparison
# --------------------------------------------------

normal_scores = scores_by_category["good"]

anomalous_scores = []

for category, scores in scores_by_category.items():

    if category != "good":
        anomalous_scores.extend(scores)


normal_average = sum(normal_scores) / len(normal_scores)

anomaly_average = (
    sum(anomalous_scores) /
    len(anomalous_scores)
)


print("\n")
print("=" * 75)
print("NORMAL vs ANOMALOUS")
print("=" * 75)

print(
    f"Normal images average score:    "
    f"{normal_average:.6f}"
)

print(
    f"Anomalous images average score: "
    f"{anomaly_average:.6f}"
)


# --------------------------------------------------
# Threshold
# --------------------------------------------------

# Use the maximum normal reconstruction error
threshold = max(normal_scores)

print("\n")
print("=" * 75)
print("THRESHOLD")
print("=" * 75)

print(
    f"Threshold based on normal test images: "
    f"{threshold:.6f}"
)


# --------------------------------------------------
# Classification
# --------------------------------------------------

correct = 0
total = 0

true_positive = 0
true_negative = 0
false_positive = 0
false_negative = 0


for category, scores in scores_by_category.items():

    actual_anomaly = category != "good"

    for score in scores:

        predicted_anomaly = score > threshold

        total += 1

        if predicted_anomaly == actual_anomaly:
            correct += 1

        if actual_anomaly and predicted_anomaly:
            true_positive += 1

        elif not actual_anomaly and not predicted_anomaly:
            true_negative += 1

        elif not actual_anomaly and predicted_anomaly:
            false_positive += 1

        elif actual_anomaly and not predicted_anomaly:
            false_negative += 1


accuracy = correct / total

precision = (
    true_positive /
    (true_positive + false_positive)
    if (true_positive + false_positive) > 0
    else 0
)

recall = (
    true_positive /
    (true_positive + false_negative)
    if (true_positive + false_negative) > 0
    else 0
)

f1 = (
    2 * precision * recall /
    (precision + recall)
    if (precision + recall) > 0
    else 0
)


print("\n")
print("=" * 75)
print("MODEL PERFORMANCE")
print("=" * 75)

print(f"Accuracy:  {accuracy:.4f}")
print(f"Precision: {precision:.4f}")
print(f"Recall:    {recall:.4f}")
print(f"F1 Score:  {f1:.4f}")

print("\nConfusion counts:")
print("True Positive :", true_positive)
print("True Negative :", true_negative)
print("False Positive:", false_positive)
print("False Negative:", false_negative)

print("\nEvaluation completed.")