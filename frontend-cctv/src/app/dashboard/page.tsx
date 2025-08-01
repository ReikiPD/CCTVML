"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";

type DashboardSummary = {
  users: number;
  detections: number;
  detection_logs: number;
};

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const router = useRouter();

  // Ambil token setelah client mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedToken = localStorage.getItem("token");
      setToken(savedToken);
      if (!savedToken) {
        router.push("/login");
      }
    }
  }, [router]);

  // Ambil data summary dari backend
  useEffect(() => {
    if (!token) return;

    const fetchSummary = async () => {
      try {
        const res = await fetch("http://localhost:5000/api/dashboard/summary", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Gagal memuat ringkasan dashboard");
        setSummary(data);
      } catch (err: any) {
        console.error("Error fetch summary:", err);
        setError(err.message || "Terjadi kesalahan");
      }
    };

    fetchSummary();
  }, [token]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-red-50 text-red-700 text-lg font-semibold">
        ❌ {error}
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="min-h-screen flex items-center justify-center text-lg text-gray-600">
        ⏳ Memuat data dashboard...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Navbar />

        <main className="bg-gradient-to-r from-blue-700 to-blue-300 flex-1 p-6">
          <h1 className="text-3xl font-bold mb-6 text-white">📊 Dashboard Overview</h1>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <StatCard
              label="Total Pengguna"
              value={summary.users}
              icon="👥"
              color="from-purple-600 to-blue-600"
            />
            <StatCard
              label="Total Deteksi"
              value={summary.detections}
              icon="🎯"
              color="from-blue-600 to-purple-600"
            />
            <StatCard
              label="Total Log Deteksi"
              value={summary.detection_logs}
              icon="📝"
              color="from-pink-600 to-purple-600"
            />
          </div>
        </main>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number;
  icon: string;
  color: string;
}) {
  return (
    <div className="bg-white rounded-xl p-6 shadow hover:shadow-md transition-all">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-medium text-gray-600">{label}</p>
        <span className="text-xl">{icon}</span>
      </div>
      <h2
        className={`text-4xl font-bold bg-gradient-to-r ${color} text-transparent bg-clip-text`}
      >
        {value}
      </h2>
    </div>
  );
}
