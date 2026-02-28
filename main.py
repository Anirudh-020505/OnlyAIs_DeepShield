from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import cv2
import numpy as np
import base64
import json
from datetime import datetime
from src.face_detection import FaceDetector
# from src.model import DeepfakeClassifier # To validate later
# from src.frequency_analysis import score_fft # To validate later

app = FastAPI(title="DeepShield Backend")

# Allow React frontend to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # For hackathon, allow all
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

face_detector = FaceDetector()

# =======================
# MOCK DATABASE (MONGODB)
# =======================
# Real MongoDB connection will be implemented by the Full-Stack Lead

class LoginRequest(BaseModel):
    username: str
    password: str

@app.post("/auth/login")
async def login(credentials: LoginRequest):
    # Mock JWT generation
    if credentials.username == "admin" and credentials.password == "hackathon":
        return {"access_token": "mock_jwt_token", "token_type": "bearer"}
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

@app.get("/logs")
async def get_logs():
    return [
        {"log_id": 1, "timestamp": str(datetime.now()), "user_id": "admin", "detection_mode": "Webcam", "final_risk_score": 85.0}
    ]

# =======================
# WEBSOCKET STREAMING
# =======================

@app.websocket("/stream")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            # 1. Receive JSON payload containing base64 image from React Canvas
            data = await websocket.receive_text()
            payload = json.loads(data)
            base64_img = payload.get("image", "")

            if not base64_img:
                continue

            # 2. Decode base64 to OpenCV image
            img_data = base64.b64decode(base64_img.split(",")[1])
            np_arr = np.frombuffer(img_data, np.uint8)
            frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

            if frame is None:
                continue

            # 3. Detect Face
            bbox, face_crop = face_detector.extract_face(frame)

            if face_crop is not None:
                # 4. Run Parallel AI & Math (MOCK FOR NOW)
                # ai_score = classifier.predict(face_crop)
                # fft_score, heatmap = score_fft(face_crop)
                
                ai_score = 0.85 # Mock deepfake score
                fft_score = 0.80
                final_risk = (ai_score * 0.70) + (fft_score * 0.30)

                # Return payload to React
                response = {
                    "bbox": bbox,
                    "ai_score": ai_score,
                    "fft_score": fft_score,
                    "final_risk": final_risk,
                    "heatmap_base64": "" # Mock empty heatmap for now
                }
            else:
                response = {"error": "No face detected in frame"}

            await websocket.send_text(json.dumps(response))
            
    except WebSocketDisconnect:
        print("Client disconnected")

# =======================
# VIDEO FILE UPLOAD
# =======================

@app.post("/analyze/video")
async def analyze_video():
    return {"message": "Video upload endpoint placeholder"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
