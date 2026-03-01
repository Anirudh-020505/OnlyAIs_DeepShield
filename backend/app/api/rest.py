from fastapi import APIRouter, UploadFile, File
from ..ml_engine.engine_core import DeepShieldCore
import cv2
import numpy as np
import base64
import tempfile
import os

router = APIRouter(prefix="/api")

engine = DeepShieldCore()


@router.post("/analyze-video")
async def analyze_video(file: UploadFile = File(...)):
    suffix = os.path.splitext(file.filename or "video.mp4")[1]
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name

    try:
        cap = cv2.VideoCapture(tmp_path)
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        duration = total_frames / fps

        sample_interval = max(1, int(fps / 2))

        timeline = []
        frame_idx = 0
        analyzed_count = 0

        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break

            if frame_idx % sample_interval == 0:
                _, buffer = cv2.imencode(".jpg", frame)
                b64_frame = base64.b64encode(buffer).decode("utf-8")

                result = engine.process_frame(b64_frame)

                timeline.append({
                    "frame_index": frame_idx,
                    "timestamp_sec": round(frame_idx / fps, 2),
                    "overall_risk_score": result["overall_risk_score"],
                    "classification": result["classification"],
                    "metrics": result["metrics"],
                })
                analyzed_count += 1

            frame_idx += 1

        cap.release()

        if analyzed_count > 0:
            avg_risk = sum(t["overall_risk_score"] for t in timeline) / analyzed_count
            fake_frames = sum(1 for t in timeline if t["classification"] == "Fake")
        else:
            avg_risk = 0
            fake_frames = 0

        return {
            "filename": file.filename,
            "duration_sec": round(duration, 2),
            "total_frames": total_frames,
            "frames_analyzed": analyzed_count,
            "average_risk_score": round(avg_risk, 2),
            "verdict": "Fake" if avg_risk > 50 else "Real",
            "fake_frame_count": fake_frames,
            "timeline": timeline,
        }

    finally:
        os.unlink(tmp_path)
