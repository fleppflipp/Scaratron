import argparse
from pathlib import Path

import lightning.pytorch as L
from lightning.pytorch.callbacks import ModelCheckpoint
from lightning.pytorch.loggers import TensorBoardLogger
from torch import Tensor, nn
from torch.optim import AdamW
from torch.utils.data import DataLoader
from torchmetrics.classification import MulticlassF1Score

from .data import load_image_splits
from .models import (
    ResNetVariant,
    build_resnet,
    get_preprocessing_config,
)

class ImageClassifier(L.LightningModule):
    def __init__(
        self,
        model: nn.Module,
        class_names: list[str],
        variant: ResNetVariant,
        preprocessing: dict[str, object],
        lr: float = 1e-4,
    ) -> None:
        super().__init__()
        self.save_hyperparameters(ignore=["model"])
        self.model = model
        self.lr = lr
        self.loss_fn = nn.CrossEntropyLoss()

        self.val_f1 = MulticlassF1Score(
            num_classes=len(class_names),
            average="macro",
        )

    def forward(self, images: Tensor) -> Tensor:
        return self.model(images)

    def training_step(self, batch: tuple[Tensor, Tensor], batch_idx: int) -> Tensor:
        images, labels = batch
        loss = self.loss_fn(self(images), labels)
        self.log("train_loss", loss, on_step=False, on_epoch=True)
        return loss

    def validation_step(self, batch: tuple[Tensor, Tensor], batch_idx: int) -> None:
        images, labels = batch
        logits = self(images)
        self.val_f1.update(logits, labels)
        self.log("val_loss", self.loss_fn(logits, labels), on_epoch=True)
        self.log("val_macro_f1", self.val_f1, on_epoch=True, prog_bar=True)

    def configure_optimizers(self) -> AdamW:
        return AdamW(self.parameters(), lr=self.lr)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("data_dir", type=Path)
    parser.add_argument("--epochs", type=int, default=10)
    parser.add_argument("--batch-size", type=int, default=16)
    args = parser.parse_args()

    L.seed_everything(42, workers=True)
    train_set, val_set = load_image_splits(args.data_dir)
    variant: ResNetVariant = "resnet50"
    model, preprocess = build_resnet(
        num_classes=len(train_set.classes),
        variant=variant,
    )
    train_set.transform = preprocess
    val_set.transform = preprocess

    train_loader = DataLoader(train_set, batch_size=args.batch_size, shuffle=True)
    val_loader = DataLoader(val_set, batch_size=args.batch_size)

    logger = TensorBoardLogger(save_dir="runs", name=args.data_dir.resolve().name)
    checkpoint = ModelCheckpoint(
        monitor="val_macro_f1",
        mode="max",
        save_top_k=1,
        save_last=True,
    )
    trainer = L.Trainer(
        max_epochs=args.epochs,
        accelerator="auto",
        devices=1,
        logger=logger,
        callbacks=[checkpoint],
    )
    task = ImageClassifier(
        model=model,
        class_names=train_set.classes,
        variant=variant,
        preprocessing=get_preprocessing_config(preprocess),
    )
    trainer.fit(task, train_loader, val_loader)
    print(f"Best checkpoint: {checkpoint.best_model_path}")


if __name__ == "__main__":
    main()
