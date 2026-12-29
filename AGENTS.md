# Project overview

Scaratron is a university deep learning project. We are building a Chrome
and Edge extension that uses webcam footage to detect eye state, head
rotation, and facial expressions and can trigger a configurable jump scare.

## Technical approach

- Use Python, uv, and PyTorch for model training.
- Initialize models with ImageNet-pretrained weights and fine-tune them to
  recognize eye state and seven facial expressions.
- Preprocessing may use a pretrained face detector or facial landmark model.
- Export models to ONNX and run inference locally in the browser.
- Build the extension with TypeScript and Manifest V3.
- Evaluate signals over time and combine conditions using simple AND/OR groups.
- Observed signals do not establish how the user actually feels, how tired
  they are, or how closely they are paying attention.

## Working rules

- Create, modify, delete, or refactor code only when the user explicitly
  requests it.
- Requests for planning, explanation, or investigation do not authorize
  writing code.
- A documentation request authorizes changes only to the requested documentation.
- Change dependencies, configuration, or development tools only when the user
  explicitly requests those changes for the current task.
- Run automatic fixes and formatters only as part of an authorized change.
  Use read-only mode for checks.
- Always follow DRY and SOLID principles.
- Avoid duplicated logic, components with too many responsibilities, and
  unnecessary abstractions.
- Keep data processing, training, evaluation, inference, and the extension's
  presentation logic separate.

## Reproducibility and data

- Manage dependencies with uv and keep `uv.lock` under version control.
- Record each experiment's configuration, random seed, and data split.
- Prevent leakage between training and test sets by keeping each person's
  data and each video's frames within a single split.
- Keep raw recordings, datasets, checkpoints, and secrets out of Git.
- The finished extension must process webcam footage locally.

## Project snapshot (2026-12-29)

- The working browser pipeline classifies seven facial expressions. Eye state,
  head rotation and configurable jump-scare rules remain project goals.
- Best webcam macro F1 so far is **50.28%** with ResNet18 on 103 detected faces.
  The checkpoint is `ml/ml/runs/combined-balanced/version_2/checkpoints/epoch=26-step=8640.ckpt`.
  The extension still bundles the older ResNet50 (21.73% webcam macro F1).
- The current experiment is two-eye alignment. The Python implementation and
  `poe align` exist. At review time `data/combined-aligned` contained only part
  of train, with no validation split or recorded training result yet.
- Keep code, comments and UI text in English. Explain changes in Hungarian
  when the user asks in Hungarian. Keep implementations small.

## Repository map

| Location | Purpose |
| --- | --- |
| `ml/ml/pyproject.toml`, `uv.lock` | Python 3.12+, uv environments, Poe tasks, Ruff and mypy |
| `ml/ml/src/scaratron_ml/` | `alignment.py` prepares images, `data.py` loads and augments them, `models.py` builds ResNets, `train.py` runs Lightning |
| Same Python package | `checkpoint.py` restores weights and preprocessing, `export.py` validates ONNX against PyTorch, `run.ipynb` supports manual inference |
| `ml/ml/runs/` | Local TensorBoard events, `hparams.yaml`, best and last checkpoints |
| `data/` | Local preparation scripts, datasets, webcam captures and reports. These may be absent from a fresh clone |
| `artifacts/models/facial-expression/` | Browser assets `model.onnx`, `metadata.json` and MediaPipe `face.tflite` |
| `extension/src/` | React and MUI side panel, monitoring, statistics and inference |

## Command reference

Run the following from **`ml/ml`**. Choose one backend when setting up the
environment. Use `--no-sync` for routine runs to preserve the installed CUDA build.
The development laptop has an RTX 4050. Check that Lightning reports CUDA in use.

```bash
uv sync --locked --extra cuda
# CPU alternative
uv sync --locked --extra cpu

uv run --no-sync poe check
uv run --no-sync tensorboard --logdir runs
```

`poe check` runs Ruff lint, Ruff format checking and mypy. TensorBoard normally
opens at `http://localhost:6006`. Monitor `val_macro_f1`, `val_loss`, training
metrics and learning rates. Use `poe fix` only for authorized code changes.

### Collect and align images

```bash
uv run --python 3.12 "../../data/data collection/collect.py" P04
uv run --no-sync poe align ../../data/combined-balanced ../../data/combined-aligned --originals ../../data/combined
uv run --no-sync poe align "../../data/data collection/captures" "../../data/data collection/aligned"
```

- Use a unique pseudonymous subject ID for each person. Select a different
  camera with `--camera 1`. Keys 1–7 save Angry, Disgusted, Fearful, Happy,
  Neutral, Sad and Surprised respectively. Q or Esc exits.
- Alignment requires a new or empty output directory. Check for an active
  run before retrying. Use a fresh destination if a previous run was interrupted.
  The command recursively reads JPGs and preserves relative paths.
- `--originals` uses the selected balanced files as the sample list and reads
  uncropped originals. `extra_faces.csv` resolves GFFD and UIBAIFED paths
  relative to the source directory's parent. Failed alignments retain the
  previous crop. With raw webcam input, failed detections are skipped.
