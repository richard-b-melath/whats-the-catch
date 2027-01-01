import type { ReactNode } from 'react';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const ChevronIcon = () => (
  <Icon>
    <path d="m7.5 5 5 5-5 5" />
  </Icon>
);
export const CopyIcon = () => (
  <Icon>
    <rect x="7" y="7" width="9.5" height="9.5" rx="2.2" />
    <path d="M13 4.9a1.9 1.9 0 0 0-1.6-1.4H5.4a1.9 1.9 0 0 0-1.9 1.9v6A1.9 1.9 0 0 0 4.9 13" />
  </Icon>
);
export const CheckIcon = () => (
  <Icon>
    <path d="m4.5 10.5 3.7 3.7 7.3-8.4" />
  </Icon>
);
export const WarningIcon = () => (
  <Icon>
    <path d="M10 3.6 2.9 16h14.2zM10 8.4v3.4M10 13.9h.01" />
  </Icon>
);
export const MarkerIcon = () => (
  <Icon>
    <path d="m7.2 10.6 6-6.3a1.6 1.6 0 0 1 2.3 0l.4.4a1.6 1.6 0 0 1 0 2.3l-6.3 6-3.1.7z" />
    <path d="M3.5 16.8h13" />
  </Icon>
);
export const ReloadIcon = () => (
  <Icon>
    <path d="M15.8 8.2A6.2 6.2 0 1 0 16.2 11" />
    <path d="M16.3 4.4v3.9h-3.9" />
  </Icon>
);
export const CloseIcon = () => (
  <Icon>
    <path d="m5.5 5.5 9 9m0-9-9 9" />
  </Icon>
);
export const SendIcon = () => (
  <Icon>
    <path d="M10 15.5v-11M5.3 9.2 10 4.5l4.7 4.7" />
  </Icon>
);
