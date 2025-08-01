"use client";
import { useState, useRef, useEffect } from "react";
import Navbar from "../../components/Navbar";

export default function RealTimeDetection() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState("");
  const [detectionCount, setDetectionCount] = useState(0);
  const streamRef = useRef<HTMLImageElement>(null);

  const startStream = () => {
    if (streamRef.current) {
      setError("");
      setIsStreaming(true);
      streamRef.current.src = "http://localhost:8000/stream/";

      streamRef.current.onload = () => {
        console.log("✅ Stream started successfully");
      };

      streamRef.current.onerror = () => {
        setError(
          "Failed to connect to detection stream. Make sure Python service is running."
        );
        setIsStreaming(false);
      };
    }
  };

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.src = "";
      setIsStreaming(false);
      setDetectionCount(0);
    }
  };

  const captureFrame = async () => {
    try {
      // Capture current frame from webcam
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      const video = document.createElement("video");
      video.srcObject = stream;
      video.play();

      video.addEventListener("loadedmetadata", () => {
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(video, 0, 0);

        canvas.toBlob(async (blob) => {
          if (blob) {
            const formData = new FormData();
            formData.append("file", blob, "capture.jpg");

            try {
              const response = await fetch("http://localhost:5000/api/detect", {
                method: "POST",
                body: formData,
              });

              const result = await response.json();
              if (result.success) {
                setDetectionCount(result.count);
                alert(`Detected ${result.count} person(s)`);
              }
            } catch (error) {
              console.error("Detection error:", error);
              setError("Detection failed");
            }
          }

          // Stop camera
          stream.getTracks().forEach((track) => track.stop());
        }, "image/jpeg");
      });
    } catch (error) {
      console.error("Camera access error:", error);
      setError("Cannot access camera");
    }
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-8">
          Real-Time Person Detection
        </h1>

        {/* Controls */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex gap-4 mb-4">
            <button
              onClick={startStream}
              disabled={isStreaming}
              className="bg-green-500 text-white px-6 py-2 rounded-lg hover:bg-green-600 disabled:bg-gray-400"
            >
              {isStreaming ? "Streaming..." : "Start Real-Time Detection"}
            </button>

            <button
              onClick={stopStream}
              disabled={!isStreaming}
              className="bg-red-500 text-white px-6 py-2 rounded-lg hover:bg-red-600 disabled:bg-gray-400"
            >
              Stop Stream
            </button>

            <button
              onClick={captureFrame}
              className="bg-blue-500 text-white px-6 py-2 rounded-lg hover:bg-blue-600"
            >
              Capture & Detect
            </button>
          </div>

          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
              {error}
            </div>
          )}

          <div className="text-sm text-gray-600">
            <p>
              • <strong>Real-Time Detection:</strong> Shows live video feed with
              person detection overlays
            </p>
            <p>
              • <strong>Capture & Detect:</strong> Takes a single photo from
              your webcam for detection
            </p>
            <p>• Make sure Python detection service is running on port 8000</p>
          </div>
        </div>

        {/* Video Stream */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">Live Detection Feed</h2>
            <div className="flex items-center gap-2">
              <div
                className={`w-3 h-3 rounded-full ${
                  isStreaming ? "bg-green-500 animate-pulse" : "bg-gray-400"
                }`}
              ></div>
              <span className="text-sm text-gray-600">
                {isStreaming ? "Live" : "Stopped"}
              </span>
            </div>
          </div>

          <div className="relative border-2 border-dashed border-gray-300 rounded-lg min-h-[400px] flex items-center justify-center">
            {isStreaming ? (
              <img
                ref={streamRef}
                alt="Real-time detection stream"
                className="max-w-full max-h-[600px] object-contain"
              />
            ) : (
              <div className="text-center text-gray-500">
                <div className="text-6xl mb-4">📹</div>
                <p>
                  Click "Start Real-Time Detection" to begin live video feed
                </p>
                <p className="text-sm mt-2">
                  Detection will show bounding boxes around detected persons
                </p>
              </div>
            )}
          </div>

          {detectionCount > 0 && (
            <div className="mt-4 bg-blue-100 border border-blue-400 text-blue-700 px-4 py-3 rounded">
              <strong>Last Detection:</strong> {detectionCount} person(s)
              detected
            </div>
          )}
        </div>

        {/* Instructions */}
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 mt-6">
          <h3 className="text-lg font-semibold text-yellow-800 mb-2">
            Setup Instructions
          </h3>
          <ol className="list-decimal list-inside text-yellow-700 space-y-1">
            <li>
              Make sure Python detection service is running:{" "}
              <code className="bg-yellow-200 px-2 py-1 rounded">
                python detection_service_v2.py
              </code>
            </li>
            <li>Allow camera access when prompted by your browser</li>
            <li>Click "Start Real-Time Detection" to begin live stream</li>
            <li>Green bounding boxes will appear around detected persons</li>
            <li>Use "Capture & Detect" for single frame analysis</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
