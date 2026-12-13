import React from "react";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  iconOnly?: boolean;
}

export default function BrandLogo({ size = "md", iconOnly = false }: BrandLogoProps) {
  const iconDims =
    size === "sm" ? "w-7 h-7" : size === "lg" ? "w-10 h-10" : "w-8 h-8";
  const textSize =
    size === "sm" ? "text-lg" : size === "lg" ? "text-2xl" : "text-xl";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDims} shrink-0`}
        aria-hidden="true"
      >
        <rect
          x="4"
          y="4"
          width="7"
          height="32"
          rx="2"
          className="fill-[#0F2942] dark:fill-white transition-colors"
        />
        <path
          d="M14 4H22.5C28.85 4 33 8.15 33 14C33 19.85 28.85 24 22.5 24H14V17.5H22C24.76 17.5 26.5 16.1 26.5 14C26.5 11.9 24.76 10.5 22 10.5H14V4Z"
          className="fill-[#0D9488] dark:fill-teal-400 transition-colors"
        />
        <path
          d="M18.5 24L28.5 36H36.5L25.5 23.2L18.5 24Z"
          className="fill-[#0F2942] dark:fill-white transition-colors"
        />
      </svg>
      {!iconOnly && (
        <span
          className={`${textSize} font-bold tracking-tight text-[#0F2942] dark:text-white transition-colors`}
        >
          Rish<span className="text-[#0D9488] dark:text-teal-400">Health</span>
        </span>
      )}
    </span>
  );
}
