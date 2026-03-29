"use client";
import { useState, useEffect } from "react";
import { useAuth } from "./AuthProvider";
import { db } from "@/firebase";
import { collection, addDoc, onSnapshot, query, orderBy, deleteDoc, doc, updateDoc, where } from "firebase/firestore";
import { Calendar, Clock, Repeat, Trash2, Bell, Sparkles, Wand2 } from "lucide-react";
import { format } from "date-fns";
import { GoogleGenAI, Type } from "@google/genai";

export default function Reminders() {
  const { user, getFreshToken } = useAuth();
  const [message, setMessage] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [repeatType, setRepeatType] = useState("Once");
  const [syncCalendar, setSyncCalendar] = useState(false);
  const [reminders, setReminders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Smart Add State
  const [smartInput, setSmartInput] = useState("");
  const [isParsing, setIsParsing] = useState(false);

  useEffect(() => {
    if (!user) return;
    // Query only the user's reminders to satisfy Firestore security rules
    const q = query(collection(db, "reminders"), where("userId", "==", user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data() }))
        .sort((a: any, b: any) => a.timestamp - b.timestamp); // Sort client-side to avoid needing a composite index
      setReminders(data);
    }, (error) => {
      console.error("Firestore snapshot error:", error);
    });
    return unsubscribe;
  }, [user]);

  useEffect(() => {
    if ("Notification" in window) {
      Notification.requestPermission();
    }
  }, []);

  const saveReminder = async (
    msg: string,
    d: string,
    t: string,
    repeat: string,
    sync: boolean
  ) => {
    if (!msg || !d || !t) return;
    if (!user) {
      alert("Please sign in from the Settings tab to set a reminder.");
      return;
    }
    setLoading(true);
    try {
      const timestamp = new Date(`${d}T${t}`).getTime();
      if (isNaN(timestamp)) {
        alert("Invalid date or time format.");
        setLoading(false);
        return;
      }
      
      // Gemini Categorization
      let category = "General";
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY });
        const response = await ai.models.generateContent({
          model: "gemini-3.1-flash-lite-preview",
          contents: `Categorize this reminder into one word (e.g., Work, Personal, Health): ${msg}`,
        });
        category = response.text?.trim() || "General";
      } catch (e: any) {
        console.error("Gemini error", e);
        if (e.message?.includes("API key not valid")) {
          alert("The Gemini API key is invalid. Please check your AI Studio Secrets panel and ensure you have a valid API key.");
        }
      }

      let calendarEventId = "";
      let synced = false;

      if (sync) {
        const token = await getFreshToken();
        if (token) {
          const startTime = new Date(timestamp);
          const endTime = new Date(timestamp + 30 * 60000); // +30 mins
          
          const event = {
            summary: msg,
            description: "Created by Reminder App",
            start: { dateTime: startTime.toISOString() },
            end: { dateTime: endTime.toISOString() },
            reminders: {
              useDefault: false,
              overrides: [{ method: "popup", minutes: 10 }]
            }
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
            const data = await res.json();
            calendarEventId = data.id;
            synced = true;
          } else {
            const errorData = await res.text();
            console.error("Calendar sync failed:", res.status, errorData);
            alert(`Calendar sync failed (${res.status}). You likely need to enable the "Google Calendar API" in your Google Cloud Console for this project.`);
          }
        }
      }

      await addDoc(collection(db, "reminders"), {
        userId: user.uid,
        message: msg,
        timestamp,
        repeatType: repeat,
        category,
        calendarEventId,
        synced,
        notified: false
      });

    } catch (error) {
      console.error("Error adding reminder", error);
      alert("Failed to set reminder.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      reminders.forEach(async (reminder) => {
        // Only trigger if not notified, timestamp is past, and it's within the last 24 hours
        if (
          !reminder.notified &&
          reminder.timestamp <= now &&
          reminder.timestamp > now - 24 * 60 * 60 * 1000
        ) {
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification("Reminder", {
              body: reminder.message,
            });
          } else {
            alert(`Reminder: ${reminder.message}`);
          }
          
          try {
            await updateDoc(doc(db, "reminders", reminder.id), {
              notified: true
            });
          } catch (e) {
            console.error("Failed to update reminder status", e);
          }
        }
      });
    }, 10000); // Check every 10 seconds

    return () => clearInterval(interval);
  }, [reminders]);

  const handleSetReminder = async () => {
    await saveReminder(message, date, time, repeatType, syncCalendar);
    setMessage("");
    setDate("");
    setTime("");
    setSyncCalendar(false);
  };

  const handleSmartAdd = async () => {
    if (!smartInput.trim()) return;
    if (!user) {
      alert("Please sign in from the Settings tab to use Smart Add.");
      return;
    }
    setIsParsing(true);
    try {
      console.log("API Key exists:", !!process.env.NEXT_PUBLIC_GEMINI_API_KEY);
      console.log("API Key length:", process.env.NEXT_PUBLIC_GEMINI_API_KEY?.length);
      const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY as string });
      const now = new Date();
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite-preview",
        contents: `Parse this reminder request: "${smartInput}". The current date and time is ${now.toString()}. Extract the message, date, and time. Ensure date is YYYY-MM-DD and time is HH:MM (24-hour).`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              message: { type: Type.STRING, description: "The core reminder message/task." },
              date: { type: Type.STRING, description: "The date in YYYY-MM-DD format." },
              time: { type: Type.STRING, description: "The time in HH:MM format (24-hour)." }
            },
            required: ["message", "date", "time"]
          }
        }
      });

      let rawText = response.text || "{}";
      // Sanitize potential markdown wrappers
      rawText = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
      
      let parsed: any = {};
      try {
        parsed = JSON.parse(rawText);
      } catch (parseError) {
        console.error("Failed to parse AI response as JSON. Raw text:", rawText);
        alert("AI returned an invalid format. Please try again or use the manual form.");
        return;
      }
      
      if (parsed.message && parsed.date && parsed.time) {
        // Validate date and time before saving
        const timestamp = new Date(`${parsed.date}T${parsed.time}`).getTime();
        if (isNaN(timestamp)) {
          alert("AI returned an invalid date/time format. Please try again or use the manual form.");
          return;
        }
        // Automatically save and sync to calendar
        await saveReminder(parsed.message, parsed.date, parsed.time, "Once", true);
        setSmartInput("");
      } else {
        alert("Could not understand the date or time. Please try again or use the manual form.");
      }
    } catch (error: any) {
      console.error("Smart add error", error);
      if (error.message?.includes("API key not valid")) {
        alert("The Gemini API key is invalid. Please check your AI Studio Secrets panel and ensure you have a valid API key.");
      } else {
        alert("Failed to parse reminder.");
      }
    } finally {
      setIsParsing(false);
    }
  };

  const handleDelete = async (reminder: any) => {
    try {
      if (reminder.synced && reminder.calendarEventId) {
        try {
          const token = await getFreshToken();
          if (token) {
            await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${reminder.calendarEventId}`, {
              method: "DELETE",
              headers: {
                Authorization: `Bearer ${token}`
              }
            });
          }
        } catch (calError) {
          console.error("Failed to delete from Calendar", calError);
        }
      }
      await deleteDoc(doc(db, "reminders", reminder.id));
    } catch (error) {
      console.error("Error deleting", error);
    }
  };

  return (
    <div className="flex flex-col space-y-6">
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 space-y-4" suppressHydrationWarning>
        
        {/* Smart Add Section */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-100 space-y-3">
          <label className="block text-sm font-medium text-blue-900 flex items-center gap-1">
            <Wand2 size={16} className="text-blue-600" /> Smart Add
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={smartInput}
              onChange={(e) => setSmartInput(e.target.value)}
              placeholder='e.g., "Remind me on 1st April at 7:30 pm to book doctor"'
              className="flex-1 p-3 border border-blue-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSmartAdd();
              }}
            />
            <button
              onClick={handleSmartAdd}
              disabled={isParsing || !smartInput.trim()}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {isParsing ? "Parsing..." : "Add"}
            </button>
          </div>
          <p className="text-xs text-blue-700 opacity-80">
            Automatically extracts date, time, and syncs to Google Calendar.
          </p>
        </div>

        <div className="relative flex items-center py-2">
          <div className="flex-grow border-t border-gray-200"></div>
          <span className="flex-shrink-0 mx-4 text-gray-400 text-xs uppercase tracking-wider">Or add manually</span>
          <div className="flex-grow border-t border-gray-200"></div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Reminder Message</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none"
            rows={3}
            placeholder="Type your reminder here..."
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
              <Calendar size={16} /> Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full p-2 border border-gray-200 rounded-lg outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
              <Clock size={16} /> Time
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full p-2 border border-gray-200 rounded-lg outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
            <Repeat size={16} /> Repeat
          </label>
          <select
            value={repeatType}
            onChange={(e) => setRepeatType(e.target.value)}
            className="w-full p-2 border border-gray-200 rounded-lg outline-none bg-white"
          >
            <option value="Once">Once</option>
            <option value="Daily">Every Day</option>
            <option value="Weekdays">Weekdays</option>
            <option value="Weekends">Weekends</option>
          </select>
        </div>

        <div className="flex items-center justify-between py-2">
          <label className="text-sm text-gray-700 flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={syncCalendar}
              onChange={(e) => setSyncCalendar(e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
            />
            Also save to Google Calendar
          </label>
        </div>

        <button
          onClick={handleSetReminder}
          disabled={loading || !message || !date || !time}
          className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {loading ? "Saving..." : !user ? "Sign in to Set Reminder" : <><Bell size={18} /> Set Reminder</>}
        </button>
      </div>

      <div className="space-y-3 pb-4">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">Saved Reminders</h3>
        {reminders.length === 0 ? (
          <p className="text-center text-gray-400 py-8">No reminders yet.</p>
        ) : (
          reminders.map((reminder) => (
            <div key={reminder.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-start justify-between group">
              <div className="flex-1 pr-4">
                <p className="text-gray-900 font-medium break-words">{reminder.message}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-gray-500">
                  <span className="flex items-center gap-1">
                    <Clock size={12} />
                    {format(new Date(reminder.timestamp), "MMM d, yyyy h:mm a")}
                  </span>
                  <span className="flex items-center gap-1">
                    <Repeat size={12} />
                    {reminder.repeatType}
                  </span>
                  {reminder.category && (
                    <span className="flex items-center gap-1 text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
                      <Sparkles size={10} />
                      {reminder.category}
                    </span>
                  )}
                  {reminder.synced && (
                    <span className="flex items-center gap-1 text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                      <Calendar size={10} />
                      Synced
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => handleDelete(reminder)}
                className="text-gray-400 hover:text-red-500 p-2 rounded-lg hover:bg-red-50 transition-colors"
                aria-label="Delete reminder"
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
