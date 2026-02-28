# DeepShield

DeepShield: An Offline Real-Time Deepfake Detection System.

---

## 1. Problem Statement

### Problem Title

Accessible and Privacy-Preserving Deepfake Detection

### Problem Description

Advancements in generative AI have enabled the creation of highly realistic synthetic media, including AI-generated faces in images and videos. Deepfake technology, while innovative, poses serious risks when misused for misinformation, identity fraud, impersonation, and reputational harm. As deepfake tools become more accessible, distinguishing between authentic and AI-generated video content becomes increasingly difficult for the average user.

A specific, glaring problem is the inability to safely verify **live webcam feeds**. Existing detection solutions are almost entirely cloud-based. This means if a user wants to verify the authenticity of a live video call or a sensitive video file, they must upload that private media to a remote third-party server. This exposes the user to massive privacy and security risks. There is a growing, urgent need for transparent, **100% offline, real-time** detection systems that analyze webcam feeds and videos locally, empowering users to verify media authenticity independently without compromising their data.

### Target Users

- Journalists verifying video sources.
- Security personnel during identity verification (e.g., video KYC).
- Individuals seeking to authenticate potentially malicious media.
- Organizations aiming to prevent reputational harm from synthetic media.

### Existing Gaps

- **Cloud Dependency & Privacy Risk:** Most current solutions require uploading sensitive, private video or live webcam data to remote servers. This is a massive privacy risk for journalists and enterprises.
- **Black-Box Outputs:** Existing tools provide binary "real/fake" outputs without explaining _why_ the decision was made.
- **Latency on Live Feeds:** Cloud-based inference introduces network latency, making real-time live webcam analysis difficult, laggy, or impossible over slow networks.

---

## 2. Problem Understanding & Approach

### Root Cause Analysis

Current detection methods rely entirely on heavy, server-side neural networks that look for pixel-level blending errors. However, as Generative Adversarial Networks (GANs) improve, these pixel artifacts disappear. Furthermore, relying entirely on AI abstracts the reasoning away from the user, reducing trust.

### Solution Strategy

Our strategy is to build a dual-layered, hybrid offline architecture. We will combine a state-of-the-art Convolutional Neural Network (**EfficientNetV2**) designed to catch mesoscopic pixel artifacts, with a deterministic mathematical layer (Fast Fourier Transform) to analyze high-frequency spectral anomalies. By running both layers entirely locally on the CPU and fusing the scores, we achieve high accuracy, real-time webcam speed, and guaranteed zero-data-leak privacy.

---

## 3. Proposed Solution

### Solution Overview

DeepShield is an offline dual-stack application (React frontend + FastAPI backend) that analyzes either live webcam feeds or uploaded `.mp4` videos. It extracts faces over real-time WebSockets, runs them through our dual-layer AI and Mathematical pipeline, and provides a real-time Risk Score alongside visual heatmaps explaining the detection reasoning back to the UI.

### Core Idea

Move deepfake computing to the edge (local machine) using optimized, lightweight models while augmenting AI predictions with transparent frequency-domain mathematics to increase trust.

### Key Features

- **Live Webcam Detection Mode:** Analyze live video feeds in real-time, instantly catching deepfakes on camera without any network latency.
- **Video Upload Mode:** Process standalone `.mp4` files locally.
- **Real-Time Authenticity Meter:** Live gauges showing confidence percentages.
- **Heatmap Display:** Visual overlays highlighting the exact facial region triggering the anomaly.
- **100% Offline Operation:** No API keys, no cloud dependencies, ensuring total privacy.

---

## 4. System Architecture

### High-Level Flow

