# DeepShield: Offline Real-Time Deepfake Detection System

## 🧠 High-Level Architecture

1. **Webcam / Video Upload**
2. **Frame Extraction** (OpenCV)
3. **Face Detection** (MediaPipe)
4. **Face Crop & Preprocessing**
5. **Parallel Analysis**:
   - MesoNet CNN Classification
   - FFT Frequency Artifact Analysis
6. **Risk Scoring Engine**
7. **Explainability Layer** (Heatmap + Metrics)
8. **Streamlit Dashboard** (Offline)

## 🎯 Model Choice

- **MesoNet**: Lightweight CNN, CPU friendly, designed for face forgery detection, perfect for offline hackathon use.

## 🛠️ Tech Stack (All Free)

- Python 3.10+
- PyTorch
- OpenCV
- NumPy
- MediaPipe
- Matplotlib
- Streamlit (offline web app)

_No paid APIs, no cloud, no external inference calls._

## 📦 Project Structure

```text
deepshield/
│
├── models/
│   └── mesonet.pth
│
├── src/
│   ├── face_detection.py
│   ├── mesonet_model.py
│   ├── frequency_analysis.py
│   ├── scoring.py
│   └── heatmap.py
│
├── app.py
└── requirements.txt
```
