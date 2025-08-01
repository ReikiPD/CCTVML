"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";

type Detection = {
  label: string;
  confidence: number;
  box: [number, number, number, number];
  person_id?: number;
  is_new_person?: boolean;
  similarity_score?: number;
  has_face?: boolean;
};

export default function TestingPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);

  // Controls
  const [streamUrl, setStreamUrl] = useState("");
  const [confidence, setConfidence] = useState(0.5);
  const [recognitionMode, setRecognitionMode] = useState(false);
  const [similarityThreshold, setSimilarityThreshold] = useState(0.7);
  const [alarmEnabled, setAlarmEnabled] = useState(true);

  // Streaming state
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");

  // Local webcam refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // On load, check auth
  useEffect(() => {
    if (typeof window !== "undefined") {
      const t = localStorage.getItem("token");
      if (!t) {
        router.push("/login");
      } else {
        setToken(t);
      }
    }
  }, [router]);

  // Build MJPEG URL
  const mjpegSrc = () => {
    const params = new URLSearchParams({
      url: streamUrl,
      confidence: confidence.toString(),
    });
    if (recognitionMode) {
      params.set("similarity_threshold", similarityThreshold.toString());
      params.set("alarm", alarmEnabled ? "true" : "false");
    }
    return `http://localhost:8000/detect_mjpeg/?${params.toString()}`;
  };

  // Start either MJPEG or local camera
  const startStream = async () => {
    setError("");
    if (streamUrl.trim()) {
      // MJPEG mode
      setStreaming(true);
      return;
    }
    // Local webcam mode
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) videoRef.current.srcObject = stream;
      setStreaming(true);

      // Capture frames every 700ms (or 1200ms if recognition)
      const intervalMs = recognitionMode ? 1200 : 700;
      intervalRef.current = setInterval(captureAndDetect, intervalMs);
    } catch (err) {
      console.error(err);
      setError("Cannot access local camera");
    }
  };

  const stopStream = () => {
    // Stop MJPEG
    setStreaming(false);
    // Stop local webcam
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (videoRef.current?.srcObject) {
      (videoRef.current.srcObject as MediaStream)
        .getTracks()
        .forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    // clear overlay
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx)
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  };

  // For local webcam: capture & send to backend
  const captureAndDetect = async () => {
    if (!videoRef.current || !canvasRef.current || !token) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const form = new FormData();
      form.append("file", blob, "frame.jpg");
      form.append("model", localStorage.getItem("aiModel") || "yolov8n");
      form.append("confidence", confidence.toString());
      if (recognitionMode) {
        form.append("similarity_threshold", similarityThreshold.toString());
        form.append("alarm_enabled", alarmEnabled ? "true" : "false");
      }

      try {
        const endpoint = recognitionMode
          ? "http://localhost:8000/detect_with_recognition/"
          : "http://localhost:8000/detect/";
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
        if (!res.ok) return;
        const data = await res.json();
        const dets: Detection[] = data.detections || [];

        // redraw + overlay
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        // info bar
        ctx.fillStyle = "yellow";
        ctx.font = "16px Arial";
        ctx.fillText(`👥 ${dets.length} persons`, 10, 20);

        dets.forEach((d) => {
          const [x1, y1, x2, y2] = d.box;
          const w = x2 - x1,
            h = y2 - y1;
          ctx.lineWidth = 2;
          ctx.strokeStyle = d.is_new_person ? "red" : "lime";
          ctx.strokeRect(x1, y1, w, h);

          // label background
          ctx.fillStyle = "rgba(0,0,0,0.6)";
          ctx.fillRect(x1, y1 - 20, 140, 20);
          // label text
          ctx.fillStyle = d.is_new_person ? "red" : "lime";
          ctx.font = "14px Arial";
          ctx.fillText(
            d.label + " " + Math.round(d.confidence * 100) + "%",
            x1 + 4,
            y1 - 6
          );
          if (recognitionMode && d.person_id !== undefined) {
            ctx.fillText(`ID:${d.person_id}`, x1 + 4, y1 - 36);
          }
        });
      } catch (err) {
        console.error(err);
      }
    }, "image/jpeg");
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Navbar />
        <main className="flex-1 p-8 overflow-auto">
          <h1 className="text-2xl font-bold text-white mb-6">
            🧪 Live Testing (MJPEG & Local Cam)
          </h1>
          <div className="bg-white/95 backdrop-blur-sm p-6 rounded-xl shadow-xl max-w-4xl mx-auto space-y-6">
            {/* URL + Start/Stop */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stream URL (MJPEG)
                </label>
                <input
                  type="text"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  placeholder="Leave blank → use local webcam"
                  className="w-full p-2 border rounded-md"
                />
              </div>
              <div className="flex space-x-2 items-end">
                {!streaming ? (
                  <button
                    onClick={startStream}
                    className="flex-1 py-2 bg-green-600 hover:bg-green-700 text-white rounded-md"
                  >
                    ▶️ Start
                  </button>
                ) : (
                  <button
                    onClick={stopStream}
                    className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md"
                  >
                    ❌ Stop
                  </button>
                )}
              </div>
            </div>

            {/* Confidence & Recognition */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-700 mb-1">
                  YOLO Confidence: {(confidence * 100).toFixed(0)}%
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={confidence}
                  onChange={(e) => setConfidence(+e.target.value)}
                  className="w-full"
                />
              </div>
              <div className="flex items-center space-x-2">
                <input
                  id="recMode"
                  type="checkbox"
                  checked={recognitionMode}
                  onChange={(e) => setRecognitionMode(e.target.checked)}
                  className="h-4 w-4"
                />
                <label htmlFor="recMode" className="text-gray-700">
                  Multi-Feature Recognition
                </label>
              </div>
            </div>

            {recognitionMode && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">
                    Sim Threshold: {(similarityThreshold * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="0.95"
                    step="0.05"
                    value={similarityThreshold}
                    onChange={(e) => setSimilarityThreshold(+e.target.value)}
                    className="w-full"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    id="alarmOn"
                    type="checkbox"
                    checked={alarmEnabled}
                    onChange={(e) => setAlarmEnabled(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <label htmlFor="alarmOn" className="text-gray-700">
                    Enable Alarm
                  </label>
                </div>
              </div>
            )}

            {/* Stream Output */}
            {streaming && streamUrl.trim() ? (
              <div className="bg-black rounded-lg overflow-hidden">
                <img
                  src={mjpegSrc()}
                  alt="MJPEG stream"
                  className="w-full h-auto"
                />
              </div>
            ) : null}

            {/* Local webcam + detection */}
            {streaming && !streamUrl.trim() && (
              <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                />
              </div>
            )}

            {error && (
              <div className="p-4 bg-red-100 text-red-700 rounded-md">
                {error}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