- `--model` defaults to `../../artifacts/models/facial-expression/face.tflite`.
  MediaPipe supplies both eye points. OpenCV rotates, scales and translates
  to 384 × 384 with eye separation 36% and eye height 40% of the image.
  The browser currently uses a 1.3× square face crop without alignment.

### Train and compare

These are current CLI equivalents for the experiments. The last command is
the planned alignment comparison once both splits are complete.

```bash
uv run --no-sync poe train ../../data/combined-balanced --profile full --epochs 35 --batch-size 32 --workers 4
uv run --no-sync poe train ../../data/combined-balanced --profile partial-diff
uv run --no-sync poe train ../../data/combined-natural --profile full
uv run --no-sync poe train ../../data/combined-natural --profile partial
uv run --no-sync poe train ../../data/combined-natural --profile full --mixup-alpha 0.2
uv run --no-sync poe train ../../data/combined-real --profile full
uv run --no-sync poe train ../../data/combined-aligned --profile full --epochs 35 --batch-size 32 --workers 4
```

- Current defaults are ImageNet ResNet18, seed 42, 35 epochs, batch size 32,
  four persistent workers, CUDA mixed precision when available. Model selection
  is in `train.py`. There is no training `--variant` flag.
- AdamW, weight decay 0.01, cosine annealing to 1e-6, training label smoothing
  0.05 and plain validation cross-entropy. Early stopping monitors maximum
  validation macro F1 with patience 7 and minimum improvement 0.001.
- `full` trains all layers at 1e-4. `partial` trains layer3, layer4 and fc at
  1e-4. `partial-diff` uses 1e-5, 5e-5 and 3e-4 respectively. Frozen blocks stay
  in evaluation mode to preserve BatchNorm statistics.
- Train-only augmentation includes horizontal flips, small affine transforms,
  color jitter, grayscale (10%), downscaling (20%), Gaussian noise (15%) and
  random erasing (15%). MixUp is off by default. It disables training macro F1
  because labels are mixed. Validation uses deterministic preprocessing.
- New runs use `runs/<dataset>/<profile>[-mixup-<alpha>]/version_N/`.
  Older runs omit the profile. Checkpoint epoch numbers start at zero.
  Use the best `epoch=...ckpt` for evaluation. `last.ckpt` is the final state.

### Export and browser

Export the webcam leader to a separate candidate directory for comparison.
Omitting `--output-dir` replaces the browser model and metadata. Older
checkpoints without an architecture require an explicit `--variant`.

```bash
uv run --no-sync python -m scaratron_ml.export "runs/combined-balanced/version_2/checkpoints/epoch=26-step=8640.ckpt" --variant resnet18 --output-dir ../../artifacts/models/balanced-v2
```

The exporter compares PyTorch and ONNX logits on a generated input. Also
compare real image preprocessing before deployment. Keep model and metadata
together. Both use RGB float32 NCHW `[1, 3, 224, 224]` and seven logits.
The bundled ResNet50 resizes the shorter side to 232, Balanced v2 to 256.

Run these commands from **`extension`**.

```bash
npm run dev
npm run check
npm run build
npm run preview
```

Load `extension/dist` as an unpacked extension after building. The checks run
ESLint, TypeScript and Prettier in check mode. `background.ts` creates the
offscreen document. `offscreen.ts` and `monitoring/` keep the camera session
independent of the side panel, tied to the initiating browser window.
Closing the panel or navigating between videos should preserve monitoring.
Stop or closing the original window ends it. `inference/inference.worker.ts`
runs detection and inference. MediaPipe tries GPU then CPU, ONNX Runtime Web
tries WebGPU then WASM. `pages/`, `components/`, `hooks/` and `statistics/`
handle the side panel, permissions, controls and session summaries.

## Local datasets and split history

Counts below describe the current directories. Earlier runs with the same
dataset name may have used different files. The loader expects matching
`train/<class>` and `val/<class>` folders.

| Under `data/` | Train | Val | What changed |
| --- | ---: | ---: | --- |
| `combined` | 16,031 | 4,215 | MUTFER, V_Expression and BookClub before cropping. Also 1,404 test images |
| `combined-faces` | 13,885 | 1,667 | Single-face square crops. Also 1,403 test images |
| `combined-balanced` | 10,217 | 1,667 | BookClub cap plus GFFD and UIBAIFED in training only |
| `combined-natural` | 9,971 | 1,090 | BookClub restricted to NM sessions, excluding MK sessions |
| `combined-real` | 7,224 | 1,090 | Natural without synthetic UIBAIFED |
| `combined-aligned` | 10,217 expected | 1,667 expected | Same membership as balanced, two-eye alignment |

- `data/prepare_*.py` and CSV manifests document local preparation. Check paths
  before rerunning. Several raw sources moved under `data/Datasets/`.
  Rebuilding face crops can restore validation images deliberately left out.
