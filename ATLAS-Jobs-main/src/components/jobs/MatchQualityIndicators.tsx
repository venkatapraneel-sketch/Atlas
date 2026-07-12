import React from "react";
import { ConfidenceBadge, ConfidenceLevel } from "../matching/ConfidenceBadge";

interface MatchQualityIndicatorsProps {
  matchScore: number;
  confidence?: number;
}

export function MatchQualityIndicators({ matchScore, confidence }: MatchQualityIndicatorsProps) {
  // Map numeric completeness score to categorical confidence level
  const getConfidenceLevel = (score?: number): ConfidenceLevel => {
    if (score == null) return "low";
    if (score >= 85) return "high";
    if (score >= 70) return "medium";
    if (score >= 50) return "low";
    return "estimated";
  };

  const confidenceLevel = getConfidenceLevel(confidence);

  return (
    <div className="flex items-center gap-2">
      <span
        className="text-[10px] font-mono text-[#5b73ff] bg-[#5b73ff]/10 px-2 py-0.5 rounded-full border border-[#5b73ff]/20 font-bold"
        title="How well this resume matches the job's requirements"
      >
        {matchScore.toFixed(1)}% Match
      </span>
      <ConfidenceBadge level={confidenceLevel} />
    </div>
  );
}