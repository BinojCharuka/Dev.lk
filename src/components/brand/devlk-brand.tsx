import React from "react";

export function DevLKIcon({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M116 86 H252 C356 86 424 153 424 256 C424 359 356 426 252 426 H116 Z"
        fill="#101312"
      />
      <path
        d="M210 176 H250 C302 176 334 207 334 256 C334 305 302 336 250 336 H210 Z"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="25"
        strokeLinejoin="round"
      />
      <path
        d="M236 226 L264 256 L236 286"
        fill="none"
        stroke="#B7F34A"
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M276 286 H309"
        fill="none"
        stroke="#B7F34A"
        strokeWidth="22"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * DevLK wordmark following BRAND-GUIDE.md:
 * - Light background: `Dev` #101312, `LK` #B7F34A
 * - Dark background: `Dev` #FFFFFF, `LK` #B7F34A
 */
export function DevLKWordmark({ className = "h-6 w-auto" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 820 300"
      className={className}
      role="img"
      aria-label="DevLK"
    >
      <g
        fontFamily="var(--font-heading), Space Grotesk, Inter, Arial, sans-serif"
        fontWeight="700"
        fontSize="220"
        letterSpacing="-10"
      >
        <text x="20" y="224" className="fill-[#101312] dark:fill-[#FFFFFF]">
          Dev
        </text>
        <text x="415" y="224" fill="#B7F34A">
          LK
        </text>
      </g>
      <rect x="20" y="256" width="84" height="9" rx="4.5" fill="#B7F34A" />
    </svg>
  );
}
