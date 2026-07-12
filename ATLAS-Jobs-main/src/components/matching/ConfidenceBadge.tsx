import React from "react";

export type ConfidenceLevel = "high" | "medium" | "low" | "estimated";

interface ConfidenceBadgeProps {
  level?: ConfidenceLevel | string | null;
}

export function ConfidenceBadge({ level }: ConfidenceBadgeProps) {
  const normLevel = (level || "low").toLowerCase();

  let colorClasses = "text-white/35 bg-white/[0.04] border-white/[0.08]";
  let label = "Estimated";

  if (normLevel === "high") {
    colorClasses = "text-[#00c781] bg-[#00c781]/10 border-[#00c781]/20";
    label = "High Confidence";
  } else if (normLevel === "medium") {
    colorClasses = "text-[#5b73ff] bg-[#5b73ff]/10 border-[#5b73ff]/20";
    label = "Medium Confidence";
  } else if (normLevel === "low") {
    colorClasses = "text-[#ff9800] bg-[#ff9800]/10 border-[#ff9800]/20";
    label = "Low Confidence";
  } else if (normLevel === "estimated") {
    colorClasses = "text-white/40 bg-white/[0.03] border-white/[0.06]";
    label = "Estimated Confidence";
  }

  return (
    <span
      className={`text-[10px] font-mono font-medium px-2 py-0.5 rounded-full border ${colorClasses}`}
      title={`Confidence Level: ${label}`}
    >
      {label}
    </span>
  );
}