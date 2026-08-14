import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useMarka } from "@/hooks/useMarka";

const Index = () => {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();
  const { marka, logolar } = useMarka();

  useEffect(() => {
    if (!loading && user && role) navigate("/anasayfa", { replace: true });
  }, [loading, user, role, navigate]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center px-4 text-center">
        <div className="w-64 md:w-80 mb-8">
          <img
            src={logolar.logo ?? undefined}
            alt={`${marka.ad} logosu`}
            className="w-full h-auto object-contain"
          />
        </div>
        <h1 className="text-3xl md:text-5xl font-bold mb-8">
          {marka.ad} Seçim Takip Sistemi
        </h1>
        <Button asChild size="lg" variant="default">
          <Link to="/giris">Giriş Yap</Link>
        </Button>
      </main>

      <footer className="border-t">
        <div className="container py-6 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} {marka.ad} · Seçim Takip Sistemi
        </div>
      </footer>
    </div>
  );
};

export default Index;
