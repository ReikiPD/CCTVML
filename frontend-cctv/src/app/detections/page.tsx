"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";

// Types
type DetectionResult = {
  label: string;
  confidence: number;
  box: [number, number, number, number];
};

type AlertConfig = {
  alertThreshold: number;
  autoRecord: boolean;
  recordDuration: number;
  retentionDays: number;
};

export default function DetectionPage() {
  const router = useRouter();

  // State
  const [streamUrl, setStreamUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [detections, setDetections] = useState<DetectionResult[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [personCount, setPersonCount] = useState(0);
  const [lastAlert, setLastAlert] = useState<string | null>(null);
  const [recentAlerts, setRecentAlerts] = useState<
    { message: string; time: string }[]
  >([]);
  const [streamInterval, setStreamInterval] = useState<NodeJS.Timeout | null>(
    null
  );
  const [token, setToken] = useState<string | null>(null);
  const [alertConfig, setAlertConfig] = useState<AlertConfig>({
    alertThreshold: 1,
    autoRecord: false,
    recordDuration: 30,
    retentionDays: 7,
  });
  const [model, setModel] = useState("yolov8n");
  const [confidence, setConfidence] = useState(0.5);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Ambil data dari localStorage setelah client mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedToken = localStorage.getItem("token");
      setToken(savedToken);

      if (!savedToken) {
        router.push("/login");
        return;
      }

      const savedStream = localStorage.getItem("streamUrl") || "";
      setStreamUrl(savedStream);

      setModel(localStorage.getItem("aiModel") || "yolov8n");
      setConfidence(parseFloat(localStorage.getItem("confidence") || "0.5"));

      setAlertConfig({
        alertThreshold: parseInt(localStorage.getItem("alertThreshold") || "1"),
        autoRecord: localStorage.getItem("autoRecord") === "true",
        recordDuration: parseInt(localStorage.getItem("recordDuration") || "30"),
        retentionDays: parseInt(localStorage.getItem("retentionDays") || "7"),
      });
    }
  }, [router]);

  // Cleanup saat unmount
  useEffect(() => {
    return () => {
      if (streamInterval) clearInterval(streamInterval);
      if (isStreaming) stopStream();
    };
  }, [isStreaming, streamInterval]);

  const startStream = async () => {
    if (!streamUrl) {
      setError("Please enter a stream URL");
      return;
    }
    try {
      setLoading(true);
      setIsStreaming(true);
      setError("");

      const interval = setInterval(async () => {
        try {
          const response = await fetch(
            `http://localhost:5000/api/detect_stream?url=${encodeURIComponent(
              streamUrl
            )}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
              cache: "no-store",
            }
          );

          if (!response.ok) throw new Error("Stream detection failed");

          const data = await response.json();
          setDetections(data.detections);
          setPersonCount(data.person_count || 0);

          if (data.alert_triggered) {
            const alertTime = new Date().toLocaleTimeString();
            setLastAlert(alertTime);
            setRecentAlerts((prev) => [
              {
                message: `${data.person_count} people detected`,
                time: alertTime,
              },
              ...prev,
            ].slice(0, 5));
          }
          setIsRecording(data.recording || false);

          drawDetections(data.detections);
        } catch (err) {
          console.error("Stream error:", err);
        }
      }, 1000);

      setStreamInterval(interval);
    } catch (err: any) {
      setError(err.message || "Failed to start stream");
      setIsStreaming(false);
    } finally {
      setLoading(false);
    }
  };

  const stopStream = () => {
    if (streamInterval) {
      clearInterval(streamInterval);
      setStreamInterval(null);
    }
    setIsStreaming(false);
    setDetections([]);
    setPersonCount(0);
    setIsRecording(false);
  };

  const drawDetections = (detections: DetectionResult[]) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || !detections) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    detections.forEach((detection) => {
      const [x1, y1, x2, y2] = detection.box;
      const width = x2 - x1;
      const height = y2 - y1;

      ctx.strokeStyle = "red";
      ctx.lineWidth = 2;
      ctx.strokeRect(x1, y1, width, height);

      ctx.fillStyle = "red";
      ctx.font = "14px Arial";
      ctx.fillText(
        `${detection.label} ${Math.round(detection.confidence * 100)}%`,
        x1,
        y1 > 20 ? y1 - 5 : y1 + 20
      );
    });
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Navbar />
        <main className="flex-1 p-8 overflow-auto">
          <h1 className="text-2xl font-bold text-white mb-6">👁️ Live Detection</h1>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Controls */}
            <div className="bg-white/95 p-6 rounded-xl shadow-xl">
              <h2 className="text-xl font-semibold mb-4 text-gray-800">
                Stream Controls
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Stream URL
                  </label>
                  <input
                    type="text"
                    value={streamUrl}
                    onChange={(e) => setStreamUrl(e.target.value)}
                    placeholder="rtsp://192.168.x.x/stream"
                    className="w-full p-3 border border-gray-300 rounded-lg"
                  />
                </div>
                <button
                  onClick={isStreaming ? stopStream : startStream}
                  disabled={loading}
                  className={`w-full p-3 rounded-lg ${
                    isStreaming
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-green-600 hover:bg-green-700"
                  } text-white font-medium`}
                >
                  {loading
                    ? "Please wait..."
                    : isStreaming
                    ? "Stop Stream"
                    : "Start Stream"}
                </button>
                {error && (
                  <div className="p-3 bg-red-100 text-red-700 rounded-lg">
                    {error}
                  </div>
                )}
              </div>
            </div>

            {/* Status */}
            <div className="bg-white/95 p-6 rounded-xl shadow-xl">
              <h2 className="text-xl font-semibold mb-4 text-gray-800">
                Stream Status
              </h2>
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span>Status:</span>
                  <span
                    className={`font-semibold ${
                      isStreaming ? "text-green-600" : "text-gray-500"
                    }`}
                  >
                    {isStreaming ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>People Detected:</span>
                  <span className="font-semibold text-purple-600">
                    {personCount}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Recording:</span>
                  <span
                    className={`font-semibold ${
                      isRecording ? "text-red-600" : "text-gray-500"
                    }`}
                  >
                    {isRecording ? "Recording" : "Not Recording"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Alert Threshold:</span>
                  <span className="font-semibold text-orange-600">
                    {alertConfig.alertThreshold} people
                  </span>
                </div>
              </div>
            </div>

            {/* Alerts */}
            <div className="bg-white/95 p-6 rounded-xl shadow-xl">
              <h2 className="text-xl font-semibold mb-4 text-gray-800">
                Recent Alerts
              </h2>
              {recentAlerts.length > 0 ? (
                <div className="space-y-2">
                  {recentAlerts.map((alert, i) => (
                    <div
                      key={i}
                      className="p-3 bg-yellow-50 rounded-lg flex justify-between"
                    >
                      <span className="text-yellow-800">{alert.message}</span>
                      <span className="text-yellow-600 text-sm">
                        {alert.time}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center">No recent alerts</p>
              )}
            </div>
          </div>

          {/* Stream view */}
          {isStreaming && (
            <div className="mt-6 bg-white/95 p-6 rounded-xl shadow-xl">
              <h2 className="text-xl font-semibold mb-4 text-gray-800">
                Live Stream
              </h2>
              <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
                <video
                  ref={videoRef}
                  src={streamUrl}
                  autoPlay
                  playsInline
                  className="absolute inset-0 w-full h-full"
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                />
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead>
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Object
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Confidence
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Position
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {detections.map((det, idx) => (
                      <tr key={idx}>
                        <td className="px-6 py-4">
                          <span className="px-2 inline-flex text-xs font-semibold rounded-full bg-green-100 text-green-800">
                            {det.label}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {Math.round(det.confidence * 100)}%
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          [{det.box.map((n) => Math.round(n)).join(", ")}]
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
