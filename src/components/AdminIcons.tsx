import React from "react";

type IconProps = { className?: string };

const svg = (paths: React.ReactNode, className = "h-4 w-4") => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {paths}
  </svg>
);

export const AdminIcon = {
  overview: (p?: IconProps) => svg(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>, p?.className),
  cube: (p?: IconProps) => svg(<><path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z" /><path d="m3 7 9 5 9-5M12 22V12" /></>, p?.className),
  orders: (p?: IconProps) => svg(<><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18M16 10a4 4 0 0 1-8 0" /></>, p?.className),
  inventory: (p?: IconProps) => svg(<><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5M12 22V12" /></>, p?.className),
  erp: (p?: IconProps) => svg(<><path d="M3 3v18h18" /><path d="M7 16v-5M12 16V8M17 16v-3" /></>, p?.className),
  ops: (p?: IconProps) => svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1Z" /></>, p?.className),
  home: (p?: IconProps) => svg(<><path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" /><path d="M9 22V12h6v10" /></>, p?.className),
  heart: (p?: IconProps) => svg(<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />, p?.className),
  users: (p?: IconProps) => svg(<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>, p?.className),
  support: (p?: IconProps) => svg(<><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01" /></>, p?.className),
  mail: (p?: IconProps) => svg(<><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></>, p?.className),
  message: (p?: IconProps) => svg(<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />, p?.className),
  sparkles: (p?: IconProps) => svg(<><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="M19 3v4M21 5h-4" /></>, p?.className),
  bot: (p?: IconProps) => svg(<><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 4v4M8 14h.01M16 14h.01M2 14h2M20 14h2" /></>, p?.className),
  target: (p?: IconProps) => svg(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>, p?.className),
  book: (p?: IconProps) => svg(<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" /></>, p?.className),
  workflow: (p?: IconProps) => svg(<><rect x="3" y="3" width="6" height="6" rx="1" /><rect x="15" y="15" width="6" height="6" rx="1" /><path d="M6 9v6a3 3 0 0 0 3 3h6M18 15V9a3 3 0 0 0-3-3H9" /></>, p?.className),
  activity: (p?: IconProps) => svg(<path d="M22 12h-4l-3 9L9 3l-3 9H2" />, p?.className),
  shield: (p?: IconProps) => svg(<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></>, p?.className),
  code: (p?: IconProps) => svg(<><path d="m16 18 6-6-6-6M8 6l-6 6 6 6" /></>, p?.className),
  key: (p?: IconProps) => svg(<><circle cx="7.5" cy="15.5" r="5.5" /><path d="m21 2-9.6 9.6M15.5 7.5l3 3" /></>, p?.className),
  file: (p?: IconProps) => svg(<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></>, p?.className),
  search: (p?: IconProps) => svg(<><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>, p?.className),
  sun: (p?: IconProps) => svg(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></>, p?.className),
  moon: (p?: IconProps) => svg(<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />, p?.className),
  logout: (p?: IconProps) => svg(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></>, p?.className),
  external: (p?: IconProps) => svg(<><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></>, p?.className),
  refresh: (p?: IconProps) => svg(<><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8M21 3v5h-5" /></>, p?.className),
  menu: (p?: IconProps) => svg(<path d="M4 6h16M4 12h16M4 18h16" />, p?.className),
  close: (p?: IconProps) => svg(<path d="M18 6 6 18M6 6l12 12" />, p?.className),
  arrowRight: (p?: IconProps) => svg(<path d="M5 12h14m-6-6 6 6-6 6" />, p?.className),
  play: (p?: IconProps) => svg(<polygon points="6 3 20 12 6 21 6 3" />, p?.className),
  rupee: (p?: IconProps) => svg(<><path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a4 4 0 0 0 0-8" /></>, p?.className),
  check: (p?: IconProps) => svg(<path d="m5 13 4 4L19 7" />, p?.className),
};
