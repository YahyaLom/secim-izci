import { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMarka } from "@/hooks/useMarka";

interface NavItem { to: string; label: string; }

export const AppShell = ({ title, nav, children }: { title: string; nav: NavItem[]; children: ReactNode }) => {
  const { logout, profile, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { marka, logolar } = useMarka();

  const handleLogout = async () => {
    await logout();
    navigate("/giris");
  };

  const roleLabel = role === "superadmin" ? "Süperadmin" : role === "admin" ? "Yönetici" : "Müşahit";

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="gradient-hero text-primary-foreground sticky top-0 z-40 shadow-elegant">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/anasayfa" className="shrink-0 flex items-center gap-2">
              <img
                src={logolar.kare ?? undefined}
                alt={`${marka.ad} logosu`}
                width={36}
                height={36}
                className="w-9 h-9 object-contain rounded-md bg-white p-0.5"
              />
              <span className="hidden sm:inline font-bold text-sm md:text-base">{marka.kisa_ad}</span>
            </Link>
            <div className="h-6 w-px bg-primary-foreground/20 hidden sm:block" />
            <div className="min-w-0">
              <p className="font-semibold text-sm md:text-base truncate">{title}</p>
              <p className="text-xs opacity-80 truncate">{profile?.full_name || profile?.username} · {roleLabel}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={handleLogout} className="shrink-0">
            <LogOut className="w-4 h-4 md:mr-1" />
            <span className="hidden md:inline">Çıkış</span>
          </Button>
        </div>
        {nav.length > 0 && (
          <nav className="container overflow-x-auto">
            <ul className="flex gap-1 pb-2">
              {nav.map((n) => {
                const active = location.pathname === n.to || location.pathname.startsWith(n.to + "/");
                return (
                  <li key={n.to}>
                    <Link
                      to={n.to}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "inline-block px-3 py-1.5 text-sm rounded-md whitespace-nowrap transition-colors",
                        active
                          ? "bg-primary-foreground text-primary font-medium"
                          : "text-primary-foreground/85 hover:bg-primary-foreground/10"
                      )}
                    >
                      {n.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </header>
      <main className="container flex-1 py-3 px-3 sm:px-6 md:py-8">{children}</main>
    </div>
  );
};
