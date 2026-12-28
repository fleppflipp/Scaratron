from dataclasses import dataclass
from pathlib import Path

import torch
from torch import nn
from torchvision.models.resnet import ResNet

from .models import ResNetVariant, build_resnet, get_preprocessing_config


@dataclass
class LoadedModel:
    model: ResNet
    class_names: list[str]
    variant: ResNetVariant
    preprocess: nn.Module
    preprocessing: dict[str, object]


def _resolve_variant(
    saved: ResNetVariant | None, requested: ResNetVariant | None
) -> ResNetVariant:
    if saved and requested and saved != requested:
        raise ValueError(f"Checkpoint uses {saved}, but {requested} was requested.")
    if (selected := saved or requested) is None:
        raise ValueError("Checkpoint lacks a ResNet variant; provide it explicitly.")
    return selected


def load_checkpoint(
    path: Path,
    *,
    variant: ResNetVariant | None = None,
) -> LoadedModel:
    checkpoint = torch.load(path, map_location="cpu", weights_only=True)
    hparams = checkpoint["hyper_parameters"]
    class_names = hparams["class_names"]

    selected_variant = _resolve_variant(hparams.get("variant"), variant)
    
    model, preprocess = build_resnet(
        num_classes=len(class_names),
        variant=selected_variant,
        pretrained=False,
    )

    preprocessing = get_preprocessing_config(preprocess)
    if (saved_prep := hparams.get("preprocessing")) is not None and saved_prep != preprocessing:
        raise ValueError("The saved preprocessing differs from the current configuration.")

    state_dict = {k.removeprefix("model."): v for k, v in checkpoint["state_dict"].items()}
    model.load_state_dict(state_dict, strict=True)
    model.eval()

    return LoadedModel(
        model=model,
        class_names=class_names,
        variant=selected_variant,
        preprocess=preprocess,
        preprocessing=preprocessing,
    )
