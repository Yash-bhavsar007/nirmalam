import React, { useState, useRef, useEffect } from 'react';
import { Camera, X, RefreshCw, Check, AlertCircle, MapPin } from 'lucide-react';
import { getCurrentLocation, reverseGeocode } from '../utils/geoUtils';
import { useLanguage } from '../context/LanguageContext';

const CameraCaptureModal = ({ isOpen, onClose, onCapture }) => {
  const { t } = useLanguage();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [facingMode, setFacingMode] = useState('environment'); // 'environment' (back) or 'user' (front)
  const [capturedImage, setCapturedImage] = useState(null);
  const [capturedFile, setCapturedFile] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const [isStarting, setIsStarting] = useState(true);
  const [capturingLocation, setCapturingLocation] = useState(false);
  const [locationData, setLocationData] = useState(null);

  // Start Camera Stream
  const startCamera = async (mode = facingMode) => {
    setIsStarting(true);
    setCameraError(null);
    stopCamera();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera access is not supported by your browser or environment.');
      }

      const constraints = {
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsStarting(false);
    } catch (err) {
      console.warn('Direct camera constraint fallback:', err.message);
      try {
        // Fallback with basic constraints
        const basicStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        streamRef.current = basicStream;
        if (videoRef.current) {
          videoRef.current.srcObject = basicStream;
          await videoRef.current.play();
        }
        setIsStarting(false);
      } catch (fallbackErr) {
        let userMessage = 'Unable to access camera. Please allow camera permissions in your browser settings.';
        if (fallbackErr.name === 'NotAllowedError' || fallbackErr.name === 'PermissionDeniedError') {
          userMessage = 'Camera permission was denied. Please allow camera access in your browser or device settings and retry.';
        } else if (fallbackErr.name === 'NotFoundError' || fallbackErr.name === 'DevicesNotFoundError') {
          userMessage = 'No camera device found on this system. Please connect a working camera.';
        } else if (fallbackErr.name === 'NotReadableError' || fallbackErr.name === 'TrackStartError') {
          userMessage = 'Camera is currently in use by another application. Please close other camera apps and retry.';
        } else if (fallbackErr.name === 'OverconstrainedError') {
          userMessage = 'Camera does not meet required video constraints. Please retry with standard camera.';
        } else if (fallbackErr.message) {
          userMessage = fallbackErr.message;
        }
        setCameraError(userMessage);
        setIsStarting(false);
      }
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (isOpen && !capturedImage) {
      startCamera(facingMode);
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isOpen, facingMode, capturedImage]);

  // Flip Camera Front / Back
  const handleFlipCamera = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    startCamera(nextMode);
  };

  // Capture Snapshot Frame + Live GPS
  const handleSnap = async () => {
    if (!videoRef.current || isStarting) return;

    const video = videoRef.current;
    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    
    // Draw current frame
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Convert to Data URL & Blob
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedImage(dataUrl);

    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `live_capture_${Date.now()}.jpg`, { type: 'image/jpeg' });
        setCapturedFile(file);
      }
    }, 'image/jpeg', 0.9);

    // Concurrently trigger High Accuracy GPS grab
    setCapturingLocation(true);
    try {
      const pos = await getCurrentLocation({ highAccuracyTimeout: 8000, standardTimeout: 12000, allowIPFallback: true });
      const address = await reverseGeocode(pos.latitude, pos.longitude);
      setLocationData({
        latitude: pos.latitude,
        longitude: pos.longitude,
        accuracy: pos.accuracy,
        address: address || `${pos.latitude.toFixed(6)}, ${pos.longitude.toFixed(6)}`
      });
    } catch (geoErr) {
      console.warn('Live capture GPS geotag error:', geoErr.message);
      setLocationData(null);
    } finally {
      setCapturingLocation(false);
    }
  };

  // Retake photo
  const handleRetake = () => {
    setCapturedImage(null);
    setCapturedFile(null);
    setLocationData(null);
    startCamera(facingMode);
  };

  // Helper to convert base64 dataURL to Blob synchronously
  const dataURLtoBlob = (dataurl) => {
    try {
      const arr = dataurl.split(',');
      const mime = arr[0].match(/:(.*?);/)[1];
      const bstr = atob(arr[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      return new Blob([u8arr], { type: mime });
    } catch {
      return null;
    }
  };

  // Confirm photo usage - GPS is strictly mandatory
  const handleConfirm = () => {
    if (!capturedImage) return;

    if (capturingLocation) {
      return; // Still acquiring GPS
    }

    if (!locationData || !locationData.latitude || !locationData.longitude) {
      return; // Location is required
    }

    let fileToPass = capturedFile;
    if (!fileToPass) {
      const blob = dataURLtoBlob(capturedImage);
      if (blob) {
        fileToPass = new File([blob], `live_capture_${Date.now()}.jpg`, { type: 'image/jpeg' });
      }
    }

    if (onCapture) {
      onCapture({
        file: fileToPass,
        previewUrl: capturedImage,
        name: fileToPass?.name || `Live_Proof_${new Date().toISOString().substring(0, 10)}.jpg`,
        capturedAt: new Date().toISOString(),
        location: locationData ? locationData.address : null,
        latitude: locationData ? locationData.latitude : null,
        longitude: locationData ? locationData.longitude : null,
        accuracy: locationData ? locationData.accuracy : null,
        isLiveCapture: true
      });
    }

    handleClose();
  };

  const handleClose = () => {
    stopCamera();
    setCapturedImage(null);
    setCapturedFile(null);
    setLocationData(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-2.5 sm:p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs transition-opacity"
        onClick={handleClose}
      />

      {/* Modal Content */}
      <div className="relative bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-[calc(100vw-1.5rem)] sm:max-w-xl overflow-hidden z-10 my-4 sm:my-6 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 font-heading truncate">
                {t('modals.cameraTitle', 'Live Camera Capture')}
              </h3>
              <p className="text-[10px] text-slate-500 font-medium hidden sm:block">
                {t('modals.cameraSubtitle', 'Point camera at waste pile with automatic GPS calibration')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewport Frame */}
        <div className="relative bg-slate-950 aspect-4/3 max-h-[50vh] sm:max-h-[60vh] w-full flex items-center justify-center overflow-hidden">
          {capturedImage ? (
            <img
              src={capturedImage}
              alt="Captured waste"
              className="w-full h-full object-contain"
            />
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              
              {/* Camera Targeting Overlay */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-40 h-40 sm:w-44 sm:h-44 border-2 border-dashed border-white/60 rounded-2xl flex items-center justify-center">
                  <div className="w-4 h-4 border border-emerald-400 rounded-full animate-ping"></div>
                </div>
                <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-xs text-white text-[10px] sm:text-[11px] px-3 py-1 rounded-full flex items-center gap-1.5 font-bold shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                  LIVE SENSOR
                </div>
              </div>
            </>
          )}

          {isStarting && !capturedImage && !cameraError && (
            <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center text-white space-y-2">
              <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs font-medium text-slate-300">{t('common.loading', 'Initializing camera sensor...')}</p>
            </div>
          )}

          {cameraError && (
            <div className="absolute inset-0 bg-slate-950/95 p-6 flex flex-col items-center justify-center text-center text-white space-y-3">
              <AlertCircle className="w-10 h-10 text-rose-500" />
              <p className="text-xs text-rose-300 font-semibold">{cameraError}</p>
              <p className="text-[11px] text-slate-400 max-w-xs leading-relaxed">
                Ensure camera permissions are enabled in your browser and your camera device is connected.
              </p>
              <button
                onClick={() => startCamera(facingMode)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                {t('common.refresh', 'Retry Camera')}
              </button>
            </div>
          )}
        </div>

        {/* Captured Location Meta Pill */}
        {capturedImage && (
          <div className="p-3.5 sm:p-4 bg-emerald-50/70 border-b border-emerald-100 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                {t('citizen.gpsCalibrated', 'Capture Location Tagged')}
              </span>
              {locationData && (
                <span className="text-[10px] bg-emerald-200/80 text-emerald-900 px-2.5 py-0.5 rounded-full font-bold">
                  GPS ±{locationData.accuracy}m
                </span>
              )}
            </div>
            {capturingLocation ? (
              <p className="text-slate-500 text-[11px] animate-pulse">Acquiring high-accuracy GPS coordinates...</p>
            ) : locationData ? (
              <div>
                <p className="text-slate-800 font-bold text-xs">{locationData.address}</p>
                <p className="text-slate-500 text-[10px] font-mono mt-0.5">
                  Lat: {locationData.latitude} | Lng: {locationData.longitude}
                </p>
              </div>
            ) : (
              <div className="p-2 bg-rose-50 border border-rose-200 rounded-xl">
                <p className="text-rose-700 text-[11px] font-bold">
                  ⚠️ GPS Location Required: Please allow Location/GPS access on your device and retake the photo.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Action Controls */}
        <div className="p-3.5 sm:p-4 bg-white flex items-center justify-between">
          {!capturedImage ? (
            <>
              <button
                type="button"
                onClick={handleFlipCamera}
                disabled={isStarting || !!cameraError}
                className="p-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                title="Flip Camera Front/Back"
              >
                <RefreshCw className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleSnap}
                disabled={isStarting || !!cameraError}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#168A45] hover:bg-[#127339] text-white flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all ring-4 ring-emerald-100 cursor-pointer"
                title={t('modals.captureBtn', 'Capture Photo')}
              >
                <Camera className="w-6 h-6 sm:w-7 sm:h-7" />
              </button>

              <button
                type="button"
                onClick={handleClose}
                className="text-xs text-slate-500 hover:text-slate-800 font-bold px-3 py-2 rounded-lg cursor-pointer"
              >
                {t('modals.cancelBtn', 'Cancel')}
              </button>
            </>
          ) : (
            <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={handleRetake}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('modals.retakeBtn', 'Retake')}</span>
              </button>

              <button
                type="button"
                onClick={handleConfirm}
                disabled={capturingLocation || !locationData || !locationData.latitude}
                className={`w-full sm:flex-1 py-2.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all ${
                  capturingLocation || !locationData || !locationData.latitude
                    ? 'bg-slate-400 cursor-not-allowed opacity-80'
                    : 'bg-[#168A45] hover:bg-[#127339] cursor-pointer hover:shadow-md'
                }`}
              >
                <Check className="w-4 h-4" />
                <span>
                  {capturingLocation
                    ? 'Acquiring GPS...'
                    : !locationData || !locationData.latitude
                    ? 'GPS Required to Proceed'
                    : t('modals.usePhotoBtn', 'Use Photo & GPS Location')}
                </span>
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default CameraCaptureModal;
