from PIL import Image
from .face_extract import FaceExtractor
from .spatial import SpatialAnalyzer
from .spectral import SpectralAnalyzer

class DeepShieldCore:
    def __init__(self):
        print("Initializing DeepShieldCore Engine...")
        self.extractor = FaceExtractor()
        self.spatial = SpatialAnalyzer()
        self.spectral = SpectralAnalyzer()
        print("DeepShieldCore Engine ready.")

    def process_frame(self, base64_frame: str) -> dict:
        face_image, face_box = self.extractor.process_frame(base64_frame)

        if face_image is None:
            return {
                "overall_risk_score": 0,
                "classification": "No Face",
                "metrics": {"efficientNet_prob": 0, "fft_score": 0},
                "face_box": None,
            }

        spatial_fake_prob, _ = self.spatial.analyze(face_image)
        spectral_fake_prob = self.spectral.analyze(face_image)

        combined_risk = (0.7 * spatial_fake_prob) + (0.3 * spectral_fake_prob)
        overall_label = "Fake" if combined_risk > 0.5 else "Real"

        return {
            "overall_risk_score": round(combined_risk * 100, 2),
            "classification": overall_label,
            "metrics": {
                "efficientNet_prob": round(spatial_fake_prob, 4),
                "fft_score": round(spectral_fake_prob, 4),
            },
            "face_box": face_box,
        }
