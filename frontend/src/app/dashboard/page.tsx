"use client";

import React, { useState } from "react";
import { Shield, Wifi, WifiOff, Activity, Eye, Video, Camera } from "lucide-react";
import ScannerViewport from "@/components/ScannerViewport";
import ThreatGauge from "@/components/ThreatGauge";
import TelemetryGraphs from "@/components/TelemetryGraphs";
import VideoUpload from "@/components/VideoUpload";
import { useDeepShieldStream } from "@/hooks/useDeepShieldStream";

type Mode = "webcam" | "video";

export default function DashboardPage() {
    const [mode, setMode] = useState<Mode>("webcam");

    const {
        result, isConnected, history, sendFrame,
        videoResult, isAnalyzingVideo, analyzeVideo, isProcessing, totalFrames,
    } = useDeepShieldStream();

    const score = result?.overall_risk_score ?? 0;
    const label = result?.classification ?? "Real";
    const spatialScore = result?.metrics.efficientNet_prob ?? 0;
    const spectralScore = result?.metrics.fft_score ?? 0;
    const faceBox = result?.face_box ?? null;

    return (
        <div className="min-h-screen bg-gray-950 text-gray-100">
            <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-900 via-gray-950 to-black -z-10" />

            <header className="sticky top-0 z-50 border-b border-gray-800/50 bg-gray-950/80 backdrop-blur-xl">
                <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Shield className="w-7 h-7 text-cyan-400" />
                        <h1 className="text-xl font-bold font-mono tracking-tight">
                            <span className="text-cyan-400">Deep</span>
                            <span className="text-gray-100">Shield</span>
                        </h1>
                        <span className="hidden sm:inline-block text-xs text-gray-500 font-mono ml-2 px-2 py-0.5 rounded-full border border-gray-700">
                            v1.0 -- OFFLINE
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setMode("webcam")}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-mono transition-all ${mode === "webcam"
                                ? "bg-cyan-500/15 text-cyan-400 border border-cyan-500/30"
                                : "text-gray-500 hover:text-gray-300 border border-transparent"
                                }`}
                        >
                            <Camera className="w-3.5 h-3.5" />
                            WEBCAM
                        </button>
                        <button
                            onClick={() => setMode("video")}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-mono transition-all ${mode === "video"
                                ? "bg-violet-500/15 text-violet-400 border border-violet-500/30"
                                : "text-gray-500 hover:text-gray-300 border border-transparent"
                                }`}
                        >
                            <Video className="w-3.5 h-3.5" />
                            VIDEO UPLOAD
                        </button>
                    </div>

                    <div
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono ${isConnected
                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                            : "bg-red-500/10 text-red-400 border border-red-500/20"
                            }`}
                    >
                        {isConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                        {isConnected ? "ENGINE CONNECTED" : "ENGINE OFFLINE"}
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-6 py-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">
                        {mode === "webcam" ? (
                            <>
                                <ScannerViewport
                                    onFrame={sendFrame}
                                    faceBox={faceBox}
                                    isConnected={isConnected}
                                    classification={label}
                                    isProcessing={isProcessing}
                                    riskScore={score}
                                />
                                <TelemetryGraphs history={history} />
                            </>
                        ) : (
                            <>
                                <div className="p-6 rounded-2xl bg-gray-900/40 border border-gray-700/50">
                                    <h2 className="text-sm font-mono uppercase tracking-widest text-gray-400 mb-4 flex items-center gap-2">
                                        <Video className="w-4 h-4 text-violet-400" />
                                        Video Analysis -- Upload & Scan
                                    </h2>
                                    <VideoUpload />
                                </div>
                            </>
                        )}
                    </div>

                    <div className="space-y-6">
                        <ThreatGauge
                            score={
                                mode === "video" && videoResult
                                    ? videoResult.average_risk_score
                                    : score
                            }
                            label={
                                mode === "video" && videoResult
                                    ? videoResult.verdict
                                    : label
                            }
                        />

                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-4 rounded-2xl bg-gray-900/60 border border-gray-700/50 backdrop-blur-sm">
                                <div className="flex items-center gap-2 mb-2">
                                    <Eye className="w-4 h-4 text-cyan-400" />
                                    <span className="text-xs font-mono uppercase tracking-wider text-gray-400">
                                        AI Score
                                    </span>
                                </div>
                                <p className="text-2xl font-bold font-mono text-cyan-400">
                                    {(spatialScore * 100).toFixed(1)}%
                                </p>
                                <p className="text-[10px] font-mono text-gray-500 mt-1">ViT-base (DeepFake)</p>
                            </div>
                            <div className="p-4 rounded-2xl bg-gray-900/60 border border-gray-700/50 backdrop-blur-sm">
                                <div className="flex items-center gap-2 mb-2">
                                    <Activity className="w-4 h-4 text-violet-400" />
                                    <span className="text-xs font-mono uppercase tracking-wider text-gray-400">
                                        FFT Score
                                    </span>
                                </div>
                                <p className="text-2xl font-bold font-mono text-violet-400">
                                    {(spectralScore * 100).toFixed(1)}%
                                </p>
                                <p className="text-[10px] font-mono text-gray-500 mt-1">2D-FFT Spectral</p>
                            </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-gray-900/60 border border-gray-700/50 backdrop-blur-sm">
                            <span className="text-xs font-mono uppercase tracking-wider text-gray-400">
                                Frames Analyzed
                            </span>
                            <p className="text-3xl font-bold font-mono text-gray-200 mt-1">
                                {mode === "video" && videoResult
                                    ? videoResult.frames_analyzed
                                    : totalFrames}
                            </p>
                        </div>

                        <div className="p-4 rounded-2xl bg-gray-900/60 border border-gray-700/50 backdrop-blur-sm space-y-2">
                            <span className="text-xs font-mono uppercase tracking-wider text-gray-400">
                                System Info
                            </span>
                            <div className="space-y-1.5 text-xs font-mono text-gray-500">
                                <div className="flex justify-between">
                                    <span>Backend</span>
                                    <span className="text-gray-300">FastAPI + PyTorch</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Accelerator</span>
                                    <span className="text-gray-300">Apple MPS (M3)</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Model</span>
                                    <span className="text-gray-300">ViT-base-patch16</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Face Detection</span>
                                    <span className="text-gray-300">Haar Cascade</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Math Layer</span>
                                    <span className="text-gray-300">2D-FFT (SciPy)</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Privacy</span>
                                    <span className="text-emerald-400">100% Offline</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            <footer className="border-t border-gray-800/50 mt-12">
                <div className="max-w-7xl mx-auto px-6 py-4 text-center text-xs font-mono text-gray-600">
                    DeepShield -- Forensic Verification at the Edge. All processing
                    happens locally on your machine.
                </div>
            </footer>
        </div>
    );
}
