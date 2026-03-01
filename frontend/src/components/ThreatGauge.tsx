"use client";

import React from "react";

interface ThreatGaugeProps {
    score: number;
    label: "Real" | "Fake" | string;
}

function getScoreColor(score: number): string {
    if (score <= 30) return "#22c55e";
    if (score <= 60) return "#eab308";
    return "#ef4444";
}

function getScoreGlow(score: number): string {
    if (score <= 30) return "0 0 30px rgba(34,197,94,0.4)";
    if (score <= 60) return "0 0 30px rgba(234,179,8,0.4)";
    return "0 0 30px rgba(239,68,68,0.5)";
}

const ThreatGauge: React.FC<ThreatGaugeProps> = ({ score, label }) => {
    const radius = 80;
    const circumference = 2 * Math.PI * radius;
    const arcFraction = 0.75;
    const arcLength = circumference * arcFraction;

    const filledLength = (score / 100) * arcLength;
    const emptyLength = arcLength - filledLength;

    const color = getScoreColor(score);
    const glow = getScoreGlow(score);

    return (
        <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-gray-900/60 border border-gray-700/50 backdrop-blur-sm">
            <h3 className="text-sm font-mono uppercase tracking-widest text-gray-400 mb-4">
                Threat Level
            </h3>

            <div className="relative w-[200px] h-[200px]" style={{ filter: `drop-shadow(${glow})` }}>
                <svg
                    viewBox="0 0 200 200"
                    className="w-full h-full -rotate-[225deg]"
                >
                    <circle
                        cx="100"
                        cy="100"
                        r={radius}
                        fill="none"
                        stroke="#1f2937"
                        strokeWidth="12"
                        strokeDasharray={`${arcLength} ${circumference - arcLength}`}
                        strokeLinecap="round"
                    />
                    <circle
                        cx="100"
                        cy="100"
                        r={radius}
                        fill="none"
                        stroke={color}
                        strokeWidth="12"
                        strokeDasharray={`${filledLength} ${emptyLength + (circumference - arcLength)}`}
                        strokeLinecap="round"
                        className="transition-all duration-500 ease-out"
                    />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span
                        className="text-5xl font-bold font-mono transition-colors duration-500"
                        style={{ color }}
                    >
                        {Math.round(score)}
                    </span>
                    <span className="text-xs text-gray-500 font-mono mt-1">
                        PERCENT
                    </span>
                </div>
            </div>

            <div
                className={`mt-4 px-4 py-1.5 rounded-full text-sm font-mono font-bold uppercase tracking-wider border ${label === "Fake"
                    ? "bg-red-500/10 text-red-400 border-red-500/30"
                    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                    }`}
            >
                {label}
            </div>
        </div>
    );
};

export default ThreatGauge;