- MUTFER exact duplicates were removed and conflicting labels isolated.
  The day split cannot guarantee person separation. BookClub validation
  subjects are S11 and S12, test subjects S10 and S19. V_Expression uses a
  subject split. GFFD lacks reliable subject IDs.
- The original 2,925 cropped validation images remain in `combined-faces-val-full`.
  MUTFER was reduced from 1,526 to 268 validation images to approximate its
  training share. See `combined-faces-validation-seed42.csv`.
- Balanced started at 5,858 training images with a fixed seed-42 cap of 25
  BookClub images per person and expression. It now contains 2,918 BookClub,
  2,233 MUTFER, 707 V_Expression, 1,612 GFFD and 2,747 UIBAIFED images.
  This selection is fixed across epochs. GFFD and UIBAIFED are CC BY 4.0.
  Preserve source attribution and check dataset terms before redistribution.

## Measured results

Validation is the maximum logged TensorBoard `val_macro_f1` for each run.
Validation splits changed, so compare those scores only on matching splits.
Webcam columns use the same 103 detected faces across all rows. All scores
are percentages. Run IDs are relative to `ml/ml/runs/`, with vN meaning
`version_N`. Rows use ResNet18 unless marked R50.

| Run | Best validation F1 | Webcam macro F1 | Webcam accuracy |
| --- | ---: | ---: | ---: |
| **combined-balanced v2** | 46.80 | **50.28** | **52.43** |
| combined-natural/full v0 | 54.61 | 48.99 | **52.43** |
| combined-balanced v0 | 45.04 | 46.38 | 48.54 |
| combined-balanced/partial-diff v0 | 41.79 | 44.07 | 48.54 |
| combined-real/full v0 | 52.03 | 42.72 | 46.60 |
| combined-natural/full-mixup-0.2 v0 | 52.16 | 41.86 | 47.57 |
| combined-natural/partial v0 | 50.58 | 41.67 | 44.66 |
| combined-faces v1 | 49.57 | 39.24 | 41.75 |
| combined-faces v0 (R50) | 50.27 | 34.29 | 34.95 |
| combined-faces v2 | 48.05 | 33.58 | 35.92 |
| MUTFER2024-smoke v0 (R50) | 16.00 | 23.19 | 24.27 |
| Extension ONNX (R50) | — | 21.73 | 25.24 |
| MUTFER2024-day-split v0 (R50) | 48.30 | 21.71 | 25.24 |

The webcam set has 108 captures from three people in varied lighting.
Five frames had multiple detections. The remaining 103 comprise 47 from P01,
39 from P02 and 17 from P03. Balanced v2 and Natural full each got 54 correct.
Balanced v2 had higher macro F1. Its recall counts were Happy 18/18,
Fearful 9/13, Sad 7/12, Surprised 5/12, Disgusted 4/10, Neutral 7/23 and
Angry 4/15. Freezing, MixUp and removing synthetic data did not improve
webcam macro F1 over the corresponding full runs in these trials.

### Balanced v2 confidence thresholds

Accept a prediction when the highest softmax score reaches the threshold.
Coverage is accepted frames divided by 103. Accuracy below uses accepted
frames only. High thresholds favor easy classes and leave very few samples.

| Threshold | Correct / accepted | Coverage | Accepted accuracy |
| ---: | ---: | ---: | ---: |
| 70% | 26/34 | 33.01% | 76.47% |
| 75% | 23/30 | 29.13% | 76.67% |
| 80% | 20/24 | 23.30% | 83.33% |
| 85% | 17/21 | 20.39% | 80.95% |
| 88% | 14/15 | 14.56% | 93.33% |
| 90% | 12/13 | 12.62% | 92.31% |

Local evidence is in `data/charts/`. Start with `webcam_report.pdf` or
`01_ranking.png`, `02_thresholds.png` and `03_balanced_v2.png`. See
`models.csv`, `per_class.csv`, `per_person.csv`, `balanced_v2_confusion.csv`
and `thresholds.csv` (70–90% in one-point steps). `crops.csv` maps captures
to crops. `predictions.csv` and `onnx.csv` contain per-image scores. The
comparison was run locally without a committed evaluation command.

## Next experiments in priority order

1. Verify aligned counts, fallback rate and sample crops across all classes.
   Keep the balanced split, seed, full profile and augmentation fixed.
2. Compare aligned and square-crop pipelines on matching webcam filenames.
   Report detection failures separately, including any newly skipped frames.
   Review per-person and per-class results, especially Angry and Neutral.
3. Keep the current webcam set for model selection. Collect a fresh holdout
   with unseen people and sessions before claiming generalization. Record
   lighting conditions and measure false triggers on continuous video.
4. Validate the selected ONNX candidate against real PyTorch inputs and
   matching browser preprocessing. Implement browser alignment if it helps.
   Evaluate class-specific thresholds and temporal smoothing before triggers.
5. If errors persist, audit labels and source imbalance, try subject-aware
   sampling or staged unfreezing, then compare a lighter backbone or
   attention-based expression model. Eye-state prediction needs separate
   labels and a second output head.
