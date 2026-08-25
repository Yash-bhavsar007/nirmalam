import React from 'react';
import {
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Activity,
  CheckCircle2,
  XCircle,
  Eye,
  Camera,
  Layers,
  Copy,
  Sliders,
  Cpu
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const AIEvidenceInspector = ({ aiAnalysis }) => {
  const { t } = useLanguage();

  if (!aiAnalysis) {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500 font-medium">
        {t('common.noData', 'Evidence analysis data not available for this record.')}
      </div>
    );
  }

  const {
    recommendation = 'ACCEPT_FOR_REVIEW',
    summary,
    category = 'Unknown',
    confidence,
    riskScore = 0.0,
    riskLevel = 'low',
    isDuplicate = false,
    isSpoof = false,
    probabilities = {},
    quality = 'good',
    qualityScore = 1.0,
    checks = {},
    antiSpoofing = {},
    duplicateCheck = {},
    riskFactors = [],
    processingTimeMs = 0
  } = aiAnalysis;

  const isAccept = recommendation === 'ACCEPT_FOR_REVIEW';
  const isFlag = recommendation === 'FLAG_FOR_REVIEW';
  const isReject = recommendation === 'REJECT_INVALID_IMAGE';

  // Sort probability classes descending
  const probEntries = Object.entries(probabilities)
    .filter(([_, val]) => typeof val === 'number')
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
      
      {/* Top Header & Recommendation Banner */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 shadow-2xs shrink-0">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2 font-heading">
              {t('aiEvidence.title', 'Evidence Verification Analysis')}
            </h4>
            <p className="text-[11px] text-slate-500 font-medium hidden sm:block">
              {t('aiEvidence.subtitle', 'Automated image verification, waste classification, anti-spoofing & fraud check')}
            </p>
          </div>
        </div>
        {processingTimeMs > 0 && (
          <span className="text-[11px] text-slate-400 font-mono shrink-0">
            {processingTimeMs}ms
          </span>
        )}
      </div>

      {/* Recommendation Card */}
      <div
        className={`p-3.5 sm:p-4 rounded-2xl border flex items-start gap-3 shadow-2xs ${
          isAccept
            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
            : isFlag
            ? 'bg-amber-50/80 border-amber-200 text-amber-950'
            : 'bg-rose-50/80 border-rose-200 text-rose-950'
        }`}
      >
        <div className="mt-0.5 shrink-0">
          {isAccept ? (
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
          ) : isFlag ? (
            <ShieldAlert className="w-5 h-5 text-amber-600" />
          ) : (
            <XCircle className="w-5 h-5 text-rose-600" />
          )}
        </div>
        <div className="flex-1 text-xs space-y-1">
          <div className="flex items-center justify-between flex-wrap gap-1">
            <span className="font-bold uppercase tracking-wider text-[10px] sm:text-[11px] font-heading">
              {t('aiEvidence.recommendation', 'AI Recommendation')}: {
                isAccept ? t('aiEvidence.accept', 'ACCEPT FOR REVIEW') :
                isFlag ? t('aiEvidence.flag', 'FLAG FOR MANUAL REVIEW') :
                t('aiEvidence.reject', 'REJECT INVALID EVIDENCE')
              }
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-2xs ${
                riskLevel === 'low'
                  ? 'bg-emerald-200/70 text-emerald-800'
                  : riskLevel === 'medium'
                  ? 'bg-amber-200/70 text-amber-800'
                  : 'bg-rose-200/70 text-rose-800'
              }`}
            >
              {t('aiEvidence.riskScore', 'Risk')}: {riskLevel.toUpperCase()} ({(riskScore * 100).toFixed(0)}%)
            </span>
          </div>
          <p className="text-slate-700 leading-relaxed font-medium text-[11px] sm:text-xs">
            {summary ||
              (isAccept
                ? 'Image passes quality checks and exhibits high-confidence waste material evidence.'
                : isFlag
                ? 'Waste detected, but suspicious patterns or quality warnings require human inspection.'
                : 'Image failed quality criteria or lacks recognizable waste evidence.')}
          </p>
        </div>
      </div>

      {/* Grid of Core Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 text-xs">
        
        {/* Metric 1: Detected Category */}
        <div className="p-3 sm:p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/60 shadow-2xs">
          <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">Detected Category</span>
          <span className="font-bold text-slate-900 capitalize mt-1 block text-xs sm:text-sm font-heading truncate">
            {t(`wasteTypes.${category}`, category)}
          </span>
          {confidence && (
            <span className="text-[10px] text-emerald-700 font-bold mt-0.5 inline-block">
              {Math.round(confidence)}% {t('aiEvidence.confidence', 'Confidence')}
            </span>
          )}
        </div>

        {/* Metric 2: Image Quality */}
        <div className="p-3 sm:p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/60 shadow-2xs">
          <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">Image Quality</span>
          <span className="font-bold text-slate-900 capitalize mt-1 block text-xs sm:text-sm font-heading">
            {quality}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 inline-block font-mono">
            Blur: {checks.blur_score ? Math.round(checks.blur_score) : 'Optimal'}
          </span>
        </div>

        {/* Metric 3: Anti-Spoofing / Authenticity */}
        <div className="p-3 sm:p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/60 shadow-2xs">
          <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">{t('aiEvidence.antiSpoofing', 'Authenticity')}</span>
          <span
            className={`font-bold mt-1 block text-xs sm:text-sm font-heading ${
              isSpoof ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {isSpoof ? 'Screen Suspect' : 'Live Camera'}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 inline-block font-mono">
            {antiSpoofing.has_camera_exif ? 'EXIF Verified' : 'Standard Web'}
          </span>
        </div>

        {/* Metric 4: Duplicate Status */}
        <div className="p-3 sm:p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/60 shadow-2xs">
          <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">{t('aiEvidence.duplicateCheck', 'Duplicate Check')}</span>
          <span
            className={`font-bold mt-1 block text-xs sm:text-sm font-heading ${
              isDuplicate ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {isDuplicate ? 'Duplicate Found' : 'Unique (dHash)'}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 inline-block font-mono">
            Sim: {duplicateCheck.similarity_score ? `${(duplicateCheck.similarity_score * 100).toFixed(0)}%` : '0%'}
          </span>
        </div>

      </div>

      {/* Probabilities Distribution Breakdown */}
      {probEntries.length > 0 && (
        <div className="p-3.5 sm:p-4 bg-slate-50/80 rounded-2xl border border-slate-200/60 space-y-2.5">
          <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center justify-between">
            <span>{t('aiEvidence.probabilities', 'Material Classification Distribution')}</span>
            <span className="text-[10px] text-slate-400 font-mono">Top Predictions</span>
          </h5>
          <div className="space-y-2">
            {probEntries.slice(0, 4).map(([label, pct]) => (
              <div key={label} className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-800">{t(`wasteTypes.${label}`, label)}</span>
                  <span className="font-bold text-slate-900 font-mono">{pct.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      pct > 60
                        ? 'bg-emerald-500'
                        : pct > 20
                        ? 'bg-sky-500'
                        : 'bg-slate-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Risk Factors Bullet Points */}
      {riskFactors.length > 0 && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-xs shadow-2xs">
          <span className="font-bold text-amber-900 flex items-center gap-1.5 mb-1.5 font-heading">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Identified Risk Factors ({riskFactors.length})
          </span>
          <ul className="list-disc list-inside space-y-1 text-amber-800 text-[11px] font-medium">
            {riskFactors.map((rf, idx) => (
              <li key={idx}>{rf}</li>
            ))}
          </ul>
        </div>
      )}

    </div>
  );
};

export default AIEvidenceInspector;
