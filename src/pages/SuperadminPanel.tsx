import { Routes, Route, Navigate } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import SuperadminPartiler from "./superadmin/Partiler";
import SuperadminCografya from "./superadmin/Cografya";
import SuperadminKullanicilar from "./superadmin/Kullanicilar";
import SuperadminAyarlar from "./superadmin/Ayarlar";
import SuperadminSonuclar from "./superadmin/Sonuclar";
import SuperadminAdaylar from "./superadmin/Adaylar";

const SuperadminPanel = () => {
  const nav = [
    { to: "/superadmin/partiler", label: "Partiler" },
    { to: "/superadmin/adaylar", label: "Adaylar" },
    { to: "/superadmin/cografya", label: "İl/İlçe/Okul" },
    { to: "/superadmin/kullanicilar", label: "Kullanıcılar" },
    { to: "/superadmin/sonuclar", label: "Sonuçlar" },
    { to: "/superadmin/ayarlar", label: "Ayarlar" },
  ];
  return (
    <AppShell title="Süperadmin Paneli" nav={nav}>
      <Routes>
        <Route index element={<Navigate to="partiler" replace />} />
        <Route path="partiler" element={<SuperadminPartiler />} />
        <Route path="adaylar" element={<SuperadminAdaylar />} />
        <Route path="cografya" element={<SuperadminCografya />} />
        <Route path="kullanicilar" element={<SuperadminKullanicilar />} />
        <Route path="sonuclar/*" element={<SuperadminSonuclar />} />
        <Route path="ayarlar" element={<SuperadminAyarlar />} />
      </Routes>
    </AppShell>
  );
};

export default SuperadminPanel;
