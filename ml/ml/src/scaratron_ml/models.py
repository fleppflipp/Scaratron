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


def build_resnet(
    num_classes: int,
    *,
    variant: Literal["resnet18", "resnet50", "resnet152"] = "resnet50",
) -> tuple[ResNet, nn.Module]:
    weights: ResNet18_Weights | ResNet50_Weights | ResNet152_Weights

    match variant:
        case "resnet18":
            weights = ResNet18_Weights.IMAGENET1K_V1
            model = resnet18(weights=weights)
        case "resnet50":
            weights = ResNet50_Weights.IMAGENET1K_V2
            model = resnet50(weights=weights)
        case "resnet152":
            weights = ResNet152_Weights.IMAGENET1K_V2
            model = resnet152(weights=weights)
        case _:
            raise ValueError(f"Unknown ResNet variant: {variant}")

    model.fc = nn.Linear(model.fc.in_features, num_classes)
    return model, weights.transforms()
