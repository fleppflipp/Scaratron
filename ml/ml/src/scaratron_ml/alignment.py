import argparse
import csv
from math import atan2, degrees, hypot
from pathlib import Path
from shutil import copyfile

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python.vision.face_detector import FaceDetector, FaceDetectorOptions
from PIL import Image, ImageOps

IMAGE_SIZE = 384
#   the ditance between the two eyes is 36% of the image width
EYE_DISTANCE_RATIO = 0.36
#   the eyes are on the 40% mark
EYE_HEIGHT_RATIO = 0.40


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()

    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--originals", type=Path)
    parser.add_argument(
        "--model",
        type=Path,
        default=Path("../../artifacts/models/facial-expression/face.tflite"),
    )

    return parser.parse_args()


def create_detector(model: Path) -> FaceDetector:
    options = FaceDetectorOptions(
        base_options=mp.tasks.BaseOptions(
            model_asset_buffer=model.read_bytes(),
        ),
    )

    return FaceDetector.create_from_options(options)


def align_face(
    image: Image.Image,
    detector: FaceDetector,
) -> Image.Image | None:
    pixels = np.asarray(image)
    frame = mp.Image(image_format=mp.ImageFormat.SRGB, data=pixels)

    detections = detector.detect(frame).detections

    if len(detections) != 1:
        return None

    eyes = detections[0].keypoints[:2]
    left_eye, right_eye = sorted(eyes, key=lambda eye: eye.x)

    # returning from normalized values
    left_x = left_eye.x * image.width
    left_y = left_eye.y * image.height
    right_x = right_eye.x * image.width
    right_y = right_eye.y * image.height

    dx = right_x - left_x
    dy = right_y - left_y
    #   sitance
    eye_distance = hypot(dx, dy)

    if eye_distance < 1:
        return None

    eye_center = (
        (left_x + right_x) / 2,
        (left_y + right_y) / 2,
    )

    # the arctan of the difference between the vertical and horizontal is the degree of the head tilt
    angle = degrees(atan2(dy, dx))
    scale = IMAGE_SIZE * EYE_DISTANCE_RATIO / eye_distance
    # the rotation is around eye center, by angle and will be scaled by scale
    matrix = cv2.getRotationMatrix2D(eye_center, angle, scale)

    # this adds the translation so the eye center will be in the propper position
    matrix[0, 2] += IMAGE_SIZE / 2 - eye_center[0]
    matrix[1, 2] += IMAGE_SIZE * EYE_HEIGHT_RATIO - eye_center[1]

    aligned = cv2.warpAffine(
        pixels,
        matrix,
        (IMAGE_SIZE, IMAGE_SIZE),
        # if the border remains emppty the avrage gets copied there
        borderMode=cv2.BORDER_REPLICATE,
    )

    return Image.fromarray(aligned)


def load_extra_sources(source: Path) -> dict[Path, Path]:
    manifest = source / "extra_faces.csv"

    if not manifest.exists():
        return {}

    with manifest.open(encoding="utf-8-sig") as file:
        return {
            Path(row["target"]): source.parent / row["path"]
            for row in csv.DictReader(file)
            if row["status"] == "included"
        }


def process_dataset(
    source: Path,
    output: Path,
    originals: Path,
    detector: FaceDetector,
) -> None:
    extra_sources = load_extra_sources(source)
    paths = sorted(source.rglob("*.jpg"))
    fallback_count = 0

    for index, path in enumerate(paths, start=1):
        relative = path.relative_to(source)
        original = extra_sources.get(relative, originals / relative)
        target = output / relative

        with Image.open(original) as image:
            rgb_image = ImageOps.exif_transpose(image).convert("RGB")
            face = align_face(rgb_image, detector)

        target.parent.mkdir(parents=True, exist_ok=True)

        if face is None:
            fallback_count += 1

            if originals != source:
                copyfile(path, target)
        else:
            face.save(target, quality=95)

        if index % 300 == 0:
            print(f"Processed {index}/{len(paths)} images")

    print(f"Total images: {len(paths)}")
    print(f"Aligned images: {len(paths) - fallback_count}")
    print(f"Alignment failures: {fallback_count}")


def main() -> None:
    args = parse_args()

    source = args.source.resolve()
    output = args.output.resolve()
    originals = (args.originals or source).resolve()

    if not source.is_dir():
        raise FileNotFoundError(source)

    if not originals.is_dir():
        raise FileNotFoundError(originals)

    if output.is_relative_to(source) or output.is_relative_to(originals):
        raise ValueError("Output must be separate from the input directories.")

    if output.exists() and any(output.iterdir()):
        raise ValueError("Output directory must be empty.")

    with create_detector(args.model) as detector:
        process_dataset(source, output, originals, detector)


if __name__ == "__main__":
    main()
