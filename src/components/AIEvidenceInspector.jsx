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

const AIEvidenceInspector = ({ aiAnalysis }) => {
  if (!aiAnalysis) {
    return (
      <div className="p-4 rounded-[10px] bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
        AI analysis data not available for this record.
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
    <div className="space-y-4 rounded-[12px] border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
      
      {/* Top Header & Recommendation Banner */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
            <Cpu className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              EcoSync AI Vision Evidence Analysis
              <span className="text-[10px] font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                YOLOv8 + MobileNetV2
              </span>
            </h4>
            <p className="text-xs text-slate-500">
              Automated image verification, waste classification, anti-spoofing & fraud check
            </p>
          </div>
        </div>
        {processingTimeMs > 0 && (
          <span className="text-[11px] text-slate-400 font-mono">
            {processingTimeMs}ms
          </span>
        )}
      </div>

      {/* Recommendation Card */}
      <div
        className={`p-3.5 rounded-[10px] border flex items-start gap-3 ${
          isAccept
            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
            : isFlag
            ? 'bg-amber-50/80 border-amber-200 text-amber-900'
            : 'bg-rose-50/80 border-rose-200 text-rose-900'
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
            <span className="font-bold uppercase tracking-wider text-[11px]">
              AI Recommendation: {recommendation.replace(/_/g, ' ')}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                riskLevel === 'low'
                  ? 'bg-emerald-200/60 text-emerald-800'
                  : riskLevel === 'medium'
                  ? 'bg-amber-200/60 text-amber-800'
                  : 'bg-rose-200/60 text-rose-800'
              }`}
            >
              Risk Level: {riskLevel.toUpperCase()} ({(riskScore * 100).toFixed(0)}%)
            </span>
          </div>
          <p className="text-slate-700 leading-relaxed">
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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        
        {/* Metric 1: Detected Category */}
        <div className="p-3 bg-slate-50 rounded-[8px] border border-slate-100">
          <span className="text-slate-500 block text-[11px]">Detected Category</span>
          <span className="font-bold text-slate-800 capitalize mt-0.5 block text-sm">
            {category}
          </span>
          {confidence && (
            <span className="text-[10px] text-emerald-600 font-semibold mt-0.5 inline-block">
              {Math.round(confidence)}% Confidence
            </span>
          )}
        </div>

        {/* Metric 2: Image Quality */}
        <div className="p-3 bg-slate-50 rounded-[8px] border border-slate-100">
          <span className="text-slate-500 block text-[11px]">Image Quality</span>
          <span className="font-bold text-slate-800 capitalize mt-0.5 block text-sm">
            {quality}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 inline-block">
            Blur: {checks.blur_score ? Math.round(checks.blur_score) : 'Optimal'}
          </span>
        </div>

        {/* Metric 3: Anti-Spoofing / Authenticity */}
        <div className="p-3 bg-slate-50 rounded-[8px] border border-slate-100">
          <span className="text-slate-500 block text-[11px]">Authenticity</span>
          <span
            className={`font-bold mt-0.5 block text-sm ${
              isSpoof ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {isSpoof ? 'Screen Suspect' : 'Live Camera'}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 inline-block">
            {antiSpoofing.has_camera_exif ? 'EXIF Verified' : 'Standard Web'}
          </span>
        </div>

        {/* Metric 4: Duplicate Status */}
        <div className="p-3 bg-slate-50 rounded-[8px] border border-slate-100">
          <span className="text-slate-500 block text-[11px]">Duplicate Check</span>
          <span
            className={`font-bold mt-0.5 block text-sm ${
              isDuplicate ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {isDuplicate ? 'Duplicate Found' : 'Unique (dHash)'}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 inline-block">
            Sim: {duplicateCheck.similarity_score ? `${(duplicateCheck.similarity_score * 100).toFixed(0)}%` : '0%'}
          </span>
        </div>

      </div>

      {/* Probabilities Distribution Breakdown (if available) */}
      {probEntries.length > 0 && (
        <div className="p-3 bg-slate-50 rounded-[10px] border border-slate-100 space-y-2">
          <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
            <span>Material Classification Distribution</span>
            <span className="text-[10px] text-slate-400 font-normal">Top Predictions</span>
          </h5>
          <div className="space-y-1.5">
            {probEntries.slice(0, 4).map(([label, pct]) => (
              <div key={label} className="space-y-0.5">
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span className="font-medium">{label}</span>
                  <span className="font-semibold text-slate-800">{pct.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      pct > 60
                        ? 'bg-emerald-500'
                        : pct > 20
                        ? 'bg-blue-500'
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

      {/* Risk Factors Bullet Points (if any) */}
      {riskFactors.length > 0 && (
        <div className="p-3 rounded-[8px] bg-amber-50/60 border border-amber-200/80 text-xs">
          <span className="font-bold text-amber-900 flex items-center gap-1.5 mb-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            AI Flagged Risk Factors ({riskFactors.length})
          </span>
          <ul className="list-disc list-inside space-y-0.5 text-amber-800 text-[11px]">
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
