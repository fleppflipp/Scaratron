from typing import Literal

from torch import nn
from torchvision.models import (
    ResNet18_Weights,
    ResNet50_Weights,
    ResNet152_Weights,
    resnet18,
    resnet50,
    resnet152,
)
from torchvision.models.resnet import ResNet
from torchvision.transforms._presets import ImageClassification

ResNetVariant = Literal["resnet18", "resnet50", "resnet152"]


def build_resnet(
    num_classes: int,
    *,
    variant: ResNetVariant = "resnet50",
    pretrained: bool = True,
) -> tuple[ResNet, ImageClassification]:
    weights: ResNet18_Weights | ResNet50_Weights | ResNet152_Weights

    match variant:
        case "resnet18":
            weights = ResNet18_Weights.IMAGENET1K_V1
            model = resnet18(weights=weights if pretrained else None)

        case "resnet50":
            weights = ResNet50_Weights.IMAGENET1K_V2
            model = resnet50(weights=weights if pretrained else None)

        case "resnet152":
            weights = ResNet152_Weights.IMAGENET1K_V2
            model = resnet152(weights=weights if pretrained else None)

        case _:
            raise ValueError(f"Unknown ResNet variant: {variant}")

    model.fc = nn.Linear(model.fc.in_features, num_classes)
    return model, weights.transforms()


def get_preprocessing_config(
    preprocess: ImageClassification,
) -> dict[str, object]:
    return {
        "resize_size": preprocess.resize_size[0],
        "crop_size": preprocess.crop_size[0],
        "mean": list(preprocess.mean),
        "std": list(preprocess.std),
        "interpolation": preprocess.interpolation.value,
        "antialias": preprocess.antialias,
    }
