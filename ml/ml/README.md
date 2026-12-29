# Scaratron ML · From PyTorch to Chrome

I fine-tuned ImageNet models on five datasets to classify seven facial expressions.
The model I shipped is a **42.7 MiB ResNet18** that runs entirely in the browser.

## Inside [`scaratron_ml`](src/scaratron_ml/)

```mermaid
flowchart LR
    A["data.py<br/>Load and augment faces"] --> C["train.py<br/>PyTorch Lightning"]
    B["models.py<br/>ResNet or MobileNetV3"] --> C
    C -->|Best validation macro F1| D["checkpoint.py<br/>Restore model and labels"]
    D --> E["export.py<br/>Export and verify ONNX"]
```

I tested eye alignment in [`alignment.py`](src/scaratron_ml/alignment.py) and kept
square crops for the extension. At export, I check ONNX predictions against
PyTorch and save the class order and preprocessing settings in [`metadata.json`](../../artifacts/models/facial-expression/metadata.json).

## Datasets

- [MUTFER2024](https://doi.org/10.17632/vxtwysdsjw.2) · Tshibangu & Tapamo (2025), Mendeley Data, V2
- [V_Expression](https://doi.org/10.17632/9gr9cn3bbn.1) · Ma-thi (2025), Mendeley Data, V1
- [BookClub artistic makeup and occlusions face data](https://doi.org/10.17632/yfx9h649wz.3) · Selitskiy, Selitskaya & Koloeridi (2021), Mendeley Data, V3
- [Genuine and Fake Facial Emotion Dataset (GFFD-2025)](https://doi.org/10.17632/wmfd4p3z32.1) · Diya, Ferdos & Rahman (2025), Mendeley Data, V1
- [UIBAIFED · Artificial Intelligence Facial Expression Dataset](https://zenodo.org/records/15181380) · Zenodo
