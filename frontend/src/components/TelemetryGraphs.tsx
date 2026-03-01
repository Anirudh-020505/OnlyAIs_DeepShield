"use client";

import React from "react";
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
} from "recharts";
import type { DeepShieldResult } from "@/hooks/useDeepShieldStream";

interface TelemetryGraphsProps {
    history: DeepShieldResult[];
}

const TelemetryGraphs: React.FC<TelemetryGraphsProps> = ({ history }) => {
    const chartData = history.map((item, index) => ({
        frame: index + 1,
        spatial: parseFloat((item.metrics.efficientNet_prob * 100).toFixed(1)),
        spectral: parseFloat((item.metrics.fft_score * 100).toFixed(1)),
    }));

    return (
        <div className="w-full p-6 rounded-2xl bg-gray-900/60 border border-gray-700/50 backdrop-blur-sm">
            <h3 className="text-sm font-mono uppercase tracking-widest text-gray-400 mb-4">
                Live Telemetry -- Dual-Layer Scores
            </h3>

            <ResponsiveContainer width="100%" height={260}>
                <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                    <XAxis
                        dataKey="frame"
                        stroke="#4b5563"
                        tick={{ fill: "#6b7280", fontSize: 11 }}
                        tickLine={false}
                    />
                    <YAxis
                        domain={[0, 100]}
                        stroke="#4b5563"
                        tick={{ fill: "#6b7280", fontSize: 11 }}
                        tickLine={false}
                    />
                    <Tooltip
                        contentStyle={{
                            backgroundColor: "#111827",
                            border: "1px solid #374151",
                            borderRadius: "8px",
                            color: "#e5e7eb",
                            fontFamily: "monospace",
                            fontSize: "12px",
                        }}
                        labelFormatter={(value) => `Frame ${value}`}
                    />
                    <Legend
                        wrapperStyle={{
                            fontFamily: "monospace",
                            fontSize: "12px",
                            color: "#9ca3af",
                        }}
                    />
                    <Line
                        type="monotone"
                        dataKey="spatial"
                        name="AI Spatial Score"
                        stroke="#06b6d4"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4, fill: "#06b6d4" }}
                    />
                    <Line
                        type="monotone"
                        dataKey="spectral"
                        name="FFT Spectral Score"
                        stroke="#8b5cf6"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4, fill: "#8b5cf6" }}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
};

export default TelemetryGraphs;
