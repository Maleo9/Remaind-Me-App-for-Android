"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "./AuthProvider";
import { Play, Pause, RotateCcw, CalendarPlus } from "lucide-react";

export default function Timer() {
  const { getFreshToken } = useAuth();
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [totalTime, setTotalTime] = useState(0);
  const [logging, setLogging] = useState(false);
  const [lastSessionDuration, setLastSessionDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      audioRef.current = new Audio("https://actions.google.com/sounds/v1/alarms/alarm_clock.ogg");
    }
  }, []);

  const handleTimerComplete = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.play();
    }
    if ("vibrate" in navigator) {
      navigator.vibrate([500, 500, 500, 500, 500]);
    }
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("Timer finished!", {
        body: "Your countdown timer has reached zero.",
        icon: "/favicon.ico"
      });
    } else {
      alert("Timer finished!");
    }
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isActive && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((time) => time - 1);
      }, 1000);
    } else if (isActive && timeLeft === 0) {
      setIsActive(false);
      setLastSessionDuration(totalTime);
      handleTimerComplete();
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft, totalTime, handleTimerComplete]);

  const toggleTimer = () => {
    if (!isActive && timeLeft === 0) {
      const totalSeconds = hours * 3600 + minutes * 60 + seconds;
      if (totalSeconds > 0) {
        setTimeLeft(totalSeconds);
        setTotalTime(totalSeconds);
        setIsActive(true);
      }
    } else {
      setIsActive(!isActive);
    }
  };

  const resetTimer = () => {
    setIsActive(false);
    setTimeLeft(0);
    setTotalTime(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  const handleLogToCalendar = async () => {
    const token = await getFreshToken();
    if (!token) {
      alert("Please sign in to log to Google Calendar.");
      return;
    }

    const title = prompt("Event title:", "Timer session");
    if (!title) return;

    setLogging(true);
    try {
      // Use the last completed session duration if available, otherwise use current input values
      const durationSeconds = lastSessionDuration > 0 ? lastSessionDuration : (hours * 3600 + minutes * 60 + seconds);
      const startTime = new Date();
      const endTime = new Date(startTime.getTime() + durationSeconds * 1000);

      const event = {
        summary: title,
        description: `Timer duration: ${Math.floor(durationSeconds / 3600)}h ${Math.floor((durationSeconds % 3600) / 60)}m ${durationSeconds % 60}s — logged by Reminder App`,
        start: { dateTime: startTime.toISOString() },
        end: { dateTime: endTime.toISOString() }
      };

      const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(event)
      });

      if (res.ok) {
        alert("Saved to Google Calendar!");
      } else {
        const errorData = await res.text();
        console.error("Calendar sync failed:", res.status, errorData);
        alert(`Calendar sync failed (${res.status}). You likely need to enable the "Google Calendar API" in your Google Cloud Console for this project.`);
      }
    } catch (error) {
      console.error("Error logging to calendar", error);
      alert("Failed to log to calendar.");
    } finally {
      setLogging(false);
    }
  };

  const formatTime = (timeInSeconds: number) => {
    const h = Math.floor(timeInSeconds / 3600);
    const m = Math.floor((timeInSeconds % 3600) / 60);
    const s = timeInSeconds % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const progress = totalTime > 0 ? (timeLeft / totalTime) * 100 : 100;
  const strokeDasharray = 283; // 2 * pi * r (r=45)
  const strokeDashoffset = strokeDasharray - (strokeDasharray * progress) / 100;

  return (
    <div className="flex flex-col items-center justify-center h-full space-y-8 p-4">
      <div className="relative w-64 h-64 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="#e5e7eb"
            strokeWidth="8"
          />
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="#2563eb"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-1000 ease-linear"
          />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className="text-4xl font-mono font-bold text-gray-800 tracking-wider">
            {formatTime(timeLeft > 0 ? timeLeft : hours * 3600 + minutes * 60 + seconds)}
          </span>
        </div>
      </div>

      {!isActive && timeLeft === 0 && (
        <div className="flex space-x-4 bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <div className="flex flex-col items-center">
            <label className="text-xs text-gray-500 font-medium uppercase mb-1">Hours</label>
            <input
              type="number"
              min="0"
              max="23"
              value={hours}
              onChange={(e) => setHours(Math.max(0, parseInt(e.target.value) || 0))}
              className="w-16 p-2 text-center text-xl font-semibold border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex flex-col items-center">
            <label className="text-xs text-gray-500 font-medium uppercase mb-1">Minutes</label>
            <input
              type="number"
              min="0"
              max="59"
              value={minutes}
              onChange={(e) => setMinutes(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
              className="w-16 p-2 text-center text-xl font-semibold border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex flex-col items-center">
            <label className="text-xs text-gray-500 font-medium uppercase mb-1">Seconds</label>
            <input
              type="number"
              min="0"
              max="59"
              value={seconds}
              onChange={(e) => setSeconds(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
              className="w-16 p-2 text-center text-xl font-semibold border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      )}

      <div className="flex items-center space-x-6">
        <button
          onClick={toggleTimer}
          className={`w-16 h-16 rounded-full flex items-center justify-center text-white shadow-lg transition-transform hover:scale-105 active:scale-95 ${
            isActive ? "bg-amber-500 hover:bg-amber-600" : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {isActive ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" className="ml-1" />}
        </button>
        
        <button
          onClick={resetTimer}
          disabled={!isActive && timeLeft === 0}
          className="w-14 h-14 rounded-full flex items-center justify-center bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RotateCcw size={24} />
        </button>
      </div>

      <button
        onClick={handleLogToCalendar}
        disabled={logging || (hours === 0 && minutes === 0 && seconds === 0)}
        className="mt-8 flex items-center gap-2 px-6 py-3 bg-white border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <CalendarPlus size={18} className="text-blue-600" />
        {logging ? "Logging..." : "Log to Google Calendar"}
      </button>
    </div>
  );
}
