"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";

type Recording = {
  id: number;
  start_time: string;
  end_time: string;
  camera_name: string;
  trigger_type: string;
  file_path: string;
  thumbnail_path: string | null;
};

export default function RecordingsPage() {
  const router = useRouter();
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateRange, setDateRange] = useState({
    start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0],
  });
  const [selectedCamera, setSelectedCamera] = useState<string>("all");
  const [cameras, setCameras] = useState<any[]>([]);

  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;

  useEffect(() => {
    if (!token) {
      router.push("/login");
      return;
    }

    fetchCameras();
    fetchRecordings();
  }, [token, router, dateRange, selectedCamera]);

  const fetchCameras = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/cameras", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        throw new Error("Failed to fetch cameras");
      }

      const data = await res.json();
      setCameras(data.cameras);
    } catch (err) {
      console.error("Failed to fetch cameras:", err);
    }
  };

  const fetchRecordings = async () => {
    try {
      const params = new URLSearchParams({
        startDate: dateRange.start,
        endDate: dateRange.end,
        ...(selectedCamera !== "all" && { cameraId: selectedCamera }),
      });

      const res = await fetch(
        `http://localhost:5000/api/recordings?${params}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!res.ok) {
        throw new Error("Failed to fetch recordings");
      }

      const data = await res.json();
      setRecordings(data.recordings);
    } catch (err) {
      console.error("Failed to fetch recordings:", err);
      setError("Failed to load recordings");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (recording: Recording) => {
    try {
      const res = await fetch(
        `http://localhost:5000/api/recordings/${recording.id}/download`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!res.ok) {
        throw new Error("Failed to download recording");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `recording_${recording.id}.mp4`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error("Download error:", err);
      setError("Failed to download recording");
    }
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Navbar />
        <main className="flex-1 p-8 overflow-auto">
          <h1 className="text-2xl font-bold text-white mb-6">
            📼 Recordings
          </h1>

          {/* Filters */}
          <div className="bg-white/95 backdrop-blur-sm p-6 rounded-xl shadow-xl mb-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Start Date
                </label>
                <input
                  type="date"
                  value={dateRange.start}
                  onChange={(e) =>
                    setDateRange((prev) => ({ ...prev, start: e.target.value }))
                  }
                  className="w-full p-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  End Date
                </label>
                <input
                  type="date"
                  value={dateRange.end}
                  onChange={(e) =>
                    setDateRange((prev) => ({ ...prev, end: e.target.value }))
                  }
                  className="w-full p-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Camera
                </label>
                <select
                  value={selectedCamera}
                  onChange={(e) => setSelectedCamera(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-lg"
                >
                  <option value="all">All Cameras</option>
                  {cameras.map((camera) => (
                    <option key={camera.id} value={camera.id}>
                      {camera.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Recordings Grid */}
          {error ? (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative">
              {error}
            </div>
          ) : loading ? (
            <div className="text-white text-center">Loading...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recordings.map((recording) => (
                <div
                  key={recording.id}
                  className="bg-white/95 backdrop-blur-sm p-6 rounded-xl shadow-xl"
                >
                  <div className="aspect-video bg-gray-100 rounded-lg mb-4 relative overflow-hidden">
                    {recording.thumbnail_path ? (
                      <img
                        src={recording.thumbnail_path}
                        alt="Recording thumbnail"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400">
                        No thumbnail
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-medium">
                          {recording.camera_name}
                        </h3>
                        <p className="text-sm text-gray-500">
                          {new Date(recording.start_time).toLocaleString()}
                        </p>
                      </div>
                      <span className="inline-block px-2 py-1 text-xs font-semibold rounded bg-purple-100 text-purple-700">
                        {recording.trigger_type}
                      </span>
                    </div>
                    <button
                      onClick={() => handleDownload(recording)}
                      className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                    >
                      Download
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && recordings.length === 0 && (
            <div className="text-center text-white mt-8">
              No recordings found for the selected period.
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
