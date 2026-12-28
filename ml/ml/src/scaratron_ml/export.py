import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import get_args

import onnx
import onnxruntime as ort  # type: ignore[import-untyped]
import torch
from torch import Tensor, nn

from .checkpoint import LoadedModel, load_checkpoint
from .models import ResNetVariant

INPUT_NAME = "images"
OUTPUT_NAME = "logits"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()

    parser.add_argument("checkpoint", type=Path)

    parser.add_argument(
        "--variant",
        choices=get_args(ResNetVariant),
        help="Required if the checkpoint does not specify the ResNet variant.",
    )

    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("../../artifacts/models/facial-expression"),
    )
    return parser.parse_args()


def make_example_input(crop_size: object) -> Tensor:
    if type(crop_size) is not int or crop_size <= 0:
        raise ValueError(f"Expected a positive integer crop_size, got {crop_size!r}.")

    generator = torch.Generator().manual_seed(42)
    return torch.randn((1, 3, crop_size, crop_size), generator=generator, dtype=torch.float32)


def export_onnx(model: nn.Module, model_path: Path, example_input: Tensor) -> None:
    torch.onnx.export(
        model,
        (example_input,),
        model_path,
        input_names=[INPUT_NAME],
        output_names=[OUTPUT_NAME],
        #   a fix opertaional set version so we can set it the same in the browser runtime
        opset_version=18,
        external_data=False,
    )


def validate_onnx(model: nn.Module, model_path: Path, example_input: Tensor) -> float:
    onnx.checker.check_model(str(model_path))
    session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])

    with torch.inference_mode():
        expected = model(example_input)

    (logits,) = session.run([OUTPUT_NAME], {INPUT_NAME: example_input.numpy()})

    actual = torch.from_numpy(logits)

    #   check if the the runtimes produce the same results, by absolute and relative tolerance
    torch.testing.assert_close(actual, expected, rtol=1e-4, atol=1e-4)
    return (actual - expected).abs().max().item()


def save_metadata(loaded: LoadedModel, metadata_path: Path, example_input: Tensor) -> None:
    metadata = {
        "task": "facial_expression",
        "architecture": loaded.variant,
        "class_names": loaded.class_names,
        "input": {
            "name": INPUT_NAME,
            "shape": list(example_input.shape),
            "dtype": "float32",
            "layout": "NCHW",
            "color_space": "RGB",
        },
        "preprocessing": {
            **loaded.preprocessing,
            "resize_mode": "shorter_side",
            "crop_mode": "center",
            "pixel_scale": 255,
        },
        "output": {
            "name": OUTPUT_NAME,
            "shape": [example_input.shape[0], len(loaded.class_names)],
            "type": "logits",
        },
    }
    metadata_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")


def main() -> None:
    args = parse_args()
    loaded = load_checkpoint(args.checkpoint, variant=args.variant)
    example_input = make_example_input(loaded.preprocessing["crop_size"])

    args.output_dir.mkdir(parents=True, exist_ok=True)
    model_path = args.output_dir / "model.onnx"
    metadata_path = args.output_dir / "metadata.json"

    with TemporaryDirectory(dir=args.output_dir) as temp_dir:
        temp_model = Path(temp_dir) / model_path.name
        temp_metadata = Path(temp_dir) / metadata_path.name

        export_onnx(loaded.model, temp_model, example_input)
        max_difference = validate_onnx(loaded.model, temp_model, example_input)
        save_metadata(loaded, temp_metadata, example_input)

        temp_model.replace(model_path)
        temp_metadata.replace(metadata_path)

    print(f"Architecture: {loaded.variant}")
    print(f"ONNX validation passed. Maximum absolute difference: {max_difference:.8f}")
    print(f"Model: {model_path.resolve()}")
    print(f"Metadata: {metadata_path.resolve()}")


if __name__ == "__main__":
    main()
