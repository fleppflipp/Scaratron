from pathlib import Path

from torchvision.datasets import ImageFolder


def load_image_splits(data_dir: Path) -> tuple[ImageFolder, ImageFolder]:
    train_set = ImageFolder(data_dir / "train")
    val_set = ImageFolder(data_dir / "val")

    if train_set.class_to_idx != val_set.class_to_idx:
        raise ValueError("Train and validation must use the same class folders.")

    return train_set, val_set