User / Live Camera → React Frontend → WebSocket (ws://) → FastAPI Backend → MediaPipe Face Crop → (Parallel) AI Model & FFT Analyzer → Local Scoring Engine → React UI Response 2. **Face Extractor:** MediaPipe instantly isolates the bounding box of the prominent face, cropping and reshaping it to 256x256 pixels. 3. **Parallel Analysis:** - **AI Path:** A PyTorch model (EfficientNetV2) evaluates the face tensor for pixel inconsistencies. - **Math Path:** Numpy converts the face to grayscale and applies a 2D Fast Fourier Transform to calculate high-frequency energy density. 4. **Risk Engine:** A weighted scoring mechanism fuses the probability outputs (70% AI, 30% FFT) into a final Confidence Risk percentage. 5. **Explainability Layer:** OpenCV generates a heatmap from the FFT spectrum. The backend returns this base64 image along with the risk thresholds via WebSocket for the React UI to paint over the original video element.

### Architecture Diagram

```mermaid
graph TD
    User([User / Live Camera]) -->|Video Frames| Frontend[React Frontend]
    Frontend -->|WebSocket base64| Backend[FastAPI Backend]

    subgraph Backend Processing
        Backend -->|Extract Frame| CV[OpenCV Image Decoder]
        CV -->|Numpy Array| FaceDet[MediaPipe Face Extractor]

        FaceDet -->|Cropped Face| AI[EfficientNetV2 AI Model]
        FaceDet -->|Cropped Face - Grayscale| Math[Fast Fourier Transform]

        AI -->|AI Score 70%| Scoring[Risk Engine]
        Math -->|FFT Score 30%| Scoring
        Math -->|Heatmap Data| Exp[Explainability Layer]
        Scoring -->|Final Risk %| Exp
    end

    Exp -->|Score + Heatmap JSON| Frontend
    Frontend -->|Render UI Update| User

    subgraph Data Store
        Backend -->|Write Log| DB[(Local MongoDB)]
    end
```

---

## 5. Database Design

### ER Diagram

```mermaid
erDiagram
    USERS {
        string user_id PK
        string username
        string hashed_password
        string role
    }

    AUDIT_LOGS {
        string log_id PK
        datetime timestamp
        string user_id FK
        string detection_mode
        float final_risk_score
    }

    USERS ||--o{ AUDIT_LOGS : "generates"
```

- **Users Table**: `user_id`, `username`, `hashed_password`, `role`.
- **AuditLogs Table**: `log_id`, `timestamp`, `user_id`, `detection_mode` (Webcam/Upload), `final_risk_score`.

### ER Diagram Description

To maintain our strict **100% Offline Privacy Guarantee**, we use **Local MongoDB (Community Server)** running exclusively on `localhost:27017` (No MongoDB Atlas Cloud).

This database is used strictly for User Authentication (login credentials for security guards/journalists) and Audit Logging (recording _when_ a scan happened and the final score). **Video frames and image data are NEVER saved to the database.** They are processed in memory and instantly destroyed to ensure complete privacy.

---

## 6. Dataset Selected

### Dataset Name

FaceForensics++ (and Deepfake Detection Challenge Dataset - for weights reference)

### Source

Technical University of Munich / AWS Deepfake Detection Challenge

### Data Type

MP4 Video clips of real and manipulated faces (Deepfakes, Face2Face, FaceSwap).

### Selection Reason

It is the industry standard benchmark for evaluating facial forgery detection networks.

### Preprocessing Steps

_(Pre-training only)_: Extracting frames, cropping faces via Haar Cascades/MediaPipe, resizing to uniform dimensions (256x256), and applying standard RGB normalization.

---

## 7. Model Selected

### Model Name

**EfficientNetV2** (Implementation will utilize pre-trained deepfake weights).

### Selection Reasoning

We selected the smaller variants of EfficientNetV2 (e.g., `efficientnetv2_s` or `b0`) because they offer state-of-the-art accuracy while remaining incredibly lightweight. Unlike legacy heavy models (e.g., XceptionNet) which require powerful GPUs and cloud compute, EfficientNetV2 can execute inference in under 200ms on a standard laptop CPU. This perfectly satisfies our strict requirement for real-time, offline live webcam processing.

### Alternatives Considered

- **XceptionNet:** Rejected due to high computational cost causing latency on CPU.
- **Vision Transformers (ViT):** Rejected due to being too heavy for local real-time webcam processing.

### Evaluation Metrics

- Frame Processing Time (Target: < 200ms)
- Accuracy (AUC - Area Under Curve on Deepfake datasets)
- False Positive Rate on live, unmodified webcam feed (Target: near 0%).

---

## 8. Technology Stack

### Frontend

- React (or Next.js/Vite)
- TailwindCSS (Styling)
- HTML5 Canvas & WebSockets API

### Backend

- Python 3.10+
- FastAPI (WebSocket & REST API Server)
- Uvicorn (ASGI web server)
- OpenCV (Image processing & Heatmap generation)
- MediaPipe (Face Detection)

### ML/AI

- PyTorch (Model inference)
- NumPy (FFT operations)

### Database

- Local MongoDB Community Server (Running on `localhost:27017` for Auth & Audit Logs)

### Deployment

- Local Execution (Localhost)

---

## 9. API Documentation & Testing

### API Endpoints List

The internal processing pipeline is modular and exposed via a FastAPI server:

- `ws://localhost:8000/stream`: WebSocket endpoint for real-time live webcam frame analysis.
- `POST /auth/login`: REST endpoint for JWT User Authentication via Local MongoDB.
- `POST /analyze/video`: REST endpoint for uploading and processing standalone `.mp4` files.
- `GET /logs`: REST endpoint fetching audit history from Local MongoDB.

### API Testing Screenshots

> **Status:** Pending Phase 4 Backend Integration.
> _Screenshots from Postman and FastAPI Swagger UI will be uploaded here once the internal logic is connected to the backend routes._

---

## 10. Module-wise Development & Deliverables

### Checkpoint 1: Research & Planning

- **Deliverables:** Finalized `README.md`, defined library requirements in `requirements.txt`, created GitHub repository.

### Checkpoint 2: Backend Development (Core Vision)

- **Deliverables:** Implementation of `src/face_detection.py` using MediaPipe to accurately bound and crop faces from OpenCV frames.

### Checkpoint 3: ML Model Integration

- **Deliverables:** Implementation of `src/model.py`, successfully loading the `.pth` weights into PyTorch and returning prediction scores.

### Checkpoint 4: Math & Scoring Engine

- **Deliverables:** Implementation of `src/frequency_analysis.py` and `src/scoring.py` to handle the FFT physics layer and fuse the final risk percentage.

### Checkpoint 5: Frontend Development & Explainability

- **Deliverables:** Implementation of the React UI (`frontend/`) and the FastAPI WebSocket bridge in `main.py`, allowing the backend to stream glowing heatmaps over the webcam feed.

### Checkpoint 6: Deployment & Polish

- **Deliverables:** End-to-end testing with Wi-Fi disabled, ensuring < 200ms frame latency and smooth React rendering.

---

## 11. End-to-End Workflow

1.  User physically launches the Local MongoDB Server, the FastAPI server, and the React frontend (No internet connection required).
2.  User authenticates into the React dashboard.
3.  User selects "Webcam Mode" or uploads an `.mp4` file.
4.  System streams frames via WebSocket to the FastAPI backend, which uses MediaPipe to detect/crop the face.
5.  Cropped face is duplicated: Copy A goes to the PyTorch Neural Network, Copy B goes to the Numpy FFT analyzer.
6.  Scores are generated instantly (e.g., AI: 0.82, FFT: 0.75).
7.  The Risk Scoring Engine weights and combines the input into a final Confidence Metric (e.g., 80% Likely Synthetic).
8.  The React UI receives the updated JSON payload via WebSocket, instantly snapping the dashboard dials and overlaying the heatmap explanation.
9.  The FastAPI backend asynchronously writes a text-only Audit Log of the event to the Local MongoDB instance.

---

## 12. Demo & Video

- **Live Demo Link:** (Running Locally via React & FastAPI)
- **Demo Video Link:** [TBD]
- **GitHub Repository:** https://github.com/AyushCodes160/DeepFake_Detection-OnlyAIs.git

---

## 13. Hackathon Deliverables Summary

- Fully functional, offline deepfake detection application.
- Modular Python codebase organized cleanly into `src/` modules.
- Dual-factor detection engine (AI + Frequency spectrum math).
- Live React dashboard with FastAPI WebSockets delivering explainable visual heatmaps.

---

## 14. Team Roles & Responsibilities

| Member Name       | Role                          | Responsibilities                                                                       |
| ----------------- | ----------------------------- | -------------------------------------------------------------------------------------- |
| Ayush Kumar       | AI & ML Lead                  | MediaPipe extraction, PyTorch model definition & inference logic.                      |
| Devanshu Prakash  | CV & Explainability Lead      | FFT frequency analysis, Risk Scoring logic, OpenCV Heatmap generation.                 |
| Anirudh Panigrahi | Full-Stack & Integration Lead | React frontend construction, FastAPI WebSocket setup, architecture pipeline alignment. |

---

## 15. Future Scope & Scalability

### Short-Term

- Convert PyTorch (.pth) model to ONNX runtime format to further increase CPU inference speed by 30%.
- Add a visual graph showing the historical anomalies plot over the last 10 seconds of video.

### Long-Term

- Implement multi-face tracking to independently score three or four people in a single frame.
- Integrate audio-spectrum analysis to detect AI voice cloning alongside visual mismatch.

---

## 16. Known Limitations

- **Resolution Dependency:** Highly compressed, very low-resolution faces may produce false negatives as pixel-level blending artifacts are destroyed by compression algorithms.
- **Processing Latency:** While optimized, analyzing every single frame of a 60 FPS 4K video is mathematically impossible on a standard CPU; the system currently caps analysis at an optimized skip-frame interval.
- **Extreme Angles:** Facial occlusion (e.g., hands blocking face) or extreme side-profiles may cause MediaPipe to drop the face bounding box temporarily.

---

## 17. Impact

- **Accessibility:** Allows journalists and regular users to verify media without paying for enterprise APIs.
- **Privacy First:** Guarantees that sensitive whistleblower or personal footage is not secretly uploaded to third-party corporate servers for model training.
- **Digital Trust:** Combats the erosion of trust in digital video by providing a transparent, mathematically verifiable explanation for why a video is flagged as fake.
