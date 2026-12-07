"use client";

import React from "react";

export function CinematicSvgDefs() {
  return (
    <svg width="0" height="0" className="lado-cine-svg-defs" aria-hidden="true">
      <defs>
        <linearGradient id="ladoGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff4c4" />
          <stop offset="45%" stopColor="#f2cf72" />
          <stop offset="100%" stopColor="#b88428" />
        </linearGradient>
        <linearGradient id="ladoGoldDeep" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#946519" />
          <stop offset="100%" stopColor="#5a3b08" />
        </linearGradient>
        <linearGradient id="ladoForestGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1b4d31" />
          <stop offset="100%" stopColor="#0c2617" />
        </linearGradient>
      </defs>
    </svg>
  );
}

type IconProps = {
  className?: string;
  size?: number;
};

export function NavGridIcon({ className = "", size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={`lado-ai lado-ai-grid ${className}`} aria-hidden="true">
      <rect x="4" y="4" width="8.5" height="8.5" rx="2.2" fill="url(#ladoGoldGrad)" className="ai-p1" />
      <rect x="15.5" y="4" width="8.5" height="8.5" rx="2.2" fill="url(#ladoGoldGrad)" opacity="0.88" className="ai-p2" />
      <rect x="4" y="15.5" height="8.5" width="8.5" rx="2.2" fill="url(#ladoGoldGrad)" opacity="0.88" className="ai-p2" />
      <rect x="15.5" y="15.5" width="8.5" height="8.5" rx="2.2" fill="url(#ladoGoldGrad)" className="ai-p1" />
    </svg>
  );
}

