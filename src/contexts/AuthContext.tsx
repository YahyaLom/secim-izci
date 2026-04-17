import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session, User } from "@supabase/supabase-js";

export type AppRole = "superadmin" | "admin" | "musahit";

interface ProfileLite {
  user_id: string;
  username: string;
  full_name: string | null;
  login_count: number;
  is_locked: boolean;
  assigned_school_id: string | null;
}

interface AuthCtx {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  profile: ProfileLite | null;
  loading: boolean;
  loginWithUsername: (username: string, password: string) => Promise<{ error?: string }>;
  loginSuperadmin: (password: string) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [profile, setProfile] = useState<ProfileLite | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfileAndRole = async (uid: string) => {
    const [{ data: r }, { data: p }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", uid).maybeSingle(),
      supabase.from("profiles").select("user_id, username, full_name, login_count, is_locked, assigned_school_id").eq("user_id", uid).maybeSingle(),
    ]);
    setRole((r?.role as AppRole) ?? null);
    setProfile(p ?? null);
  };

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        setTimeout(() => { loadProfileAndRole(s.user.id); }, 0);
      } else {
        setRole(null); setProfile(null);
      }
    });
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) await loadProfileAndRole(data.session.user.id);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const refreshProfile = async () => {
    if (user) await loadProfileAndRole(user.id);
  };

  const performLogin = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: "Kullanıcı adı veya şifre hatalı." };

    // increment_login & lock check
    const { data: incData } = await supabase.rpc("increment_login");
    const row = Array.isArray(incData) ? incData[0] : incData;
    if (row?.role === "musahit" && row?.is_locked) {
      // already at limit -> sign out
      await supabase.auth.signOut();
      return { error: "Maksimum giriş hakkınız (3) doldu. Süperadmin ile iletişime geçin." };
    }
    await loadProfileAndRole(data.user.id);
    return {};
  };

  const loginWithUsername = async (username: string, password: string) => {
    const email = `${username.toLowerCase().trim()}@app.local`;
    return performLogin(email, password);
  };

  const loginSuperadmin = async (password: string) => {
    return performLogin("superadmin@app.local", password);
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <Ctx.Provider value={{ user, session, role, profile, loading, loginWithUsername, loginSuperadmin, logout, refreshProfile }}>
      {children}
    </Ctx.Provider>
  );
};

export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used within AuthProvider");
  return c;
};
