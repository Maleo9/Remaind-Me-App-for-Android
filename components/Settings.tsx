"use client";
import { useAuth } from "./AuthProvider";
import { LogOut, LogIn, UserCircle, CalendarCheck } from "lucide-react";
import Image from "next/image";

export default function Settings() {
  const { user, signIn, logout, isSigningIn } = useAuth();

  return (
    <div className="flex flex-col h-full p-4 space-y-6">
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center text-center space-y-4">
        {user ? (
          <>
            {user.photoURL ? (
              <div className="relative w-20 h-20 rounded-full border-4 border-blue-50 overflow-hidden">
                <Image src={user.photoURL} alt="Profile" fill referrerPolicy="no-referrer" className="object-cover" />
              </div>
            ) : (
              <UserCircle size={80} className="text-gray-400" />
            )}
            <div>
              <h2 className="text-xl font-bold text-gray-900">{user.displayName}</h2>
              <p className="text-gray-500">{user.email}</p>
            </div>
            <div className="flex items-center gap-2 text-sm text-green-600 bg-green-50 px-3 py-1 rounded-full font-medium">
              <CalendarCheck size={16} />
              Google Calendar Connected
            </div>
            <button
              onClick={logout}
              className="mt-4 flex items-center gap-2 px-6 py-2.5 bg-red-50 text-red-600 rounded-lg font-medium hover:bg-red-100 transition-colors w-full justify-center"
            >
              <LogOut size={18} />
              Sign Out
            </button>
          </>
        ) : (
          <>
            <div className="w-20 h-20 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 mb-2">
              <UserCircle size={40} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Not Signed In</h2>
              <p className="text-gray-500 text-sm mt-1">Sign in to sync your reminders and timers with Google Calendar.</p>
            </div>
            <button
              onClick={signIn}
              disabled={isSigningIn}
              className="mt-4 flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors w-full justify-center shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <LogIn size={18} />
              {isSigningIn ? "Signing In..." : "Sign In with Google"}
            </button>
          </>
        )}
      </div>

      <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 text-sm text-gray-600">
        <h3 className="font-semibold text-gray-900 mb-2">About Google Calendar Sync</h3>
        <p className="mb-2">
          When you sign in, this app requests permission to manage your Google Calendar events.
        </p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Reminders can be saved as 30-minute events.</li>
          <li>Timers can be logged as events matching their duration.</li>
          <li>Events include a 10-minute popup notification.</li>
        </ul>
        
        <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-amber-800">
          <h4 className="font-semibold mb-1">Seeing a &quot;Google hasn&apos;t verified this app&quot; warning?</h4>
          <p className="text-xs">
            Because this is a development app, Google shows a safety warning. To proceed, click <strong>&quot;Advanced&quot;</strong> at the bottom left of the warning screen, then click <strong>&quot;Go to [App Name] (unsafe)&quot;</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}