export function NavFarmIcon({ className = "", size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={`lado-ai lado-ai-farm ${className}`} aria-hidden="true">
      <path d="M5 20c3-6 7-10 9-13 2 3 6 7 9 13" stroke="url(#ladoGoldGrad)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 7v15" stroke="url(#ladoGoldGrad)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="14" cy="5.5" r="2" fill="url(#ladoGoldGrad)" className="ai-halo" />
      <path d="M8 22h12" stroke="url(#ladoGoldGrad)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function NavStoryIcon({ className = "", size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={`lado-ai lado-ai-story ${className}`} aria-hidden="true">
      <path d="M5 7.5C5 6.4 5.9 5.5 7 5.5h5.5c1 0 1.5.7 1.5 1.5v14.5c0-.8-.7-1.5-1.5-1.5H7c-1.1 0-2 .9-2 2V7.5Z" stroke="url(#ladoGoldGrad)" strokeWidth="1.8" />
      <path d="M23 7.5c0-1.1-.9-2-2-2h-5.5c-1 0-1.5.7-1.5 1.5v14.5c0-.8.7-1.5 1.5-1.5H21c1.1 0 2 .9 2 2V7.5Z" stroke="url(#ladoGoldGrad)" strokeWidth="1.8" />
      <path d="M8 10h3M8 13.5h3M17 10h3M17 13.5h3" stroke="url(#ladoGoldGrad)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function NavTraceIcon({ className = "", size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={`lado-ai lado-ai-flask ${className}`} aria-hidden="true">
      <path d="M10.5 4.5h7M12 4.5v5.8l-5.2 9.2A2.5 2.5 0 0 0 9 23h10a2.5 2.5 0 0 0 2.2-3.5L16 10.3V4.5" stroke="url(#ladoGoldGrad)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.6 17.5h10.8" stroke="url(#ladoGoldGrad)" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12.5" cy="19.8" r="1.1" fill="url(#ladoGoldGrad)" className="ai-bubble-1" />
      <circle cx="15.8" cy="18.8" r="0.9" fill="url(#ladoGoldGrad)" className="ai-bubble-2" />
    </svg>
  );
}

export function NavAccountIcon({ className = "", size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={`lado-ai ${className}`} aria-hidden="true">
      <circle cx="14" cy="10" r="4" stroke="url(#ladoGoldGrad)" strokeWidth="1.9" />
      <path d="M6.5 22.5c1.5-3.6 4.4-5.2 7.5-5.2s6 1.6 7.5 5.2" stroke="url(#ladoGoldGrad)" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function NavBagIcon({ className = "", size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={`lado-ai ${className}`} aria-hidden="true">
      <path d="M6.5 10h15l-1.2 12a2 2 0 0 1-2 1.8H9.7a2 2 0 0 1-2-1.8L6.5 10Z" stroke="url(#ladoGoldGrad)" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M10.5 10V8a3.5 3.5 0 0 1 7 0v2" stroke="url(#ladoGoldGrad)" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function NavCommunityIcon({ className = "", size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={`lado-ai ${className}`} aria-hidden="true">
      <circle cx="10.5" cy="11" r="3" stroke="url(#ladoGoldGrad)" strokeWidth="1.8" />
      <circle cx="18" cy="12" r="2.5" stroke="url(#ladoGoldGrad)" strokeWidth="1.7" />
      <path d="M4.8 21.5c1.1-3 3.3-4.3 5.7-4.3s4.6 1.3 5.7 4.3" stroke="url(#ladoGoldGrad)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16.5 17.8c2-.2 4.1.9 5.2 3.7" stroke="url(#ladoGoldGrad)" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function GheeBowlAnimatedIcon({ className = "", size = 44 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" className={`lado-ai lado-ai-ghee ${className}`} aria-hidden="true">
      <path d="M21 15c0-3 2.5-4.5 2.5-7.5M28 14c0-3 2.5-4.5 2.5-7.5M35 15c0-3 2.5-4.5 2.5-7.5" stroke="url(#ladoGoldGrad)" strokeWidth="1.8" strokeLinecap="round" className="ai-steam" />
      <ellipse cx="28" cy="25" rx="17" ry="5.5" fill="url(#ladoGoldGrad)" opacity="0.28" stroke="url(#ladoGoldGrad)" strokeWidth="1.8" />
      <path d="M11 25c0 10.5 6.8 18.5 17 18.5S45 35.5 45 25" fill="url(#ladoGoldDeep)" fillOpacity="0.22" stroke="url(#ladoGoldGrad)" strokeWidth="2" />
      <path d="M18 44.5h20" stroke="url(#ladoGoldGrad)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M20 25c2.8-1.4 5.5 1.4 8.2 0s5.3-1.4 8 0" stroke="#fff3c0" strokeWidth="1.6" strokeLinecap="round" className="ai-swirl" />
    </svg>
  );
}

export function BilonaChurnAnimatedIcon({ className = "", size = 44 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" className={`lado-ai lado-ai-churn ${className}`} aria-hidden="true">
      <path d="M28 7v26" stroke="url(#ladoGoldGrad)" strokeWidth="2.4" strokeLinecap="round" className="ai-churn-rod" />
      <path d="M22 10h12" stroke="url(#ladoGoldGrad)" strokeWidth="2.2" strokeLinecap="round" className="ai-churn-rod" />
      <path d="M15 24h26l-2.5 16.5A4 4 0 0 1 34.5 44h-13a4 4 0 0 1-4-3.5L15 24Z" stroke="url(#ladoGoldGrad)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M19 31c3-1.5 6 1.5 9 0s6-1.5 9 0" stroke="#fff3c0" strokeWidth="1.6" strokeLinecap="round" className="ai-swirl" />
    </svg>
  );
}

export function DhoopSmokeAnimatedIcon({ className = "", size = 44 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" className={`lado-ai lado-ai-dhoop ${className}`} aria-hidden="true">
      <path d="M24 22c-2.5-3.5 2.5-6 0-9.5M31 21c-2.5-3.5 2.5-6 0-9.5" stroke="#fff3c0" strokeWidth="1.7" strokeLinecap="round" className="ai-steam" />
      <path d="M28 24l-5 14h10l-5-14Z" fill="url(#ladoGoldGrad)" fillOpacity="0.35" stroke="url(#ladoGoldGrad)" strokeWidth="2" strokeLinejoin="round" />
      <ellipse cx="28" cy="40" rx="14" ry="3.5" stroke="url(#ladoGoldGrad)" strokeWidth="1.9" />
    </svg>
  );
}

export function SoilSproutAnimatedIcon({ className = "", size = 44 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" className={`lado-ai lado-ai-sprout ${className}`} aria-hidden="true">
      <path d="M28 38V21" stroke="url(#ladoGoldGrad)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M28 27c-8 0-12-5-12-11 6 0 12 4 12 11Z" fill="url(#ladoGoldGrad)" fillOpacity="0.28" stroke="url(#ladoGoldGrad)" strokeWidth="1.9" strokeLinejoin="round" className="ai-leaf-l" />
      <path d="M28 23c8 0 12-5 12-11-6 0-12 4-12 11Z" fill="url(#ladoGoldGrad)" fillOpacity="0.28" stroke="url(#ladoGoldGrad)" strokeWidth="1.9" strokeLinejoin="round" className="ai-leaf-r" />
      <path d="M13 42c4-3 9-4 15-4s11 1 15 4" stroke="url(#ladoGoldGrad)" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function TharparkarCrestIcon({ className = "", size = 44 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" className={`lado-ai lado-ai-cow ${className}`} aria-hidden="true">
      <circle cx="28" cy="28" r="19" stroke="url(#ladoGoldGrad)" strokeWidth="1.4" strokeDasharray="3 3" className="ai-halo" />
      <path d="M16 20c-2-4-1-8 2-10-1 3 1 6 4 7" stroke="url(#ladoGoldGrad)" strokeWidth="2" strokeLinecap="round" />
      <path d="M40 20c2-4 1-8-2-10 1 3-1 6-4 7" stroke="url(#ladoGoldGrad)" strokeWidth="2" strokeLinecap="round" />
      <path d="M19 20c0-3 4-5 9-5s9 2 9 5l-2.5 14a7 7 0 0 1-13 0L19 20Z" stroke="url(#ladoGoldGrad)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="24" cy="25" r="1.3" fill="url(#ladoGoldGrad)" />
      <circle cx="32" cy="25" r="1.3" fill="url(#ladoGoldGrad)" />
      <ellipse cx="28" cy="34" rx="5.5" ry="3.2" stroke="url(#ladoGoldGrad)" strokeWidth="1.6" />
    </svg>
  );
}

export function PilaniSunOrbIcon({ className = "", size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="4.5" fill="currentColor" />
      <path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function PilaniMoonOrbIcon({ className = "", size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" fill="currentColor" />
    </svg>
  );
}
