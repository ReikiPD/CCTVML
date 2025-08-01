"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  // AI Model Settings
  const [model, setModel] = useState("yolov8n");
  const [confidence, setConfidence] = useState(0.5);
  const [streamUrl, setStreamUrl] = useState("");

  // User Profile Settings
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [token, setToken] = useState<string | null>(null);

  // Load token & saved settings
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedToken = localStorage.getItem("token");
      setToken(savedToken);

      if (!savedToken) {
        router.push("/login");
        return;
      }

      // Load AI settings
      const savedModel = localStorage.getItem("aiModel") || "yolov8n";
      const savedConfidence = localStorage.getItem("confidence") || "0.5";
      const savedStreamUrl = localStorage.getItem("streamUrl") || "";

      setModel(savedModel);
      setConfidence(parseFloat(savedConfidence));
      setStreamUrl(savedStreamUrl);

      // Load user profile
      fetchUserProfile(savedToken);
    }
  }, [router]);

  const fetchUserProfile = async (savedToken: string) => {
    try {
      const response = await fetch("http://localhost:5000/api/user/profile", {
        headers: { Authorization: `Bearer ${savedToken}` },
      });

      if (!response.ok) throw new Error("Failed to fetch profile");

      const data = await response.json();
      if (data.success) {
        setUsername(data.user.username);
        setEmail(data.user.email);
      }
    } catch (error) {
      console.error("Failed to fetch user profile:", error);
      setMessage({ type: "error", text: "Failed to load user profile" });
    }
  };

  const handleAISettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    setLoading(true);
    try {
      // Save to localStorage
      if (typeof window !== "undefined") {
        localStorage.setItem("aiModel", model);
        localStorage.setItem("confidence", confidence.toString());
        localStorage.setItem("streamUrl", streamUrl);
      }

      // Save to backend
      const response = await fetch("http://localhost:5000/api/settings/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ model, confidence, streamUrl }),
      });

      if (!response.ok) throw new Error("Failed to update AI settings");

      setMessage({ type: "success", text: "AI settings updated successfully!" });
    } catch (error) {
      console.error("Error updating AI settings:", error);
      setMessage({ type: "error", text: "Failed to update AI settings" });
    } finally {
      setLoading(false);
    }
  };

  const handleUserUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (newPassword && newPassword !== confirmPassword) {
      setMessage({ type: "error", text: "New passwords do not match" });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("http://localhost:5000/api/user/update", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username,
          email,
          currentPassword,
          newPassword,
        }),
      });

      if (!response.ok) throw new Error("Failed to update profile");

      setMessage({ type: "success", text: "Profile updated successfully!" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      // Refresh profile
      fetchUserProfile(token);
    } catch (error) {
      console.error("Error updating profile:", error);
      setMessage({ type: "error", text: "Failed to update profile" });
    } finally {
      setLoading(false);
    }
  };

  const handleStreamTest = async () => {
    try {
      const response = await fetch(
        `http://localhost:8000/test_stream?url=${encodeURIComponent(streamUrl)}`
      );
      if (!response.ok) throw new Error("Stream test failed");

      const data = await response.json();
      if (data.success) {
        setMessage({ type: "success", text: "Stream connection successful!" });
      } else {
        setMessage({ type: "error", text: "Could not connect to stream" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "Failed to test stream connection" });
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-100">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Navbar />
        <main className="flex-1 p-8 overflow-auto">
          <h1 className="text-2xl font-bold text-gray-800 mb-6">Settings</h1>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* AI Model Settings */}
            <form onSubmit={handleAISettings} className="bg-white p-6 rounded-lg shadow-md">
              <h2 className="text-xl font-semibold mb-4 text-gray-800">
                AI Model Configuration
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Model Selection
                  </label>
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="yolov8n">YOLOv8n (Fastest)</option>
                    <option value="yolov8s">YOLOv8s (Balanced)</option>
                    <option value="yolov8x">YOLOv8x (Most Accurate)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Detection Confidence ({confidence})
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={confidence}
                    onChange={(e) => setConfidence(parseFloat(e.target.value))}
                    className="w-full h-2 bg-gray-200 rounded-lg cursor-pointer accent-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Default RTSP Stream URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={streamUrl}
                      onChange={(e) => setStreamUrl(e.target.value)}
                      placeholder="rtsp://username:password@ip:port/stream"
                      className="flex-1 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={handleStreamTest}
                      className="px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200"
                    >
                      Test
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`w-full mt-6 py-2 px-4 rounded-md text-white font-medium transition-colors
                  ${
                    loading
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-blue-600 hover:bg-blue-700"
                  }`}
              >
                {loading ? "Saving..." : "Save AI Settings"}
              </button>
            </form>

            {/* User Profile Settings */}
            <form onSubmit={handleUserUpdate} className="bg-white p-6 rounded-lg shadow-md">
              <h2 className="text-xl font-semibold mb-4 text-gray-800">
                User Profile
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Current Password
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Leave blank to keep current password"
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`w-full mt-6 py-2 px-4 rounded-md text-white font-medium transition-colors
                  ${
                    loading
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-blue-600 hover:bg-blue-700"
                  }`}
              >
                {loading ? "Updating..." : "Update Profile"}
              </button>
            </form>
          </div>

          {/* Message Display */}
          {message.text && (
            <div
              className={`mt-4 p-4 rounded-md ${
                message.type === "success"
                  ? "bg-green-100 text-green-700 border border-green-300"
                  : "bg-red-100 text-red-700 border border-red-300"
              }`}
            >
              {message.text}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
