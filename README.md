# Scaratron

I built Scaratron to turn a smile into a jump scare. Pick one of seven facial
expressions and the Chrome extension can play a short clip over the active tab
when it detects a change to that expression.

**Everything runs locally in Chrome.** A lightweight ResNet18 model (42.7 MiB
in ONNX format) classifies the face crop. The side panel shows what the model
sees alongside the live webcam feed, prediction scores and inference times.

## Quick start

Use Chrome 142 or newer and Node.js 24 with npm. I included the trained model,
preprocessing metadata, face detector and video in the repository, so you can
build the extension without Python or a training run.

```bash
git clone --branch develop https://github.com/fleppflipp/Scaratron.git
cd Scaratron/extension
npm ci
npm run build
```

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select `Scaratron/extension/dist`.
3. Open a regular web page where Scaratron has site access. Click the
   extension icon, then **Test jumpscare** to try the clip without the camera.
4. Click **Start** and allow camera access. Once a face appears, pick a
   **Target expression** and turn on **Enable automatic jumpscares**.

## How it works

```mermaid
flowchart TD
    subgraph Training["Python · PyTorch Lightning"]
        A["5 datasets · 10,217 training images"] --> B["Fine-tune ResNet18"]
        B --> C["Verify ONNX output against PyTorch"]
    end
    subgraph Browser["Manifest V3 · TypeScript"]
        D["Webcam · offscreen document"] --> E["MediaPipe · single-face crop"]
        E --> F["ONNX Runtime Web · 224 × 224 RGB"]
        F --> G["Monitoring · scores and trigger logic"]
        G --> H["React + Material UI · side panel"]
        G --> I["Service worker · jump scare playback request"]
    end
    C -->|Model and preprocessing metadata| F
```

A [Web Worker](extension/src/inference/inference.worker.ts) runs face detection
and classification off the UI thread. ONNX Runtime Web uses WebGPU when
available and falls back to WebAssembly. Frames with no face or multiple faces
reset the trigger history.

## What triggers a jump scare?

With **Happy** selected, the [trigger](extension/src/jumpscare/trigger.ts)
first looks for a different expression, then four consecutive Happy predictions
at **70% confidence** or higher. I give each switch one chance to play the clip,
so holding a smile won't trigger it repeatedly.

You can set the probability and cooldown. Turn on **Require dominant expression**
to require one other expression to account for at least 60% of predictions
in the preceding observation window.

```mermaid
flowchart TD
    A["Automatic mode on"] --> B{"Previous expression meets the rule?"}
    B -->|Yes| C{"4 confident matches in a row?"}
    C -->|Yes| D{"Cooldown over?"}
    D -->|Yes| E{"Random draw succeeds?"}
    E -->|Yes| F["Start cooldown and request playback"]
    B & C & D & E -->|No| G["Keep monitoring"]
    F --> H{"Original window focused and active tab accessible?"}
    T["Test jumpscare button"] --> H
    H -->|Yes| I["Play the video over the page"]
    H -->|No| J["Skip playback"]
```

### Chrome APIs

I keep the controls in `chrome.sidePanel` and the camera in `chrome.offscreen`
so you can close the panel and keep browsing. The [service worker](extension/src/background.ts)
checks that the original window has focus, then uses `chrome.scripting.executeScript`
to show the [clip](extension/src/jumpscare/play.ts) on the active tab.

## What I tested

I compared ImageNet-pretrained **ResNet18, ResNet50 and MobileNetV3 Large**.
I experimented with dataset balancing, eye-based alignment, augmentation,
MixUp, partial freezing and layer-specific learning rates.

I trained **ResNet18** on a balanced mix of five datasets using square face
crops. It achieved the highest macro F1 in my webcam comparison (**50.3%**).
On the same 103 images, accuracy rose from **25.2%** with the original
ResNet50 to **52.4%** with ResNet18.

## Webcam results

I captured 108 photos of three people under different lighting conditions
and evaluated confidence thresholds on the 103 single-face images. Higher
thresholds improved accuracy on accepted predictions while reducing coverage.

| Minimum confidence | Accepted frames | Correct predictions | Accuracy on accepted frames |
| --- | ---: | ---: | ---: |
| 70% | 34 / 103 | 26 | **76.5%** |
| 80% | 24 / 103 | 20 | **83.3%** |
| 90% | 13 / 103 | 12 | **92.3%** |

I used this small webcam set to select the model. The percentages measure
individual frame predictions. They do not measure how often a jump scare
fires correctly during continuous video.

[Training code](ml/ml/src/scaratron_ml/) · [Dataset references](ml/ml/README.md) · [Browser extension](extension/)
