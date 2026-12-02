import React, { useState, useRef, useEffect } from 'react';
import { Camera, Upload, RefreshCw, X, CheckCircle, ArrowLeft, AlertCircle } from 'lucide-react';
import { DEMO_SCENARIOS } from '../data/sampleDetections';
import type { DemoScenario } from '../types';

interface CameraUploadProps {
  onProcessImage: (data: { imageFile?: File; imageDataUrl?: string; scenarioId?: string }) => void;
  onBack: () => void;
  onManualSwitch: () => void;
}

export const CameraUpload: React.FC<CameraUploadProps> = ({
  onProcessImage,
  onBack,
  onManualSwitch,
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'camera'>('upload');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedScenario, setSelectedScenario] = useState<DemoScenario | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  // Stop camera stream when leaving tab or unmounting
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Kamera tidak didukung oleh peramban ini.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err: unknown) {
      console.warn('Camera access issue:', err);
      const errMsg = err instanceof Error ? err.message : 'Izin kamera ditolak atau tidak tersedia.';
      setCameraError(errMsg);
      setCameraActive(false);
    }
  };

  const handleTabChange = (tab: 'upload' | 'camera') => {
    setActiveTab(tab);
    if (tab === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
  };

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Mohon unggah berkas gambar (JPG, PNG, WebP).');
      return;
    }
    setSelectedFile(file);
    setSelectedScenario(null);
    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const captureSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setPreviewUrl(dataUrl);
      setSelectedScenario(null);
      stopCamera();
      setActiveTab('upload');
    }
  };

  const handleChooseScenario = (sc: DemoScenario) => {
    setSelectedScenario(sc);
    setSelectedFile(null);
    setPreviewUrl(sc.image);
    stopCamera();
  };

  const handleClearPreview = () => {
    setPreviewUrl(null);
    setSelectedFile(null);
    setSelectedScenario(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = () => {
    if (!previewUrl && !selectedScenario) return;
    onProcessImage({
      imageFile: selectedFile || undefined,
      imageDataUrl: previewUrl || undefined,
      scenarioId: selectedScenario?.id
    });
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Top back button */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-stone-900 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Beranda</span>
        </button>

        <button
          onClick={onManualSwitch}
          className="text-xs font-semibold text-orange-700 hover:text-orange-800 underline decoration-orange-300 underline-offset-4"
        >
          Beralih ke Input Manual
        </button>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm">
        <div className="text-center max-w-xl mx-auto mb-6">
          <h2 className="text-2xl font-bold text-stone-900 tracking-tight">
            Ambil Foto Bahan Makanan
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Gunakan kamera ponsel/laptop atau unggah foto bahan yang ada di dapurmu.
          </p>
          <p className="text-xs text-stone-500 mt-2 bg-orange-50 text-orange-900 inline-block px-3 py-1 rounded-full border border-orange-200">
            Contoh: ayam, udang, telur, tahu, tempe, cabai, tomat, bawang, brokoli, jamur (74 kelas)
          </p>
        </div>

        {/* Tab switchers: Kamera vs Upload */}
        <div className="flex p-1 bg-stone-100 rounded-xl max-w-xs mx-auto mb-6">
          <button
            type="button"
            onClick={() => handleTabChange('upload')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition ${
              activeTab === 'upload'
                ? 'bg-white text-stone-900 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Upload Foto</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('camera')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition ${
              activeTab === 'camera'
                ? 'bg-white text-stone-900 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Gunakan Kamera</span>
          </button>
        </div>

        {/* Hidden native camera input for foolproof mobile camera capture */}
        <input
          type="file"
          ref={mobileCameraInputRef}
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              handleFileSelect(e.target.files[0]);
            }
          }}
        />

        {/* Live Camera View */}
        {activeTab === 'camera' && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden bg-stone-900 aspect-[4/3] flex items-center justify-center">
              {cameraError ? (
                <div className="text-center p-6 text-white max-w-md">
                  <AlertCircle className="w-12 h-12 text-amber-400 mx-auto mb-2" />
                  <p className="font-semibold text-sm mb-1">{cameraError}</p>
                  <p className="text-xs text-stone-300 mb-4">
                    Gunakan tombol kamera HP bawaan di bawah ini atau upload dari galeri.
                  </p>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => mobileCameraInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 rounded-xl text-xs font-bold text-white shadow-md transition"
                    >
                      <Camera className="w-4 h-4" />
                      Buka Kamera HP Langsung
                    </button>
                    <button
                      onClick={startCamera}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-700 rounded-xl text-xs font-medium text-white border border-stone-600"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Coba Akses Webcam
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {/* Camera guides overlay */}
                  <div className="absolute inset-4 border-2 border-dashed border-white/40 rounded-xl pointer-events-none flex items-center justify-center">
                    <span className="bg-black/50 text-white text-xs px-2.5 py-1 rounded-full backdrop-blur-sm">
                      Arahkan kamera ke bahan makanan
                    </span>
                  </div>
                </>
              )}
            </div>

            {cameraActive && (
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={captureSnapshot}
                  className="flex items-center gap-2 px-6 py-3 bg-orange-600 hover:bg-orange-700 active:bg-orange-800 text-white font-bold rounded-2xl shadow-md transition"
                >
                  <Camera className="w-5 h-5" />
                  <span>Ambil Foto Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={() => mobileCameraInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold rounded-2xl text-xs transition"
                >
                  <Camera className="w-4 h-4 text-orange-600" />
                  <span>Buka Kamera HP (Bawaan)</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Upload / Drag and Drop Area */}
        {activeTab === 'upload' && !previewUrl && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition cursor-pointer ${
              isDragging
                ? 'border-orange-500 bg-orange-50/50'
                : 'border-stone-300 hover:border-orange-400 bg-stone-50/50'
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileSelect(e.target.files[0]);
                }
              }}
            />
            <div className="w-16 h-16 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center mx-auto mb-4">
              <Upload className="w-8 h-8" />
            </div>
            <p className="text-base font-semibold text-stone-900 mb-1">
              Pilih atau Drag Foto Bahan ke Sini
            </p>
            <p className="text-xs text-stone-500 mb-3">
              Mendukung file JPG, PNG, WebP hingga 10MB
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-4 py-2 bg-stone-100 text-stone-700 rounded-xl text-xs font-semibold">
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih dari Galeri/File</span>
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  mobileCameraInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Ambil Foto dengan Kamera HP</span>
              </button>
            </div>
          </div>
        )}

        {/* Preview State */}
        {previewUrl && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden border border-stone-200 bg-stone-900 max-h-96 flex items-center justify-center">
              <img
                src={previewUrl}
                alt="Preview bahan masakan"
                className="max-h-96 w-full object-contain"
              />
              <button
                type="button"
                onClick={handleClearPreview}
                className="absolute top-3 right-3 p-2 bg-black/60 hover:bg-black/80 text-white rounded-full transition backdrop-blur-sm"
                title="Hapus foto"
                aria-label="Hapus foto pratinjau"
              >
                <X className="w-4 h-4" />
              </button>

              {selectedScenario && (
                <div className="absolute bottom-3 left-3 bg-stone-900/80 backdrop-blur-sm text-white px-3 py-1.5 rounded-lg text-xs flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  <span>Preset: <strong>{selectedScenario.title}</strong></span>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={handleSubmit}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl shadow-md transition text-base"
              >
                <Camera className="w-5 h-5" />
                <span>Deteksi Bahan dengan AI</span>
              </button>

              <button
                type="button"
                onClick={handleClearPreview}
                className="px-5 py-3.5 border border-stone-300 hover:bg-stone-100 text-stone-700 font-semibold rounded-xl transition text-sm"
              >
                Ganti Foto
              </button>
            </div>
          </div>
        )}

        {/* Preset Sample Scenarios Selector */}
        <div className="mt-8 pt-6 border-t border-stone-200">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-600">
              Contoh Cepat Skenario Foto (Demo):
            </span>
            <span className="text-xs text-stone-500">Klik untuk langsung mencoba</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {DEMO_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleChooseScenario(sc)}
                className={`flex flex-col items-center p-2 rounded-xl border text-center transition ${
                  selectedScenario?.id === sc.id
                    ? 'border-orange-500 bg-orange-50/70 ring-2 ring-orange-400'
                    : 'border-stone-200 hover:border-orange-300 hover:bg-stone-50'
                }`}
              >
                <img
                  src={sc.image}
                  alt={sc.label}
                  className="w-full h-16 object-cover rounded-lg mb-1.5"
                />
                <span className="text-xs font-bold text-stone-900 block truncate w-full">
                  {sc.label}
                </span>
                <span className="text-[10px] text-stone-500 block truncate w-full">
                  {sc.tags.slice(0, 2).join(', ')}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
