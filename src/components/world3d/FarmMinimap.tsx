"use client";

import React from "react";
import { ACTIVITY_ANCHORS, type FarmActivityId } from "./types";

const STATION_META: Record<Exclude<FarmActivityId, "overview">, { short: string }> = {
  gate: { short: "Gate" },
  herd: { short: "Herd" },
  bilona: { short: "Bilona" },
  biogas: { short: "Biogas" },
  soil: { short: "Soil" },
  bhunga: { short: "Bhunga" },
};

// Map world X (-10..10) and Z (-8..10) onto a compact 116x104 SVG estate radar.
function worldToMap(x: number, z: number): [number, number] {
  const mx = 58 + (x / 10.5) * 44;
  const my = 52 + ((z - 0.5) / 9.5) * 40;
  return [Math.max(10, Math.min(106, mx)), Math.max(10, Math.min(94, my))];
}

export default function FarmMinimap({
  activeStation,
  cameraYawRad,
  onSelectStation,
}: {
  activeStation: FarmActivityId;
  cameraYawRad: number;
  onSelectStation: (id: FarmActivityId) => void;
}) {
  const headingDeg = Math.round(((-cameraYawRad * 180) / Math.PI + 360) % 360) % 360;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "6px",
        padding: "8px",
        borderRadius: "16px",
        border: "1px solid rgba(233, 199, 107, 0.34)",
        background: "rgba(9, 28, 17, 0.78)",
        backdropFilter: "blur(10px)",
      }}
      aria-label="Pilani farm minimap and compass"
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          fontSize: "9px",
          fontWeight: 800,
          letterSpacing: "0.14em",
          color: "#f4d47c",
          padding: "0 4px",
        }}
      >
        <span>N · {headingDeg}°</span>
        <button
          type="button"
          onClick={() => onSelectStation("overview")}
          style={{
            background: "transparent",
            border: "none",
            color: "#fff3c0",
            fontSize: "9px",
            fontWeight: 800,
            cursor: "pointer",
            textDecoration: "underline",
          }}
        >
          ALL
        </button>
      </div>
      <svg viewBox="0 0 116 104" width="116" height="104" role="group" aria-label="Jump to farm station">
        <rect x="4" y="4" width="108" height="96" rx="12" fill="rgba(20,56,34,0.65)" stroke="rgba(233,199,107,0.28)" />
        {/* Approach path */}
        <path d="M58 92 Q54 64 58 34" fill="none" stroke="rgba(218,184,114,0.45)" strokeWidth="5" strokeLinecap="round" />
        {/* Compass heading wedge from center */}
        <g transform={`translate(58 50) rotate(${headingDeg})`}>
          <path d="M0 0 L-8 -22 L8 -22 Z" fill="rgba(233,199,107,0.24)" />
          <circle r="3" fill="#e9c76b" />
        </g>
        {ACTIVITY_ANCHORS.map((a) => {
          const [cx, cy] = worldToMap(a.pos[0], a.pos[2]);
          const active = activeStation === a.id;
          const meta = STATION_META[a.id];
          return (
            <g
              key={a.id}
              onClick={() => onSelectStation(a.id)}
              style={{ cursor: "pointer" }}
              role="button"
              tabIndex={0}
              aria-label={`Jump to ${meta.short}`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectStation(a.id);
                }
              }}
            >
              <circle
                cx={cx}
                cy={cy}
                r={active ? 8.5 : 6.5}
                fill={active ? "#e9c76b" : "#123822"}
                stroke={active ? "#fff7dc" : "#e9c76b"}
                strokeWidth="1.4"
              />
              <text
                x={cx}
                y={cy + 2.8}
                textAnchor="middle"
                fontSize="7"
                fill={active ? "#0d2617" : "#fff3c0"}
                fontWeight="700"
              >
                {meta.short[0]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
