"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { User, onAuthStateChanged, signInWithPopup, signOut, GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { auth, googleProvider } from "@/firebase";
import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isSigningIn: boolean;
  googleAccessToken: string | null;
  signIn: () => Promise<void>;
  logout: () => Promise<void>;
  getFreshToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);



export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [tokenExpiresAt, setTokenExpiresAt] = useState<number>(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const signIn = async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const response = await FirebaseAuthentication.signInWithGoogle({
          scopes: ['https://www.googleapis.com/auth/calendar.events'],
        });
        const idToken = response.credential?.idToken;
        const accessToken = response.credential?.accessToken;
        
        if (idToken) {
           const credential = GoogleAuthProvider.credential(idToken);
           await signInWithCredential(auth, credential);
        }
        
        if (accessToken) {
          setGoogleAccessToken(accessToken);
          setTokenExpiresAt(Date.now() + 55 * 60 * 1000);
        }
      } else {
        const result = await signInWithPopup(auth, googleProvider);
        // @ts-ignore
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (credential?.accessToken) {
          setGoogleAccessToken(credential.accessToken);
          setTokenExpiresAt(Date.now() + 55 * 60 * 1000);
        }
      }
    } catch (error: any) {
      const errorCode = error?.code || '';
      if (errorCode.includes('popup-closed') || errorCode.includes('cancelled-popup') || error?.error === 'popup_closed_by_user') {
        console.log("Sign in popup closed or cancelled.");
      } else {
        console.error("Error signing in", error);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const logout = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        await FirebaseAuthentication.signOut();
      } catch (e) {
        console.error("Native logout error:", e);
      }
    }
    await signOut(auth);
    setGoogleAccessToken(null);
    setTokenExpiresAt(0);
  };

  const getFreshToken = async () => {
    // Return cached token only if it hasn't expired
    if (googleAccessToken && Date.now() < tokenExpiresAt) return googleAccessToken;
    if (isSigningIn) return null;
    setIsSigningIn(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const response = await FirebaseAuthentication.signInWithGoogle({
          scopes: ['https://www.googleapis.com/auth/calendar.events'],
        });
        const accessToken = response.credential?.accessToken;
        if (accessToken) {
          setGoogleAccessToken(accessToken);
          setTokenExpiresAt(Date.now() + 55 * 60 * 1000);
          return accessToken;
        }
      } else {
        const result = await signInWithPopup(auth, googleProvider);
        // @ts-ignore
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (credential?.accessToken) {
          setGoogleAccessToken(credential.accessToken);
          setTokenExpiresAt(Date.now() + 55 * 60 * 1000);
          return credential.accessToken;
        }
      }
    } catch (error: any) {
      const errorCode = error?.code || '';
      if (errorCode.includes('popup-closed') || errorCode.includes('cancelled-popup') || error?.error === 'popup_closed_by_user') {
        console.log("Token request popup closed or cancelled.");
      } else {
        console.error("Error getting fresh token", error);
      }
    } finally {
      setIsSigningIn(false);
    }
    return null;
  };

  return (
    <AuthContext.Provider value={{ user, loading, isSigningIn, googleAccessToken, signIn, logout, getFreshToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
