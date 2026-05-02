import { AppMode } from "@/lib/secim";
import DetayliGorunum from "@/pages/admin/DetayliGorunum";
import { Card, CardContent } from "@/components/ui/card";
import { GitCompareArrows } from "lucide-react";

const Kiyaslama = ({ viewMode = "yerel" }: { viewMode?: AppMode }) => {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <GitCompareArrows className="w-6 h-6 text-primary" />
          Kıyaslama
        </h1>
        <p className="text-sm text-muted-foreground">
          İki farklı görünümü yan yana karşılaştırın — aynı il için farklı seçim türü, ya da farklı iller için aynı/farklı seçim.
          Her panelde bağımsız olarak il/ilçe seçebilir, seçim türünü değiştirebilirsiniz.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-primary/30">
          <CardContent className="pt-4">
            <div className="mb-3 inline-flex items-center gap-2 px-2 py-1 rounded-md bg-primary/10 text-primary text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-primary" /> Panel A
            </div>
            <DetayliGorunum viewMode={viewMode} />
          </CardContent>
        </Card>

        <Card className="border-accent/30">
          <CardContent className="pt-4">
            <div className="mb-3 inline-flex items-center gap-2 px-2 py-1 rounded-md bg-accent/20 text-accent-foreground text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-accent" /> Panel B
            </div>
            <DetayliGorunum viewMode={viewMode} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Kiyaslama;