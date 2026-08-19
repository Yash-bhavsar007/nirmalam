import React from 'react';
import { Sparkles, ShieldAlert, AlertTriangle, CheckCircle2 } from 'lucide-react';

const AIEvidenceBadge = ({ aiAnalysis, size = 'md', showConfidence = true }) => {
  if (!aiAnalysis) return null;

  const rec = aiAnalysis.recommendation || 'ACCEPT_FOR_REVIEW';
  const category = aiAnalysis.category || 'Waste';
  const confidence = aiAnalysis.confidence;
  const isDuplicate = aiAnalysis.isDuplicate;
  const isSpoof = aiAnalysis.isSpoof;
  const riskLevel = aiAnalysis.riskLevel || 'low';

  const isSmall = size === 'sm';

  if (isDuplicate) {
    return (
      <span className={`inline-flex items-center gap-1 font-semibold rounded-full bg-rose-50 text-rose-700 border border-rose-200 ${isSmall ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'}`}>
        <ShieldAlert className={isSmall ? 'w-3 h-3 text-rose-600' : 'w-3.5 h-3.5 text-rose-600'} />
        <span>Duplicate Image</span>
      </span>
    );
  }

  if (isSpoof) {
    return (
      <span className={`inline-flex items-center gap-1 font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200 ${isSmall ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'}`}>
        <AlertTriangle className={isSmall ? 'w-3 h-3 text-amber-600' : 'w-3.5 h-3.5 text-amber-600'} />
        <span>Screen Recapture</span>
      </span>
    );
  }

  if (rec === 'FLAG_FOR_REVIEW' || riskLevel === 'high') {
    return (
      <span className={`inline-flex items-center gap-1 font-semibold rounded-full bg-amber-50 text-amber-800 border border-amber-300 ${isSmall ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'}`}>
        <AlertTriangle className={isSmall ? 'w-3 h-3 text-amber-600' : 'w-3.5 h-3.5 text-amber-600'} />
        <span>AI Flagged {confidence ? `(${Math.round(confidence)}%)` : ''}</span>
      </span>
    );
  }

  if (rec === 'REJECT_INVALID_IMAGE') {
    return (
      <span className={`inline-flex items-center gap-1 font-semibold rounded-full bg-rose-50 text-rose-800 border border-rose-300 ${isSmall ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'}`}>
        <AlertTriangle className={isSmall ? 'w-3 h-3 text-rose-600' : 'w-3.5 h-3.5 text-rose-600'} />
        <span>Invalid Image</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 font-semibold rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs ${isSmall ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'}`}>
      <Sparkles className={isSmall ? 'w-3 h-3 text-emerald-600 animate-pulse' : 'w-3.5 h-3.5 text-emerald-600 animate-pulse'} />
      <span>
        AI: {category.charAt(0).toUpperCase() + category.slice(1)}
        {showConfidence && confidence ? ` (${Math.round(confidence)}%)` : ''}
      </span>
    </span>
  );
};

export default AIEvidenceBadge;
