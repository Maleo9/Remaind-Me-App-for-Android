"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { User, onAuthStateChanged, signInWithPopup, signOut, GoogleAuthProvider } from "firebase/auth";
import { auth, googleProvider } from "@/firebase";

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
      const result = await signInWithPopup(auth, googleProvider);
      // @ts-ignore
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setGoogleAccessToken(credential.accessToken);
      }
    } catch (error: any) {
      const errorCode = error?.code || '';
      if (errorCode.includes('popup-closed') || errorCode.includes('cancelled-popup')) {
        console.log("Sign in popup closed or cancelled.");
      } else {
        console.error("Error signing in", error);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setGoogleAccessToken(null);
  };

  const getFreshToken = async () => {
    if (googleAccessToken) return googleAccessToken;
    if (isSigningIn) return null;
    setIsSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      // @ts-ignore
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setGoogleAccessToken(credential.accessToken);
        return credential.accessToken;
      }
    } catch (error: any) {
      const errorCode = error?.code || '';
      if (errorCode.includes('popup-closed') || errorCode.includes('cancelled-popup')) {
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
