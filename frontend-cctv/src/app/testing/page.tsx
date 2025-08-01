// app/(your-folder)/TestingPage.tsx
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
};

export default function TestingPage() {
  const router = useRouter();

  // --- mode & shared settings ---
  const [mode, setMode] = useState<"local" | "stream">("local");
  const [streamUrl, setStreamUrl] = useState("");
  const [confidence, setConfidence] = useState(0.5);
  const [recognitionMode, setRecognitionMode] = useState(false);

  // --- local webcam refs & state ---
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const [localStreaming, setLocalStreaming] = useState(false);
  const [localError, setLocalError] = useState("");

  // --- MJPEG stream ref & state ---
  const imgRef = useRef<HTMLImageElement>(null);
  const [streamingImg, setStreamingImg] = useState(false);

  // --- auth guard ---
  useEffect(() => {
    const token = typeof window !== "undefined" && localStorage.getItem("token");
    if (!token) router.push("/login");
  }, [router]);

  // --- start local webcam + detection loop ---
  const startLocal = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      videoRef.current!.srcObject = stream;
      setLocalStreaming(true);
      setLocalError("");

      intervalRef.current = setInterval(async () => {
        const vid = videoRef.current;
        const cv = canvasRef.current;
        if (!vid || !cv) return;
        cv.width = vid.videoWidth;
        cv.height = vid.videoHeight;
        const ctx = cv.getContext("2d")!;
        ctx.drawImage(vid, 0, 0);
        cv.toBlob(async (blob) => {
          if (!blob) return;
          const form = new FormData();
          form.append("file", blob, "frame.jpg");
          form.append("confidence", confidence.toString());
          const endpoint = recognitionMode ? "/api/detect-with-recognition" : "/api/detect";
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            body: form,
          });
          if (!res.ok) return;
          const { detections } = await res.json();
          ctx.drawImage(vid, 0, 0);
          ctx.lineWidth = 2;
          detections.forEach((d: Detection) => {
            const [x1, y1, x2, y2] = d.box.map((n) => Math.round(n));
            const w = x2 - x1, h = y2 - y1;
            const color = d.is_new_person ? "red" : "lime";
            ctx.strokeStyle = color;
            ctx.strokeRect(x1, y1, w, h);
            let label = `${d.label} ${Math.round(d.confidence * 100)}%`;
            if (recognitionMode && d.person_id != null) {
              label = `ID${d.person_id} ${Math.round((d.similarity_score||0)*100)}%`;
            }
            const textW = ctx.measureText(label).width;
            ctx.fillStyle = "rgba(0,0,0,0.6)";
            ctx.fillRect(x1, y1 - 20, textW + 8, 20);
            ctx.fillStyle = color;
            ctx.fillText(label, x1 + 4, y1 - 16);
          });
        }, "image/jpeg");
      }, recognitionMode ? 1200 : 700);
    } catch (err) {
      console.error(err);
      setLocalError("Gagal mengakses kamera lokal");
    }
  };

  const stopLocal = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    (videoRef.current?.srcObject as MediaStream)
      ?.getTracks()
      .forEach((t) => t.stop());
    videoRef.current!.srcObject = null;
    setLocalStreaming(false);
  };

  // --- MJPEG stream handlers ---
  const startStream = () => {
    if (!streamUrl) {
      alert("Masukkan URL stream atau pilih Local mode.");
      return;
    }
    setStreamingImg(true);
    imgRef.current!.src = `/api/detect_mjpeg/?url=${encodeURIComponent(
      streamUrl
    )}&confidence=${confidence}&similarity_threshold=${recognitionMode ? 0.7 : 0}&alarm=${recognitionMode}`;
  };

  const stopStream = () => {
    setStreamingImg(false);
    imgRef.current!.src = "";
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Navbar />
        <main className="p-6 flex-1 overflow-auto">
          <h1 className="text-2xl font-bold text-white mb-4">
            🧪 Live Testing (Local / MJPEG)
          </h1>

          {/* Mode selector */}
          <div className="bg-white p-4 rounded mb-6 flex space-x-6">
            <label className="flex items-center space-x-2">
              <input
                type="radio"
                name="mode"
                checked={mode === "local"}
                onChange={() => setMode("local")}
              />
              <span>Local Webcam</span>
            </label>
            <label className="flex items-center space-x-2">
              <input
                type="radio"
                name="mode"
                checked={mode === "stream"}
                onChange={() => setMode("stream")}
              />
              <span>Stream URL (MJPEG)</span>
            </label>
          </div>

          {/* Controls + settings grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* Mode-specific controls */}
            {mode === "local" ? (
              <div className="space-y-3">
                {!localStreaming ? (
                  <button
                    onClick={startLocal}
                    className="w-full bg-green-600 text-white py-2 rounded"
                  >
                    ▶️ Start Local Cam
                  </button>
                ) : (
                  <button
                    onClick={stopLocal}
                    className="w-full bg-red-600 text-white py-2 rounded"
                  >
                    ✖️ Stop Local Cam
                  </button>
                )}
                {localError && (
                  <p className="text-red-500">{localError}</p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="rtsp://… or http://…/mjpeg"
                  className="w-full p-2 border rounded"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                />
                {!streamingImg ? (
                  <button
                    onClick={startStream}
                    className="w-full bg-green-600 text-white py-2 rounded"
                  >
                    ▶️ Start Stream
                  </button>
                ) : (
                  <button
                    onClick={stopStream}
                    className="w-full bg-red-600 text-white py-2 rounded"
                  >
                    ✖️ Stop Stream
                  </button>
                )}
              </div>
            )}

            {/* Shared settings */}
            <div className="space-y-4">
              <div>
                <label className="block text-white mb-1">
                  YOLO Confidence: {(confidence * 100).toFixed(0)}%
                </label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={confidence}
                  onChange={(e) => setConfidence(+e.target.value)}
                  className="w-full"
                />
              </div>
              <label className="inline-flex items-center text-white">
                <input
                  type="checkbox"
                  checked={recognitionMode}
                  onChange={(e) => setRecognitionMode(e.target.checked)}
                  className="mr-2"
                />
                Multi-Feature Recognition
              </label>
            </div>
          </div>

          {/* Display area */}
          <div className="mx-auto max-w-3xl aspect-video bg-black rounded overflow-hidden relative">
            {mode === "stream" ? (
              <img
                ref={imgRef}
                alt="mjpeg-stream"
                className="w-full h-full object-cover"
              />
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                />
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
