from typing import Literal

from torch import nn
from torchvision.models import (
    MobileNet_V3_Large_Weights,
    ResNet18_Weights,
    ResNet50_Weights,
    ResNet152_Weights,
    mobilenet_v3_large,
    resnet18,
    resnet50,
    resnet152,
)
from torchvision.transforms._presets import ImageClassification

ModelVariant = Literal["resnet18", "resnet50", "resnet152", "mobilenet_v3_large"]


def build_model(
    num_classes: int,
    *,
    variant: ModelVariant = "resnet18",
    pretrained: bool = True,
) -> tuple[nn.Module, ImageClassification]:
    if variant == "mobilenet_v3_large":
        mobile_weights = MobileNet_V3_Large_Weights.IMAGENET1K_V2
        mobile = mobilenet_v3_large(weights=mobile_weights if pretrained else None)

        mobile.classifier[-1] = nn.Linear(
            mobile.classifier[-1].in_features,
            num_classes,
        )

        return mobile, mobile_weights.transforms()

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
            raise ValueError(f"Unknown model variant: {variant}")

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
