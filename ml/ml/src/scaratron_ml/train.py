import argparse
from pathlib import Path
from typing import get_args

import lightning.pytorch as L
import torch
from lightning.pytorch.callbacks import EarlyStopping, LearningRateMonitor, ModelCheckpoint
from lightning.pytorch.loggers import TensorBoardLogger
from lightning.pytorch.utilities.types import OptimizerLRSchedulerConfig
from torch import Tensor, nn
from torch.optim import AdamW
from torch.optim.lr_scheduler import CosineAnnealingLR
from torch.utils.data import DataLoader
from torchmetrics.classification import MulticlassF1Score
from torchvision.transforms.v2 import MixUp

from .data import load_image_splits, training_transform
from .models import ModelVariant, build_model, get_preprocessing_config

#   the layers of a resnet, anything that isnt in the dictionary will be frozen, in the training
PROFILES = {
    "full": {},
    "partial": {"layer3": 1e-4, "layer4": 1e-4, "fc": 1e-4},
    #   the fc layer gets a much higher learning rate because it is not pretrained like the rest
    "partial-diff": {"layer3": 1e-5, "layer4": 5e-5, "fc": 3e-4},
}


class ImageClassifier(L.LightningModule):
    def __init__(
        self,
        model: nn.Module,
        class_names: list[str],
        variant: ModelVariant,
        preprocessing: dict[str, object],
        epochs: int,
        rates: dict[str, float],
        label_smoothing: float = 0.05,
        mixup_alpha: float = 0.0,
    ) -> None:
        super().__init__()
        self.save_hyperparameters(ignore=["model"])

        self.model = model
        self.rates = rates

        # freezing the earlier layers
        for name, block in self.model.named_children():
            block.requires_grad_(name in self.rates)

        self.epochs = epochs

        self.loss_fn = nn.CrossEntropyLoss(
            label_smoothing=label_smoothing,
        )

        self.mixup = (
            MixUp(alpha=mixup_alpha, num_classes=len(class_names)) if mixup_alpha > 0 else None
        )

        self.train_f1 = MulticlassF1Score(
            num_classes=len(class_names),
            average="macro",
        )
        self.val_f1 = self.train_f1.clone()

    #   the running mean and var are not refreshed with grad so if want to freeze those as well, they need to be set into eval mode
    def on_train_epoch_start(self) -> None:
        for name, block in self.model.named_children():
            if name not in self.rates:
                block.eval()

    def forward(self, images: Tensor) -> Tensor:
        return self.model(images)

    def training_step(self, batch: tuple[Tensor, Tensor], batch_idx: int) -> Tensor:
        images, labels = batch

        if self.mixup is not None:
            images, labels = self.mixup(images, labels)

        logits = self(images)
        loss = self.loss_fn(logits, labels)

        if self.mixup is None:
            self.train_f1.update(logits.detach(), labels)
            self.log("train_macro_f1", self.train_f1, on_step=False, on_epoch=True)

        self.log("train_loss", loss, on_step=False, on_epoch=True)

        return loss

    def validation_step(self, batch: tuple[Tensor, Tensor], batch_idx: int) -> None:
        images, labels = batch
        logits = self(images)

        self.val_f1.update(logits, labels)

        self.log("val_loss", nn.functional.cross_entropy(logits, labels), on_epoch=True)
        self.log("val_macro_f1", self.val_f1, on_epoch=True, prog_bar=True)

    def configure_optimizers(self) -> OptimizerLRSchedulerConfig:
        optimizer = AdamW(
            [
                {"name": name, "params": self.model.get_submodule(name).parameters(), "lr": lr}
                for name, lr in self.rates.items()
            ],
            weight_decay=0.01,
        )

        scheduler = CosineAnnealingLR(
            optimizer,
            T_max=self.epochs,
            eta_min=1e-6,
        )

        return {
            "optimizer": optimizer,
            "lr_scheduler": scheduler,
        }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("data_dir", type=Path)
    parser.add_argument("--epochs", type=int, default=35)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--profile", choices=PROFILES, default="full")
    parser.add_argument("--mixup-alpha", type=float, default=0.0)
    parser.add_argument("--model", choices=get_args(ModelVariant), default="resnet18")
    args = parser.parse_args()

    L.seed_everything(42, workers=True)

    train_set, val_set = load_image_splits(args.data_dir)

    variant: ModelVariant = args.model

    model, preprocess = build_model(
        num_classes=len(train_set.classes),
        variant=variant,
        pretrained=True,
    )

    if args.profile == "full":
        rates = {name: 1e-4 for name, _ in model.named_children()}
    elif variant == "mobilenet_v3_large":
        parser.error("MobileNet currently supports only the full profile.")
    else:
        rates = PROFILES[args.profile]

    train_set.transform = training_transform(preprocess)
    val_set.transform = preprocess

    use_cuda = torch.cuda.is_available()

    train_loader = DataLoader(
        train_set,
        batch_size=args.batch_size,
        shuffle=True,
        num_workers=args.workers,
        persistent_workers=True,
        pin_memory=use_cuda,
    )

    val_loader = DataLoader(
        val_set,
        batch_size=args.batch_size,
        num_workers=args.workers,
        persistent_workers=True,
        pin_memory=use_cuda,
    )

    experiment = f"{variant}-{args.profile}"
    if args.mixup_alpha > 0:
        experiment += f"-mixup-{args.mixup_alpha}"

    logger = TensorBoardLogger(
        save_dir="runs",
        name=f"{args.data_dir.resolve().name}/{experiment}",
    )

    checkpoint = ModelCheckpoint(
        monitor="val_macro_f1",
        mode="max",
        save_top_k=1,
        save_last=True,
    )

    # after 7 epochs of not getting better validations, we stop
    early_stopping = EarlyStopping(
        monitor="val_macro_f1",
        mode="max",
        patience=7,
        min_delta=0.001,
    )

    trainer = L.Trainer(
        max_epochs=args.epochs,
        accelerator="auto",
        devices=1,
        precision="16-mixed" if use_cuda else "32-true",
        logger=logger,
        callbacks=[
            checkpoint,
            early_stopping,
            LearningRateMonitor(logging_interval="epoch"),
        ],
    )

    task = ImageClassifier(
        model=model,
        class_names=train_set.classes,
        variant=variant,
        preprocessing=get_preprocessing_config(preprocess),
        epochs=args.epochs,
        rates=rates,
        mixup_alpha=args.mixup_alpha,
    )

    trainer.fit(task, train_loader, val_loader)

    print(f"Best checkpoint: {checkpoint.best_model_path}")
    print(f"Best validation Macro F1: {checkpoint.best_model_score}")


if __name__ == "__main__":
    main()
