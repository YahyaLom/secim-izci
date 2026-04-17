import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { BarChart3, Shield, Users, MapPin } from "lucide-react";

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
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-foreground/10 backdrop-blur text-sm font-medium mb-6">
              <Shield className="w-4 h-4" /> Türkiye Seçim Takip Sistemi
            </div>
            <h1 className="text-4xl md:text-6xl font-bold leading-tight mb-4">
              Sandıktan Genel Sonuca <br /> Anlık Seçim Takibi
            </h1>
            <p className="text-lg md:text-xl opacity-90 mb-8">
              İl, ilçe ve okul bazında müşahit verisi toplayın; gerçek zamanlı analiz ve grafiklerle sonuçları izleyin.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" variant="secondary">
                <Link to="/giris">Giriş Yap</Link>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <section className="container py-16">
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { icon: MapPin, title: "Hiyerarşik Yapı", desc: "Türkiye → İl → İlçe → Okul. 81 il önceden tanımlı." },
            { icon: Users, title: "3 Kullanıcı Rolü", desc: "Superadmin, Admin ve Müşahit için ayrı yetki seviyeleri." },
            { icon: BarChart3, title: "Canlı Analiz", desc: "Bölge bazında pasta ve bar grafiklerle parti dağılımı." },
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
    </div>
  );
};

export default Index;
