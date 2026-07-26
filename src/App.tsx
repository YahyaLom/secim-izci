import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { useBootstrapSuperadmin } from "@/hooks/useBootstrapSuperadmin";
import { ProtectedRoute } from "@/components/ProtectedRoute";

import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Giris from "./pages/Giris";
import SuperadminPanel from "./pages/SuperadminPanel";
import AdminDashboard from "./pages/AdminDashboard";
import MusahitPanel from "./pages/MusahitPanel";
import MusahitYoneticiPanel from "./pages/MusahitYoneticiPanel";

const queryClient = new QueryClient();

const RoleHome = () => {
  const { role, loading } = useAuth();
  if (loading) return null;
  if (role === "superadmin") return <Navigate to="/superadmin" replace />;
  if (role === "admin") return <Navigate to="/admin" replace />;
  if (role === "il_admin") return <Navigate to="/admin" replace />;
  if (role === "musahit") return <Navigate to="/musahit" replace />;
  if (role === "musahit_yonetici") return <Navigate to="/yonetici" replace />;
  return <Navigate to="/giris" replace />;
};

const Bootstrapper = ({ children }: { children: React.ReactNode }) => {
  useBootstrapSuperadmin();
  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Bootstrapper>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/giris" element={<Giris />} />
              <Route path="/giris/superadmin" element={<Giris />} />
              <Route path="/anasayfa" element={<RoleHome />} />
              <Route path="/superadmin/*" element={
                <ProtectedRoute roles={["superadmin"]}><SuperadminPanel /></ProtectedRoute>
              } />
              <Route path="/admin/*" element={
                <ProtectedRoute roles={["admin", "il_admin", "superadmin"]}><AdminDashboard /></ProtectedRoute>
              } />
              <Route path="/musahit" element={
                <ProtectedRoute roles={["musahit"]}><MusahitPanel /></ProtectedRoute>
              } />
              <Route path="/yonetici/*" element={
                <ProtectedRoute roles={["musahit_yonetici"]}><MusahitYoneticiPanel /></ProtectedRoute>
              } />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Bootstrapper>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
