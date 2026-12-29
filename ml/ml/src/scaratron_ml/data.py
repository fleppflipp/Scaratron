import random
from pathlib import Path

from PIL import Image
from torch import nn
from torchvision import transforms
from torchvision.datasets import ImageFolder
from torchvision.transforms import InterpolationMode
from torchvision.transforms.v2 import GaussianNoise


def random_downscale(image: Image.Image) -> Image.Image:
    size = min(random.choice((64, 96, 128, 160)), min(image.size))
    return transforms.functional.resize(image, size)


def training_transform(preprocess: nn.Module) -> transforms.Compose:
    return transforms.Compose(
        [
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.RandomAffine(
                degrees=10,
                translate=(0.05, 0.05),
                scale=(0.95, 1.05),
                interpolation=InterpolationMode.BILINEAR,
            ),
            transforms.ColorJitter(
                brightness=0.2,
                contrast=0.2,
                saturation=0.1,
            ),
            transforms.RandomGrayscale(p=0.1),
            transforms.RandomApply([random_downscale], p=0.2),
            transforms.RandomApply([transforms.ToTensor(), GaussianNoise(sigma=0.03)], p=0.15),
            preprocess,
            transforms.RandomErasing(p=0.15, scale=(0.02, 0.1)),
        ]
    )


def load_image_splits(data_dir: Path) -> tuple[ImageFolder, ImageFolder]:
    train_set = ImageFolder(data_dir / "train")
    val_set = ImageFolder(data_dir / "val")

    if train_set.class_to_idx != val_set.class_to_idx:
        raise ValueError("Train and validation must use the same class folders.")

    return train_set, val_set
