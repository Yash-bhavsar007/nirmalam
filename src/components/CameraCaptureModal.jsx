import React, { useState, useRef, useEffect } from 'react';
import { Camera, X, RefreshCw, Check, AlertCircle, MapPin } from 'lucide-react';
import { getCurrentLocation, reverseGeocode } from '../utils/geoUtils';

const CameraCaptureModal = ({ isOpen, onClose, onCapture }) => {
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
        throw new Error('Camera access is not supported by your browser.');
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
        setCameraError(fallbackErr.message || 'Unable to access camera. Please allow camera permissions.');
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
    // Mirror if front camera
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedImage(dataUrl);
    stopCamera();

    // Convert to File
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `waste-capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
        setCapturedFile(file);
      }
    }, 'image/jpeg', 0.9);

    // Fetch precise location on capture with smart fallbacks
    setCapturingLocation(true);
    try {
      const pos = await getCurrentLocation({
        highAccuracyTimeout: 7000,
        standardTimeout: 10000
      });
      const address = await reverseGeocode(pos.latitude, pos.longitude);
      const locObj = {
        latitude: pos.latitude,
        longitude: pos.longitude,
        accuracy: pos.accuracy,
        address: address || `${pos.latitude.toFixed(5)}, ${pos.longitude.toFixed(5)}`
      };
      setLocationData(locObj);
    } catch (locErr) {
      console.warn('[CameraCapture] Location tagging skipped or unavailable:', locErr.message);
      setLocationData(null);
    } finally {
      setCapturingLocation(false);
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setCapturedFile(null);
    setLocationData(null);
    startCamera(facingMode);
  };

  const handleConfirm = () => {
    if (capturedImage && capturedFile) {
      onCapture({
        previewUrl: capturedImage,
        file: capturedFile,
        location: locationData
      });
      handleClose();
    }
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-[16px] shadow-2xl border border-slate-100 w-full max-w-lg overflow-hidden flex flex-col">
        
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-bold text-sm">Real-Time Waste Capture</h3>
              <p className="text-[10px] text-slate-400">Live camera viewfinder with GPS auto-tagging</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewfinder / Preview Area */}
        <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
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
                <div className="w-48 h-48 border-2 border-dashed border-white/60 rounded-xl flex items-center justify-center">
                  <div className="w-4 h-4 border border-emerald-400 rounded-full animate-ping"></div>
                </div>
                <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-xs text-white text-[11px] px-2.5 py-1 rounded-full flex items-center gap-1.5 font-medium">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                  LIVE CAMERA ACTIVE
                </div>
              </div>
            </>
          )}

          {isStarting && !capturedImage && !cameraError && (
            <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center text-white space-y-2">
              <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs font-medium text-slate-300">Initializing camera sensor...</p>
            </div>
          )}

          {cameraError && (
            <div className="absolute inset-0 bg-slate-950/95 p-6 flex flex-col items-center justify-center text-center text-white space-y-3">
              <AlertCircle className="w-10 h-10 text-rose-500" />
              <p className="text-xs text-rose-300 font-semibold">{cameraError}</p>
              <p className="text-[11px] text-slate-400 max-w-xs">
                Ensure camera permissions are enabled in your browser or try selecting a photo from files.
              </p>
              <button
                onClick={() => startCamera(facingMode)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold"
              >
                Retry Camera
              </button>
            </div>
          )}
        </div>

        {/* Captured Location Meta Pill */}
        {capturedImage && (
          <div className="p-4 bg-emerald-50/60 border-b border-emerald-100 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                Capture Location Tagged
              </span>
              {locationData && (
                <span className="text-[10px] bg-emerald-200/80 text-emerald-900 px-2 py-0.5 rounded-full font-semibold">
                  GPS ±{locationData.accuracy}m
                </span>
              )}
            </div>
            {capturingLocation ? (
              <p className="text-slate-500 text-[11px] animate-pulse">Acquiring high-accuracy GPS coordinates...</p>
            ) : locationData ? (
              <div>
                <p className="text-slate-800 font-medium">{locationData.address}</p>
                <p className="text-slate-500 text-[10px] mt-0.5">
                  Lat: {locationData.latitude} | Lng: {locationData.longitude}
                </p>
              </div>
            ) : (
              <p className="text-slate-500 text-[11px]">GPS location not tagged (you can pick on map or auto-detect on form)</p>
            )}
          </div>
        )}

        {/* Action Controls */}
        <div className="p-4 bg-white flex items-center justify-between">
          {!capturedImage ? (
            <>
              <button
                type="button"
                onClick={handleFlipCamera}
                disabled={isStarting || !!cameraError}
                className="p-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                title="Flip Camera Front/Back"
              >
                <RefreshCw className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleSnap}
                disabled={isStarting || !!cameraError}
                className="w-16 h-16 rounded-full bg-[#168A45] hover:bg-[#127339] text-white flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all ring-4 ring-emerald-100"
                title="Capture Photo"
              >
                <Camera className="w-7 h-7" />
              </button>

              <button
                type="button"
                onClick={handleClose}
                className="text-xs text-slate-500 hover:text-slate-800 font-semibold px-3 py-2"
              >
                Cancel
              </button>
            </>
          ) : (
            <div className="w-full flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleRetake}
                className="px-4 py-2.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retake
              </button>

              <button
                type="button"
                onClick={handleConfirm}
                className="flex-1 py-2.5 rounded-[8px] bg-[#168A45] hover:bg-[#127339] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all"
              >
                <Check className="w-4 h-4" />
                Use Photo & Location
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default CameraCaptureModal;
