import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import anahtarLogo from "@/assets/anahtar-parti-logo-renkli.svg.asset.json";

const Index = () => {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user && role) navigate("/anasayfa", { replace: true });
  }, [loading, user, role, navigate]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center px-4 text-center">
        <div className="w-40 h-40 md:w-56 md:h-56 mb-8">
          <img
            src={anahtarLogo.url}
            alt="Anahtar Parti logosu"
            width={512}
            height={512}
            className="w-full h-full object-contain"
          />
        </div>
        <h1 className="text-3xl md:text-5xl font-bold mb-8">
          Anahtar Parti Seçim Takip Sistemi
        </h1>
        <Button asChild size="lg" variant="default">
          <Link to="/giris">Giriş Yap</Link>
        </Button>
      </main>

      <footer className="border-t">
        <div className="container py-6 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} Anahtar Parti · Seçim Takip Sistemi
        </div>
      </footer>
    </div>
  );
};

export default Index;
