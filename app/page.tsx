"use client";
import { useState } from "react";
import { Bell, Timer as TimerIcon, Settings as SettingsIcon } from "lucide-react";
import { AuthProvider } from "@/components/AuthProvider";
import Reminders from "@/components/Reminders";
import Timer from "@/components/Timer";
import Settings from "@/components/Settings";

export default function App() {
  const [activeTab, setActiveTab] = useState("reminders");

  return (
    <AuthProvider>
      <div className="flex flex-col h-screen max-w-md mx-auto bg-gray-50 text-gray-900 font-sans shadow-xl border-x">
        <header className="bg-blue-600 text-white p-4 shadow-md z-10">
          <h1 className="text-xl font-semibold">
            {activeTab === 'reminders' && 'Daily Reminders'}
            {activeTab === 'timer' && 'Countdown Timer'}
            {activeTab === 'settings' && 'Settings & Sync'}
          </h1>
        </header>

        <main className="flex-1 overflow-y-auto p-4">
          {activeTab === 'reminders' && <Reminders />}
          {activeTab === 'timer' && <Timer />}
          {activeTab === 'settings' && <Settings />}
        </main>

        <nav className="bg-white border-t flex justify-around p-2 pb-6 z-10">
          <button onClick={() => setActiveTab('reminders')} className={`flex flex-col items-center p-2 w-24 rounded-xl transition-colors ${activeTab === 'reminders' ? 'text-blue-600 bg-blue-50' : 'text-gray-500 hover:bg-gray-100'}`}>
            <Bell size={24} />
            <span className="text-xs mt-1 font-medium">Reminders</span>
          </button>
          <button onClick={() => setActiveTab('timer')} className={`flex flex-col items-center p-2 w-24 rounded-xl transition-colors ${activeTab === 'timer' ? 'text-blue-600 bg-blue-50' : 'text-gray-500 hover:bg-gray-100'}`}>
            <TimerIcon size={24} />
            <span className="text-xs mt-1 font-medium">Timer</span>
          </button>
          <button onClick={() => setActiveTab('settings')} className={`flex flex-col items-center p-2 w-24 rounded-xl transition-colors ${activeTab === 'settings' ? 'text-blue-600 bg-blue-50' : 'text-gray-500 hover:bg-gray-100'}`}>
            <SettingsIcon size={24} />
            <span className="text-xs mt-1 font-medium">Settings</span>
          </button>
        </nav>
      </div>
    </AuthProvider>
  );
}
