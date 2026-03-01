import numpy as np
from PIL import Image
import cv2
from scipy.fftpack import fft2, fftshift

class SpectralAnalyzer:
    def __init__(self, epsilon: float = 1e-8):
        self.epsilon = epsilon

    def get_fft_spectrum(self, image: Image.Image) -> np.ndarray:
        gray_image = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2GRAY)
        f_transform = fft2(gray_image)
        f_transform_shifted = fftshift(f_transform)
        magnitude_spectrum = 20 * np.log(np.abs(f_transform_shifted) + self.epsilon)
        return magnitude_spectrum

    def analyze(self, image: Image.Image) -> float:
        spectrum = self.get_fft_spectrum(image)

        h, w = spectrum.shape
        cy, cx = h // 2, w // 2

        r = min(h, w) // 4
        y, x = np.ogrid[-cy:h-cy, -cx:w-cx]
        mask = x*x + y*y <= r*r

        high_freq_spectrum = spectrum.copy()
        high_freq_spectrum[mask] = 0

        high_freq_energy = np.sum(high_freq_spectrum) / (np.sum(~mask) + self.epsilon)

        baseline_energy = 150.0
        max_energy = 300.0

        score = (high_freq_energy - baseline_energy) / (max_energy - baseline_energy)
        score = max(0.0, min(1.0, float(score)))

        return score
