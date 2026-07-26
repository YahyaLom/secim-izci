import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { BarChart3, Shield, Users, MapPin } from "lucide-react";
import anahtarLogo from "@/assets/anahtar-parti-logo-beyaz.svg.asset.json";

const Index = () => {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user && role) navigate("/anasayfa", { replace: true });
  }, [loading, user, role, navigate]);

  return (
    <div className="min-h-screen bg-background">
      <header className="gradient-hero text-primary-foreground">
        <div className="container py-16 md:py-24">
          <div className="grid md:grid-cols-[1fr_auto] gap-10 items-center">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-foreground/10 backdrop-blur text-sm font-medium mb-6">
                <Shield className="w-4 h-4" /> Anahtar Parti · Seçim Takip Sistemi
              </div>
              <h1 className="text-4xl md:text-6xl font-bold leading-tight mb-4">
                Anahtar Parti <br /> Sandık Takip Merkezi
              </h1>
              <p className="text-lg md:text-xl opacity-90 mb-8">
                Anahtar Parti müşahitleri ve teşkilatı için geliştirilen bu platform; il, ilçe ve okul bazında sandık verilerini
                anlık olarak toplar, doğrular ve Türkiye geneli sonuçları saniyeler içinde raporlar.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg" variant="secondary">
                  <Link to="/giris">Giriş Yap</Link>
                </Button>
              </div>
            </div>
            <div className="hidden md:flex justify-center">
              <div className="w-64 h-64 rounded-3xl bg-primary-foreground/10 backdrop-blur flex items-center justify-center p-6 shadow-elegant">
                <img
                  src={anahtarLogo.url}
                  alt="Anahtar Parti logosu"
                  width={512}
                  height={512}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="container py-16">
        <div className="max-w-3xl mx-auto text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold mb-3">Neden Anahtar Parti Takip Sistemi?</h2>
          <p className="text-muted-foreground">
            Sandık başında görev alan her Anahtar Parti müşahidinin verisi, tek bir merkezde birleşerek şeffaf, doğrulanabilir
            ve gerçek zamanlı bir seçim tablosu oluşturur.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { icon: MapPin, title: "Sandık Bazlı Takip", desc: "81 il, tüm ilçe ve okullarda Anahtar Parti sandıklarının anlık durumu." },
            { icon: Users, title: "Teşkilat Yetkileri", desc: "İl adminleri, müşahit yöneticileri ve müşahitler için ayrı yetki katmanları." },
            { icon: BarChart3, title: "Canlı Sonuç Analizi", desc: "Anahtar Parti'nin genel ve yerel seçim performansı bölge bazında grafiklerle." },
          ].map((f, i) => (
            <div key={i} className="bg-card border rounded-xl p-6 shadow-soft">
              <div className="w-12 h-12 rounded-lg gradient-hero flex items-center justify-center mb-4">
                <f.icon className="w-6 h-6 text-primary-foreground" />
              </div>
              <h3 className="font-semibold text-lg mb-2">{f.title}</h3>
              <p className="text-muted-foreground text-sm">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t">
        <div className="container py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-3">
            <img src={anahtarLogo.url} alt="" width={40} height={40} className="w-10 h-10 object-contain" loading="lazy" />
            <span>© {new Date().getFullYear()} Anahtar Parti · Seçim Takip Sistemi</span>
          </div>
          <span>Şeffaf sayım, güvenilir sonuç.</span>
        </div>
      </footer>
    </div>
  );
};

export default Index;
