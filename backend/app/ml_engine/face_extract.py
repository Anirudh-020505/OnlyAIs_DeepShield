import cv2
import numpy as np
from PIL import Image
import base64
from typing import Optional, Tuple, Dict

class FaceExtractor:
    def __init__(self):
        self.haar_cascade = cv2.CascadeClassifier(
            cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        )
        print("[FaceExtractor] OpenCV Haar Cascade initialized.")

    def process_frame(self, base64_image: str) -> Tuple[Optional[Image.Image], Optional[Dict]]:
        try:
            image_bytes = base64.b64decode(base64_image)
            nparr = np.frombuffer(image_bytes, np.uint8)
            frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if frame is None:
                return None, None
        except Exception as e:
            print(f"[FaceExtractor] Decode error: {e}")
            return None, None

        fh, fw = frame.shape[:2]
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        gray = cv2.equalizeHist(gray)

        faces = self.haar_cascade.detectMultiScale(
            gray, scaleFactor=1.05, minNeighbors=3, minSize=(50, 50)
        )

        if len(faces) == 0:
            return None, None

        x, y, w, h = max(faces, key=lambda f: f[2] * f[3])

        pad = 20
        x1 = max(0, int(x) - pad)
        y1 = max(0, int(y) - pad)
        x2 = min(fw, int(x + w) + pad)
        y2 = min(fh, int(y + h) + pad)

        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        face_crop = rgb_frame[y1:y2, x1:x2]

        if face_crop.size == 0:
            return None, None

        cropped_pil = Image.fromarray(face_crop).resize((256, 256))

        face_box = {
            "x": int(x), "y": int(y), "w": int(w), "h": int(h),
            "frameW": fw, "frameH": fh,
        }

        return cropped_pil, face_box
