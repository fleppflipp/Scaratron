# Project overview

Scaratron is a university deep learning project. We are building a Chrome
and Edge extension that uses webcam footage to detect eye state, head
rotation, and facial expressions and can trigger a configurable jump scare.

## Technical approach

- Use Python, uv, and PyTorch for model training.
- Train models from scratch to recognize eye state and seven facial expressions.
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
