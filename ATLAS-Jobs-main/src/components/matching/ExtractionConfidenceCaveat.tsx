import React from 'react';

interface ExtractionConfidenceCaveatProps {
  extractionConfidence: { level: 'low' | 'estimated'; reason?: string } | null;
}

export function ExtractionConfidenceCaveat({ extractionConfidence }: ExtractionConfidenceCaveatProps) {
  // Deliberately renders nothing when confidence is HIGH/MEDIUM or absent —
  // this is a caveat for the cases that need one, not a permanent fixture.
  if (!extractionConfidence) return null;

  const message = extractionConfidence.level === 'estimated'
    ? "Some details in this listing couldn't be verified — worth double-checking the requirements yourself."
    : "Some details in this listing were hard to parse clearly — worth a quick look at the original posting.";

  return (
    <p className="text-xs text-amber-600 mt-1" role="note">
      ⚠ {message}
    </p>
  );
}