"use client";

import React, { useRef, useCallback, useEffect } from "react";
import Webcam from "react-webcam";
import type { FaceBox } from "@/hooks/useDeepShieldStream";

interface ScannerViewportProps {
    onFrame: (base64Frame: string) => void;
    faceBox?: FaceBox | null;
    isConnected: boolean;
    classification?: string;
    isProcessing?: boolean;
    riskScore?: number;
}

const ScannerViewport: React.FC<ScannerViewportProps> = ({
    onFrame,
    faceBox,
    isConnected,
    classification,
    isProcessing = false,
    riskScore = 0,
}) => {
    const webcamRef = useRef<Webcam>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        if (isConnected) {
            intervalRef.current = setInterval(() => {
                if (webcamRef.current && !isProcessing) {
                    const screenshot = webcamRef.current.getScreenshot();
                    if (screenshot) {
                        const base64Data = screenshot.split(",")[1];
                        if (base64Data) onFrame(base64Data);
                    }
                }
            }, 300);
        }
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, [isConnected, isProcessing, onFrame]);

    const drawOverlay = useCallback(() => {
        const canvas = canvasRef.current;
        const video = webcamRef.current?.video;
        if (!canvas || !video) return;

        const rect = video.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (!faceBox) return;

        const scaleX = rect.width / faceBox.frameW;
        const scaleY = rect.height / faceBox.frameH;
        const bx = faceBox.x * scaleX;
        const by = faceBox.y * scaleY;
        const bw = faceBox.w * scaleX;
        const bh = faceBox.h * scaleY;

        const isFake = classification === "Fake";
        const color = isFake ? "#ef4444" : "#00ff88";

        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, bw, bh);

        ctx.strokeStyle = `${color}40`;
        ctx.lineWidth = 1;
        for (let i = 0; i < bw; i += 14) {
            ctx.beginPath();
            ctx.moveTo(bx + i, by);
            ctx.lineTo(bx + i, by + bh);
            ctx.stroke();
        }
        for (let j = 0; j < bh; j += 14) {
            ctx.beginPath();
            ctx.moveTo(bx, by + j);
            ctx.lineTo(bx + bw, by + j);
            ctx.stroke();
        }

        const bl = Math.min(bw, bh) * 0.25;
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(bx, by + bl); ctx.lineTo(bx, by); ctx.lineTo(bx + bl, by); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx + bw - bl, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + bl); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx, by + bh - bl); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + bl, by + bh); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx + bw - bl, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - bl); ctx.stroke();

        ctx.font = "bold 11px monospace";
        ctx.fillStyle = color;
        const label = isFake ? "⚠ FAKE DETECTED" : "FACE DETECTED";
        ctx.fillText(label, bx, by - 8);

        ctx.font = "bold 13px monospace";
        const scoreText = `${riskScore.toFixed(0)}%`;
        const tw = ctx.measureText(scoreText).width;
        ctx.fillStyle = `${color}30`;
        ctx.fillRect(bx + bw - tw - 12, by + 4, tw + 8, 20);
        ctx.fillStyle = color;
        ctx.fillText(scoreText, bx + bw - tw - 8, by + 18);
    }, [faceBox, classification, riskScore]);

    useEffect(() => {
        drawOverlay();
    }, [drawOverlay]);

    const videoConstraints: MediaTrackConstraints = {
        width: 640,
        height: 480,
        facingMode: "user",
    };

    const borderColor =
        classification === "Fake"
            ? "border-red-500/60 shadow-[0_0_40px_rgba(239,68,68,0.15)]"
            : classification === "No Face"
                ? "border-yellow-500/30"
                : "border-cyan-500/30 shadow-[0_0_40px_rgba(0,255,255,0.08)]";

    return (
        <div className={`relative w-full aspect-[4/3] rounded-2xl overflow-hidden border ${borderColor} bg-black transition-all duration-500`}>
            <Webcam
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                screenshotQuality={0.5}
                videoConstraints={videoConstraints}
                className="absolute inset-0 w-full h-full object-cover"
            />

            <canvas
                ref={canvasRef}
                className="absolute inset-0 w-full h-full pointer-events-none"
            />

            <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-3 left-3 w-8 h-8 border-t-2 border-l-2 border-cyan-400/70" />
                <div className="absolute top-3 right-3 w-8 h-8 border-t-2 border-r-2 border-cyan-400/70" />
                <div className="absolute bottom-3 left-3 w-8 h-8 border-b-2 border-l-2 border-cyan-400/70" />
                <div className="absolute bottom-3 right-3 w-8 h-8 border-b-2 border-r-2 border-cyan-400/70" />
            </div>

            <div className="absolute top-4 right-4 z-10">
                <div
                    className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono backdrop-blur-md ${isConnected
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                        : "bg-red-500/20 text-red-300 border border-red-500/40"
                        }`}
                >
                    <span
                        className={`w-2 h-2 rounded-full ${isConnected ? "bg-emerald-400 animate-pulse" : "bg-red-400"
                            }`}
                    />
                    {isConnected ? "SCANNING" : "OFFLINE"}
                </div>
            </div>

            {classification && classification !== "No Face" && (
                <div className="absolute top-4 left-4 z-10">
                    <div
                        className={`px-3 py-1 rounded-full text-xs font-mono font-bold backdrop-blur-md ${classification === "Fake"
                            ? "bg-red-500/20 text-red-300 border border-red-500/40"
                            : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            }`}
                    >
                        {classification.toUpperCase()}
                    </div>
                </div>
            )}
        </div>
    );
};

export default ScannerViewport;
