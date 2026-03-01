"use client";

import { useState, useEffect, useRef, useCallback } from "react";

export interface DeepShieldMetrics {
    efficientNet_prob: number;
    fft_score: number;
}

export interface FaceBox {
    x: number;
    y: number;
    w: number;
    h: number;
    frameW: number;
    frameH: number;
}

export interface DeepShieldResult {
    overall_risk_score: number;
    classification: "Real" | "Fake" | "No Face";
    metrics: DeepShieldMetrics;
    face_box: FaceBox | null;
    error?: string;
}

export interface VideoTimelineEntry {
    frame_index: number;
    timestamp_sec: number;
    overall_risk_score: number;
    classification: string;
    metrics: DeepShieldMetrics;
}

export interface VideoAnalysisResult {
    filename: string;
    duration_sec: number;
    total_frames: number;
    frames_analyzed: number;
    average_risk_score: number;
    verdict: "Real" | "Fake";
    fake_frame_count: number;
    timeline: VideoTimelineEntry[];
}

interface UseDeepShieldStreamReturn {
    result: DeepShieldResult | null;
    isConnected: boolean;
    history: DeepShieldResult[];
    sendFrame: (base64Frame: string) => void;
    connect: () => void;
    disconnect: () => void;
    videoResult: VideoAnalysisResult | null;
    isAnalyzingVideo: boolean;
    analyzeVideo: (file: File) => Promise<void>;
    isProcessing: boolean;
    totalFrames: number;
}

const WS_URL = "ws://localhost:8000/ws/video-stream";
const API_URL = "http://localhost:8000/api";
const MAX_HISTORY = 50;

export function useDeepShieldStream(): UseDeepShieldStreamReturn {
    const [result, setResult] = useState<DeepShieldResult | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [history, setHistory] = useState<DeepShieldResult[]>([]);
    const [videoResult, setVideoResult] = useState<VideoAnalysisResult | null>(null);
    const [isAnalyzingVideo, setIsAnalyzingVideo] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [totalFrames, setTotalFrames] = useState(0);

    const wsRef = useRef<WebSocket | null>(null);
    const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    const connect = useCallback(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) return;
        const ws = new WebSocket(WS_URL);

        ws.onopen = () => {
            setIsConnected(true);
        };

        ws.onmessage = (event: MessageEvent) => {
            try {
                const data: DeepShieldResult = JSON.parse(event.data);
                setResult(data);
                setIsProcessing(false);
                setTotalFrames((n) => n + 1);
                setHistory((prev) => {
                    const next = [...prev, data];
                    return next.length > MAX_HISTORY ? next.slice(-MAX_HISTORY) : next;
                });
            } catch {
                setIsProcessing(false);
            }
        };

        ws.onclose = () => {
            setIsConnected(false);
            setIsProcessing(false);
            reconnectTimeoutRef.current = setTimeout(() => connect(), 2000);
        };

        ws.onerror = () => ws.close();
        wsRef.current = ws;
    }, []);

    const disconnect = useCallback(() => {
        if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
        wsRef.current?.close();
        wsRef.current = null;
        setIsConnected(false);
        setIsProcessing(false);
    }, []);

    const sendFrame = useCallback((base64Frame: string) => {
        if (wsRef.current?.readyState === WebSocket.OPEN && !isProcessing) {
            setIsProcessing(true);
            wsRef.current.send(JSON.stringify({ frame_base64: base64Frame }));
        }
    }, [isProcessing]);

    const analyzeVideo = useCallback(async (file: File) => {
        setIsAnalyzingVideo(true);
        setVideoResult(null);
        try {
            const formData = new FormData();
            formData.append("file", file);
            const res = await fetch(`${API_URL}/analyze-video`, { method: "POST", body: formData });
            if (!res.ok) throw new Error(`${res.status}`);
            setVideoResult(await res.json());
        } catch (err) {
            console.error("[DeepShield] Video analysis failed:", err);
        } finally {
            setIsAnalyzingVideo(false);
        }
    }, []);

    useEffect(() => {
        connect();
        return () => disconnect();
    }, [connect, disconnect]);

    return {
        result, isConnected, history, sendFrame, connect, disconnect,
        videoResult, isAnalyzingVideo, analyzeVideo, isProcessing, totalFrames,
    };
}
