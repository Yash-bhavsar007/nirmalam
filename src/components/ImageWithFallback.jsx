import React, { useState, useEffect } from 'react';
import { getImageUrl } from '../utils/imageUtils';
import { Image as ImageIcon, ZoomIn, Eye } from 'lucide-react';

/**
 * Image component with robust error fallback and zoomable preview support
 */
const ImageWithFallback = ({
  src,
  alt = 'Evidence photo',
  className = 'w-16 h-16 rounded-[8px] object-cover border border-slate-200 shrink-0',
  fallbackClassName = 'w-16 h-16 rounded-[8px] bg-slate-100 border border-slate-200 flex flex-col items-center justify-center text-slate-400 shrink-0',
  fallbackLabel = 'No Image',
  showZoom = true,
  onImageClick
}) => {
  const [hasError, setHasError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const resolvedUrl = getImageUrl(src);

  // Reset error state when src changes
  useEffect(() => {
    setHasError(false);
    setLoaded(false);
  }, [src, resolvedUrl]);

  if (!resolvedUrl || hasError) {
    return (
      <div className={fallbackClassName} title={alt || fallbackLabel}>
        <ImageIcon className="w-5 h-5 text-slate-400 mb-0.5" />
        <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider text-center px-1 truncate max-w-full">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <div className="relative group shrink-0 cursor-pointer overflow-hidden rounded-[8px]" onClick={onImageClick}>
      <img
        src={resolvedUrl}
        alt={alt}
        className={`${className} transition-transform duration-200 group-hover:scale-105 ${!loaded ? 'opacity-0' : 'opacity-100'}`}
        onLoad={() => setLoaded(true)}
        onError={() => setHasError(true)}
      />
      
      {!loaded && (
        <div className={`absolute inset-0 bg-slate-100 animate-pulse flex items-center justify-center ${fallbackClassName}`}>
          <ImageIcon className="w-4 h-4 text-slate-300 animate-pulse" />
        </div>
      )}

      {showZoom && loaded && (
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-[8px]">
          <ZoomIn className="w-4 h-4 text-white drop-shadow-sm" />
        </div>
      )}
    </div>
  );
};

export default ImageWithFallback;
