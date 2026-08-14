import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, Navigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, Shield } from "lucide-react";
import { useMarka } from "@/hooks/useMarka";

const Giris = () => {
  const { loginWithUsername, loginSuperadmin, user, role, loading } = useAuth();
  const navigate = useNavigate();
  const { marka, logolar } = useMarka();
  const location = useLocation();
  const isSuperadminRoute = location.pathname.toLowerCase().startsWith("/giris/superadmin");
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState("");
  const [pwd, setPwd] = useState("");
  const [superPwd, setSuperPwd] = useState("");

  if (loading) return null;
  if (user && role) return <Navigate to="/anasayfa" replace />;

  const handleUserLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await loginWithUsername(username, pwd);
    setBusy(false);
    if (error) { toast.error(error); return; }
    toast.success("Giriş başarılı");
    navigate("/anasayfa");
  };

  const handleSuperLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await loginSuperadmin(superPwd);
    setBusy(false);
    if (error) { toast.error(error); return; }
    toast.success("Giriş başarılı");
    navigate("/anasayfa");
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 gradient-hero">
      <Card className="w-full max-w-md shadow-elegant">
        <CardHeader className="text-center">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-background flex items-center justify-center mb-3 shadow-soft p-2">
            <img
              src={logolar.kare ?? undefined}
              alt={`${marka.ad} logosu`}
              width={160}
              height={160}
              className="w-full h-full object-contain"
            />
          </div>
          <CardTitle className="text-2xl flex items-center justify-center gap-2">
            {isSuperadminRoute && <Shield className="w-5 h-5" />}
            {marka.ad} Seçim Takip
          </CardTitle>
          <CardDescription>
            {isSuperadminRoute ? "Süperadmin girişi" : "Teşkilat girişi"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isSuperadminRoute ? (
            <form onSubmit={handleSuperLogin} className="space-y-4 mt-2">
              <div className="space-y-2">
                <Label htmlFor="sp">Süperadmin Şifresi</Label>
                <Input id="sp" type="password" value={superPwd} onChange={(e) => setSuperPwd(e.target.value)} required autoFocus />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Giriş Yap
              </Button>
            </form>
          ) : (
            <form onSubmit={handleUserLogin} className="space-y-4 mt-2">
              <div className="space-y-2">
                <Label htmlFor="u">Kullanıcı Adı</Label>
                <Input id="u" value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p">Şifre</Label>
                <Input id="p" type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} required autoComplete="current-password" />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Giriş Yap
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Giris;
