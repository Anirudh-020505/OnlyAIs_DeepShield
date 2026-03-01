from fastapi import APIRouter, WebSocket, WebSocketDisconnect, UploadFile, File
from ..ml_engine.engine_core import DeepShieldCore
import asyncio
import json
import cv2
import numpy as np
import base64
import tempfile
import os

router = APIRouter()
engine = DeepShieldCore()


@router.websocket("/ws/video-stream")
async def video_stream(websocket: WebSocket):
    await websocket.accept()
    print("WebSocket client connected (webcam).")
    try:
        while True:
            data = await websocket.receive_text()
            try:
                payload = json.loads(data)
                frame_data = payload.get("frame_base64")
            except json.JSONDecodeError:
                frame_data = data

            if not frame_data:
                continue

            risk_report = await asyncio.to_thread(engine.process_frame, frame_data)
            await websocket.send_json(risk_report)

    except WebSocketDisconnect:
        print("Webcam client disconnected.")
    except Exception as e:
        print(f"Webcam WS error: {e}")


@router.websocket("/ws/analyze-video")
async def analyze_video_ws(websocket: WebSocket):
    await websocket.accept()
    print("Video analysis WS client connected.")

    try:
        data = await websocket.receive_text()
        msg = json.loads(data)

        if msg.get("action") != "start":
            await websocket.send_json({"type": "error", "message": "Send {action: 'start'} first"})
            return

        video_bytes = await websocket.receive_bytes()
        print(f"Received video: {len(video_bytes)} bytes")

        with tempfile.NamedTemporaryFile(delete=False, suffix=".mp4") as tmp:
            tmp.write(video_bytes)
            tmp_path = tmp.name

        try:
            cap = cv2.VideoCapture(tmp_path)
            fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            duration = total_frames / fps

            await websocket.send_json({
                "type": "info",
                "total_frames": total_frames,
                "fps": round(fps, 2),
                "duration": round(duration, 2),
            })

            sample_interval = max(1, int(fps / 3))
            timeline = []
            frame_idx = 0
            analyzed = 0

            while cap.isOpened():
                ret, frame = cap.read()
                if not ret:
                    break

                if frame_idx % sample_interval == 0:
                    _, buffer = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 60])
                    b64_frame = base64.b64encode(buffer).decode("utf-8")

                    result = await asyncio.to_thread(engine.process_frame, b64_frame)
                    analyzed += 1

                    entry = {
                        "type": "frame",
                        "index": frame_idx,
                        "timestamp": round(frame_idx / fps, 2),
                        "classification": result["classification"],
                        "risk_score": result["overall_risk_score"],
                        "metrics": result["metrics"],
                        "face_box": result.get("face_box"),
                        "progress": round(frame_idx / total_frames * 100, 1),
                    }
                    timeline.append(entry)
                    await websocket.send_json(entry)

                frame_idx += 1

            cap.release()

            if analyzed > 0:
                avg_risk = sum(t["risk_score"] for t in timeline) / analyzed
                fake_count = sum(1 for t in timeline if t["classification"] == "Fake")
            else:
                avg_risk = 0
                fake_count = 0

            await websocket.send_json({
                "type": "verdict",
                "verdict": "Fake" if avg_risk > 50 else "Real",
                "avg_risk": round(avg_risk, 2),
                "frames_analyzed": analyzed,
                "fake_count": fake_count,
                "real_count": analyzed - fake_count,
                "fake_pct": round(fake_count / max(1, analyzed) * 100, 1),
                "timeline": [{
                    "timestamp": t["timestamp"],
                    "risk_score": t["risk_score"],
                    "classification": t["classification"],
                } for t in timeline],
            })

        finally:
            os.unlink(tmp_path)

    except WebSocketDisconnect:
        print("Video analysis client disconnected.")
    except Exception as e:
        print(f"Video WS error: {e}")
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except:
            pass
