"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/detections", label: "CCTV Stream", icon: "📹" },
  { href: "/logs", label: "Logs", icon: "📝" },
  { href: "/testing", label: "Test Model", icon: "🧪" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="relative h-screen">
      <aside
        className={`h-full bg-white border-r shadow-sm md:flex flex-col justify-between transition-all duration-300 ${
          isCollapsed ? "w-20" : "w-64"
        } hidden`}
      >
        <div className={`p-6 ${isCollapsed ? "px-2" : ""}`}>
          {/* Pages Header */}
          {!isCollapsed && (
            <h3 className="text-sm font-semibold text-gray-600 mb-2">Pages</h3>
          )}

          {/* Navigasi */}
          <nav className="space-y-2 mb-8">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`block px-4 py-2 rounded-lg text-sm font-medium transition ${
                  pathname === item.href
                    ? "bg-gradient-to-r from-purple-600 to-blue-600 text-white"
                    : "text-gray-700 hover:bg-purple-100"
                } ${isCollapsed ? "text-center" : "flex items-center"}`}
                title={isCollapsed ? item.label : ""}
              >
                <span className={isCollapsed ? "" : "mr-2"}>{item.icon}</span>
                {!isCollapsed && item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Footer */}
        <p
          className={`text-xs text-gray-400 mb-6 text-center transition-opacity duration-300 ${
            isCollapsed ? "opacity-0" : ""
          }`}
        >
          © 2025 CCTV System
        </p>
      </aside>

      {/* Toggle Button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-4 top-1/2 transform -translate-y-1/2 bg-white border border-gray-200 rounded-full p-2 shadow-md hover:shadow-lg transition-all duration-300 hover:bg-gray-50 group z-10"
        aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        <span className="text-gray-600 transform transition-transform duration-300 block group-hover:scale-110">
          {isCollapsed ? "➡️" : "⬅️"}
        </span>
      </button>
    </div>
  );
}
