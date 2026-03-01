"use client";

import React, { useRef, useState, useCallback, useEffect } from "react";
import {
    Upload, Play, Loader2, CheckCircle, AlertTriangle,
    Shield, ShieldAlert, BarChart3, Clock, Film,
} from "lucide-react";
import {
    LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
    CartesianGrid, ReferenceLine,
} from "recharts";

interface FrameResult {
    timestamp: number;
    classification: string;
    risk_score: number;
    metrics: { efficientNet_prob: number; fft_score: number };
    face_box?: { x: number; y: number; w: number; h: number; frameW: number; frameH: number } | null;
    progress: number;
}

interface Verdict {
    verdict: "Real" | "Fake";
    avg_risk: number;
    frames_analyzed: number;
    fake_count: number;
    real_count: number;
    fake_pct: number;
    timeline: { timestamp: number; risk_score: number; classification: string }[];
}

interface VideoInfo {
    total_frames: number;
    fps: number;
    duration: number;
}

interface VideoUploadProps {
    onUpload?: (file: File) => void;
    isAnalyzing?: boolean;
    result?: unknown;
}

const WS_VIDEO_URL = "ws://localhost:8000/ws/analyze-video";

const VideoUpload: React.FC<VideoUploadProps> = () => {
    const [file, setFile] = useState<File | null>(null);
    const [videoUrl, setVideoUrl] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [progress, setProgress] = useState(0);
    const [currentFrame, setCurrentFrame] = useState<FrameResult | null>(null);
    const [verdict, setVerdict] = useState<Verdict | null>(null);
    const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
    const [timeline, setTimeline] = useState<FrameResult[]>([]);

    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const wsRef = useRef<WebSocket | null>(null);

    const handleFile = useCallback((f: File) => {
        setFile(f);
        setVerdict(null);
        setTimeline([]);
        setCurrentFrame(null);
        setProgress(0);
        const url = URL.createObjectURL(f);
        setVideoUrl(url);
    }, []);

    const handleDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) handleFile(f);
        },
        [handleFile]
    );

    const handleFileInput = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
        },
        [handleFile]
    );

    useEffect(() => {
        const canvas = canvasRef.current;
        const video = videoRef.current;
        if (!canvas || !video || !currentFrame?.face_box) {
            if (canvas) {
                const ctx = canvas.getContext("2d");
                if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
            return;
        }

        const rect = video.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const fb = currentFrame.face_box;
        const scaleX = rect.width / fb.frameW;
        const scaleY = rect.height / fb.frameH;
        const bx = fb.x * scaleX;
        const by = fb.y * scaleY;
        const bw = fb.w * scaleX;
        const bh = fb.h * scaleY;

        const isFake = currentFrame.classification === "Fake";
        const color = isFake ? "#ef4444" : "#00ff88";

        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, bw, bh);

        ctx.strokeStyle = `${color}30`;
        ctx.lineWidth = 1;
        for (let i = 0; i < bw; i += 14) {
            ctx.beginPath(); ctx.moveTo(bx + i, by); ctx.lineTo(bx + i, by + bh); ctx.stroke();
        }
        for (let j = 0; j < bh; j += 14) {
            ctx.beginPath(); ctx.moveTo(bx, by + j); ctx.lineTo(bx + bw, by + j); ctx.stroke();
        }

        const bl = Math.min(bw, bh) * 0.25;
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(bx, by + bl); ctx.lineTo(bx, by); ctx.lineTo(bx + bl, by); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx + bw - bl, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + bl); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx, by + bh - bl); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + bl, by + bh); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx + bw - bl, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - bl); ctx.stroke();

        ctx.font = "bold 12px monospace";
        ctx.fillStyle = color;
        ctx.fillText(isFake ? "⚠ FAKE" : "✓ REAL", bx, by - 8);
        const scoreText = `${currentFrame.risk_score.toFixed(0)}%`;
        ctx.fillText(scoreText, bx + bw - ctx.measureText(scoreText).width - 4, by - 8);
    }, [currentFrame]);

    const startAnalysis = useCallback(async () => {
        if (!file) return;
        setIsAnalyzing(true);
        setVerdict(null);
        setTimeline([]);
        setProgress(0);

        if (videoRef.current) {
            videoRef.current.currentTime = 0;
            videoRef.current.play();
        }

        const ws = new WebSocket(WS_VIDEO_URL);
        wsRef.current = ws;

        ws.onopen = async () => {
            ws.send(JSON.stringify({ action: "start", filename: file.name }));
            const arrayBuffer = await file.arrayBuffer();
            ws.send(arrayBuffer);
        };

        ws.onmessage = (event) => {
            const data = JSON.parse(event.data);

            if (data.type === "info") {
                setVideoInfo(data);
            } else if (data.type === "frame") {
                setCurrentFrame(data);
                setProgress(data.progress);
                setTimeline((prev) => [...prev, data]);

                if (videoRef.current && data.timestamp) {
                    videoRef.current.currentTime = data.timestamp;
                }
            } else if (data.type === "verdict") {
                setVerdict(data);
                setIsAnalyzing(false);
                setProgress(100);
                if (videoRef.current) videoRef.current.pause();
            } else if (data.type === "error") {
                console.error("Video analysis error:", data.message);
                setIsAnalyzing(false);
            }
        };

        ws.onclose = () => {
            setIsAnalyzing(false);
        };

        ws.onerror = () => {
            setIsAnalyzing(false);
        };
    }, [file]);

    useEffect(() => {
        return () => {
            if (videoUrl) URL.revokeObjectURL(videoUrl);
            if (wsRef.current) wsRef.current.close();
        };
    }, [videoUrl]);

    if (!file) {
        return (
            <div
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-600/50 rounded-xl p-12 text-center cursor-pointer hover:border-violet-500/50 hover:bg-violet-500/5 transition-all duration-300"
            >
                <Upload className="w-10 h-10 text-gray-500 mx-auto mb-4" />
                <p className="text-gray-300 font-mono text-sm">
                    Drop a video file here or click to browse
                </p>
                <p className="text-gray-500 text-xs font-mono mt-2">
                    Supports .mp4, .avi, .mov -- Processed 100% offline
                </p>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/*"
                    onChange={handleFileInput}
                    className="hidden"
                />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-gray-700/50">
                <video
                    ref={videoRef}
                    src={videoUrl || undefined}
                    className="w-full h-full object-contain"
                    muted
                    playsInline
                />
                <canvas
                    ref={canvasRef}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                />

                {isAnalyzing && currentFrame && (
                    <div className="absolute top-3 left-3 z-10">
                        <div className={`px-3 py-1.5 rounded-full text-xs font-mono font-bold backdrop-blur-md ${currentFrame.classification === "Fake"
                            ? "bg-red-500/20 text-red-300 border border-red-500/40"
                            : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            }`}>
                            {currentFrame.classification === "Fake" ? "⚠ FAKE" : "✓ REAL"}
                            {" "}-- {currentFrame.risk_score.toFixed(1)}%
                        </div>
                    </div>
                )}

                {isAnalyzing && (
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-800">
                        <div
                            className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-200"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                )}

                {!isAnalyzing && !verdict && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                        <button
                            onClick={startAnalysis}
                            className="flex items-center gap-3 px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-mono text-sm transition-all shadow-lg shadow-violet-500/25"
                        >
                            <Play className="w-5 h-5" />
                            ANALYZE VIDEO
                        </button>
                    </div>
                )}

                {isAnalyzing && (
                    <div className="absolute top-3 right-3 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono bg-violet-500/20 text-violet-300 border border-violet-500/40 backdrop-blur-md">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        SCANNING -- {progress.toFixed(0)}%
                    </div>
                )}
            </div>

            <div className="flex items-center justify-between px-4 py-2 rounded-lg bg-gray-800/50 border border-gray-700/30">
                <div className="flex items-center gap-2 text-xs font-mono text-gray-400">
                    <Film className="w-3.5 h-3.5" />
                    {file.name}
                </div>
                <div className="flex items-center gap-4 text-xs font-mono text-gray-500">
                    {videoInfo && (
                        <>
                            <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {videoInfo.duration.toFixed(1)}s
                            </span>
                            <span>{videoInfo.fps} FPS</span>
                            <span>{videoInfo.total_frames} frames</span>
                        </>
                    )}
                    <span>{(file.size / 1024 / 1024).toFixed(1)} MB</span>
                </div>
                <button
                    onClick={() => { setFile(null); setVideoUrl(null); setVerdict(null); setTimeline([]); setCurrentFrame(null); }}
                    className="text-xs font-mono text-gray-500 hover:text-gray-300 transition-colors"
                >
                    CHANGE
                </button>
            </div>

            {timeline.length > 0 && (
                <div className="p-4 rounded-xl bg-gray-900/60 border border-gray-700/50">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-2">
                        <BarChart3 className="w-3.5 h-3.5 text-violet-400" />
                        Forensic Timeline -- Risk Score per Frame
                    </h3>
                    <ResponsiveContainer width="100%" height={160}>
                        <LineChart data={timeline.map((t) => ({
                            time: t.timestamp,
                            risk: t.risk_score,
                            ai: (t.metrics.efficientNet_prob * 100),
                        }))}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                            <XAxis dataKey="time" stroke="#6b7280" tick={{ fontSize: 10, fontFamily: "monospace" }} />
                            <YAxis domain={[0, 100]} stroke="#6b7280" tick={{ fontSize: 10, fontFamily: "monospace" }} />
                            <ReferenceLine y={50} stroke="#ef4444" strokeDasharray="5 5" label={{ value: "FAKE THRESHOLD", fill: "#ef4444", fontSize: 9, fontFamily: "monospace" }} />
                            <Tooltip
                                contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: "8px", fontFamily: "monospace", fontSize: "11px" }}
                                labelFormatter={(v) => `${v}s`}
                            />
                            <Line type="monotone" dataKey="risk" stroke="#a78bfa" strokeWidth={2} dot={false} name="Risk %" />
                            <Line type="monotone" dataKey="ai" stroke="#22d3ee" strokeWidth={1} dot={false} name="AI Score" />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            )}

            {verdict && (
                <div className={`p-6 rounded-xl border ${verdict.verdict === "Fake"
                    ? "bg-red-500/10 border-red-500/30"
                    : "bg-emerald-500/10 border-emerald-500/30"
                    }`}>
                    <div className="flex items-center gap-4 mb-4">
                        {verdict.verdict === "Fake" ? (
                            <ShieldAlert className="w-10 h-10 text-red-400" />
                        ) : (
                            <Shield className="w-10 h-10 text-emerald-400" />
                        )}
                        <div>
                            <h3 className={`text-2xl font-bold font-mono ${verdict.verdict === "Fake" ? "text-red-400" : "text-emerald-400"
                                }`}>
                                {verdict.verdict === "Fake" ? "⚠ DEEPFAKE DETECTED" : "✓ VIDEO IS AUTHENTIC"}
                            </h3>
                            <p className="text-xs font-mono text-gray-400 mt-1">
                                Analysis complete -- {verdict.frames_analyzed} frames analyzed
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-4 gap-3 mt-4">
                        <div className="p-3 rounded-lg bg-gray-900/60">
                            <p className="text-[10px] font-mono uppercase text-gray-500">Average Risk</p>
                            <p className={`text-lg font-bold font-mono ${verdict.avg_risk > 50 ? "text-red-400" : "text-emerald-400"
                                }`}>
                                {verdict.avg_risk.toFixed(1)}%
                            </p>
                        </div>
                        <div className="p-3 rounded-lg bg-gray-900/60">
                            <p className="text-[10px] font-mono uppercase text-gray-500">Fake Frames</p>
                            <p className="text-lg font-bold font-mono text-red-400">
                                {verdict.fake_count}
                            </p>
                        </div>
                        <div className="p-3 rounded-lg bg-gray-900/60">
                            <p className="text-[10px] font-mono uppercase text-gray-500">Real Frames</p>
                            <p className="text-lg font-bold font-mono text-emerald-400">
                                {verdict.real_count}
                            </p>
                        </div>
                        <div className="p-3 rounded-lg bg-gray-900/60">
                            <p className="text-[10px] font-mono uppercase text-gray-500">Fake %</p>
                            <p className={`text-lg font-bold font-mono ${verdict.fake_pct > 50 ? "text-red-400" : "text-emerald-400"
                                }`}>
                                {verdict.fake_pct.toFixed(1)}%
                            </p>
                        </div>
                    </div>

                    <div className="flex gap-3 mt-4">
                        <button
                            onClick={() => { setFile(null); setVideoUrl(null); setVerdict(null); setTimeline([]); setCurrentFrame(null); }}
                            className="px-4 py-2 rounded-lg text-xs font-mono bg-gray-800 text-gray-300 hover:bg-gray-700 border border-gray-600/50 transition-colors"
                        >
                            ANALYZE ANOTHER
                        </button>
                        <button
                            onClick={startAnalysis}
                            className="px-4 py-2 rounded-lg text-xs font-mono bg-violet-600 text-white hover:bg-violet-500 transition-colors"
                        >
                            RE-ANALYZE
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VideoUpload;
