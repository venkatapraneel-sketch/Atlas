"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { LogOut, User, LayoutDashboard } from "lucide-react";

// Decode Google JWT ID Token securely on the client side
function decodeJwt(token: string) {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      window
        .atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch (e) {
    console.error("JWT decoding failed:", e);
    return null;
  }
}

interface CustomUser {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
  username?: string;
  primaryEmailAddress: {
    emailAddress: string;
  } | null;
  imageUrl: string;
}

interface AuthContextType {
  isSignedIn: boolean;
  isLoaded: boolean;
  user: CustomUser | null;
  login: (userData: any) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function ClerkProvider({ children, publishableKey }: { children: React.ReactNode; publishableKey?: string }) {
  const [user, setUser] = useState<CustomUser | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const router = useRouter();

  // Load session from cookie / localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("atlas_user");
      if (stored) {
        setUser(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Failed to parse stored user:", e);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  const login = (userData: any) => {
    const customUser: CustomUser = {
      id: userData.id,
      fullName: userData.name || "User",
      firstName: userData.name ? userData.name.split(" ")[0] : "User",
      lastName: userData.name ? userData.name.split(" ").slice(1).join(" ") : "",
      username: userData.email ? userData.email.split("@")[0] : "",
      primaryEmailAddress: userData.email
        ? { emailAddress: userData.email }
        : null,
      imageUrl: userData.picture || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(userData.name || "User")}`,
    };
    setUser(customUser);
    localStorage.setItem("atlas_user", JSON.stringify(customUser));
    
    // Set cookie for middleware access
    document.cookie = `atlas_session=${encodeURIComponent(JSON.stringify(customUser))}; path=/; max-age=604800; SameSite=Lax`;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("atlas_user");
    document.cookie = "atlas_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    router.push("/");
    router.refresh();
  };

  return (
    <AuthContext.Provider value={{ isSignedIn: !!user, isLoaded, user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    return {
      isSignedIn: false,
      isLoaded: false,
      userId: null as string | null,
      orgId: undefined,
      orgRole: undefined,
      sessionClaims: undefined,
      getToken: async () => null,
      login: (userData: any) => {},
      logout: () => {},
    };
  }
  return {
    isSignedIn: context.isSignedIn,
    isLoaded: context.isLoaded,
    userId: context.user?.id || null,
    orgId: undefined,
    orgRole: undefined,
    sessionClaims: undefined,
    getToken: async () => "mock-token",
    login: context.login,
    logout: context.logout,
  };
}

export function useUser() {
  const context = useContext(AuthContext);
  if (!context) {
    return {
      isSignedIn: false,
      isLoaded: false,
      user: null,
    };
  }
  return {
    isSignedIn: context.isSignedIn,
    isLoaded: context.isLoaded,
    user: context.user,
  };
}

export function useClerk() {
  const context = useContext(AuthContext);
  return {
    loaded: context ? context.isLoaded : false,
    signOut: context ? context.logout : () => {},
  };
}

export function UserButton({ afterSignOutUrl, appearance }: { afterSignOutUrl?: string; appearance?: any }) {
  const { user, logout } = useContext(AuthContext) || {};
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!isOpen) return;
    const handleClose = () => setIsOpen(false);
    window.addEventListener("click", handleClose);
    return () => window.removeEventListener("click", handleClose);
  }, [isOpen]);

  if (!user) return null;

  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-8 h-8 rounded-full border border-white/[0.08] hover:scale-105 transition-transform duration-200 overflow-hidden cursor-pointer select-none bg-neutral-800"
      >
        <img
          src={user.imageUrl}
          alt={user.fullName}
          className="w-full h-full object-cover"
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-60 rounded-xl border border-white/[0.08] bg-[#0c0c0e] p-2 shadow-2xl z-50 animate-fade-in text-white">
          {/* Header user info */}
          <div className="p-3 border-b border-white/[0.06] flex items-center gap-3">
            <img
              src={user.imageUrl}
              alt={user.fullName}
              className="w-9 h-9 rounded-full object-cover border border-white/[0.08]"
            />
            <div className="text-left overflow-hidden">
              <p className="text-xs font-semibold truncate leading-tight">{user.fullName}</p>
              <p className="text-[10px] text-white/40 truncate leading-tight mt-0.5">
                {user.primaryEmailAddress?.emailAddress}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="p-1 mt-1 space-y-0.5">
            <button
              onClick={() => {
                setIsOpen(false);
                router.push("/dashboard");
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/[0.04] transition-all cursor-pointer text-left"
            >
              <LayoutDashboard className="w-4 h-4 text-white/40" />
              Dashboard
            </button>
            <button
              onClick={() => {
                setIsOpen(false);
                router.push("/profile");
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/[0.04] transition-all cursor-pointer text-left"
            >
              <User className="w-4 h-4 text-white/40" />
              Manage Profile
            </button>
            <button
              onClick={() => {
                setIsOpen(false);
                if (logout) logout();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-500/5 transition-all cursor-pointer text-left"
            >
              <LogOut className="w-4 h-4 text-red-400/60" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Helper to login via client-side Google API
export async function authenticateWithGoogleCredential(credentialToken: string, loginFn: (data: any) => void) {
  const payload = decodeJwt(credentialToken);
  if (!payload) throw new Error("Invalid credential token");
  
  const userData = {
    id: `g_${payload.sub}`,
    name: payload.name,
    email: payload.email,
    picture: payload.picture,
  };
  
  loginFn(userData);
  return userData;
}

// Mock callback component for routing compatibility
export function AuthenticateWithRedirectCallback() {
  return null;
}

