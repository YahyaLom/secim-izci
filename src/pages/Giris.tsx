import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, Navigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Loader2, Shield } from "lucide-react";
import anahtarLogo from "@/assets/anahtar-parti-logo-renkli.svg.asset.json";

const Giris = () => {
  const { loginWithUsername, loginSuperadmin, user, role, loading } = useAuth();
  const navigate = useNavigate();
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
              src={anahtarLogo.url}
              alt="Anahtar Parti logosu"
              width={160}
              height={160}
              className="w-full h-full object-contain"
            />
          </div>
          <CardTitle className="text-2xl">Anahtar Parti Seçim Takip</CardTitle>
          <CardDescription>Teşkilat girişinize uygun sekmeyi seçin</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="kullanici">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="kullanici">Kullanıcı</TabsTrigger>
              <TabsTrigger value="super">
                <Shield className="w-4 h-4 mr-1" /> Süperadmin
              </TabsTrigger>
            </TabsList>

            <TabsContent value="kullanici">
              <form onSubmit={handleUserLogin} className="space-y-4 mt-4">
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
                <p className="text-xs text-muted-foreground text-center">
                  Sınırsız giriş hakkı.
                </p>
              </form>
            </TabsContent>

            <TabsContent value="super">
              <form onSubmit={handleSuperLogin} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="sp">Süperadmin Şifresi</Label>
                  <Input id="sp" type="password" value={superPwd} onChange={(e) => setSuperPwd(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Giriş Yap
                </Button>
                <p className="text-xs text-muted-foreground text-center">
                  Varsayılan şifre: <code className="bg-muted px-1 rounded">superadmin123</code>
                </p>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default Giris;
