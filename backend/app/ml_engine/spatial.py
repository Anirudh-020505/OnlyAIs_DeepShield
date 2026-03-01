import os
import torch
from PIL import Image
from typing import Tuple
from transformers import ViTForImageClassification, ViTImageProcessor

_DEFAULT_MODEL_DIR = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "..", "..", "weights", "vit_deepfake_fp32"
)

class SpatialAnalyzer:
    def __init__(self, model_dir: str = _DEFAULT_MODEL_DIR):
        self.device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
        self.use_fp16 = self.device.type == "mps"
        print(f"SpatialAnalyzer: Loading ViT deepfake model on {self.device} (FP16={self.use_fp16})")

        self.processor = ViTImageProcessor.from_pretrained(model_dir)
        self.model = ViTForImageClassification.from_pretrained(model_dir)
        self.model.to(self.device)
        self.model.eval()

        if self.use_fp16:
            self.model = self.model.half()
            print("ViT converted to FP16 half-precision.")

        self.id2label = self.model.config.id2label
        print(f"ViT labels: {self.id2label}")
        print(f"ViT deepfake model ready. ({sum(p.numel() for p in self.model.parameters()):,} params)")

    @torch.no_grad()
    def analyze(self, image: Image.Image) -> Tuple[float, str]:
        inputs = self.processor(images=image, return_tensors="pt")
        pixel_values = inputs["pixel_values"].to(self.device)
        if self.use_fp16:
            pixel_values = pixel_values.half()

        outputs = self.model(pixel_values=pixel_values)
        probs = torch.nn.functional.softmax(outputs.logits.float(), dim=1)

        fake_prob = probs[0][1].item()
        label = "Fake" if fake_prob > 0.5 else "Real"
        return fake_prob, label
