import { useState, ReactNode } from "react";
import { Info, ChevronDown, ChevronUp } from "lucide-react";

interface InfoPanelProps {
  title?: string;
  children: ReactNode;
  /** Başlangıçta açık mı? Varsayılan: kapalı */
  defaultOpen?: boolean;
  variant?: "info" | "tip" | "warning";
}

/**
 * Süperadmin sayfalarında bağlama duyarlı yardım/bilgi paneli.
 * Kullanıcıya bir alanın ne işe yaradığını ve değerlerin ne anlama geldiğini açıklar.
 */
export const InfoPanel = ({
  title = "Bu sayfa ne işe yarar?",
  children,
  defaultOpen = false,
  variant = "info",
}: InfoPanelProps) => {
  const [open, setOpen] = useState(defaultOpen);

  const styles =
    variant === "warning"
      ? "border-amber-500/40 bg-amber-500/5"
      : variant === "tip"
        ? "border-emerald-500/40 bg-emerald-500/5"
        : "border-primary/30 bg-primary/5";

  return (
    <div className={`rounded-lg border ${styles} text-sm`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left"
      >
        <Info className="w-4 h-4 text-primary shrink-0" />
        <span className="font-medium flex-1">{title}</span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1 text-xs sm:text-[13px] leading-relaxed text-muted-foreground space-y-2 [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1">
          {children}
        </div>
      )}
    </div>
  );
};

export default InfoPanel;