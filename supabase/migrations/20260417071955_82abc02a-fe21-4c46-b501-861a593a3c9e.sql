
-- =========================================
-- ROLES
-- =========================================
CREATE TYPE public.app_role AS ENUM ('superadmin', 'admin', 'musahit');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- =========================================
-- PROFILES (username, login counter, assigned school)
-- =========================================
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  full_name text,
  login_count integer NOT NULL DEFAULT 0,
  is_locked boolean NOT NULL DEFAULT false,
  assigned_school_id uuid,
  plain_password text, -- so superadmin can view (per requirements)
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- =========================================
-- SECURITY DEFINER ROLE CHECK
-- =========================================
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.app_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;

-- =========================================
-- GEOGRAPHY: iller, ilceler, okullar
-- =========================================
CREATE TABLE public.iller (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad text NOT NULL UNIQUE,
  plaka integer UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.iller ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ilceler (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  il_id uuid NOT NULL REFERENCES public.iller(id) ON DELETE CASCADE,
  ad text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(il_id, ad)
);
ALTER TABLE public.ilceler ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.okullar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ilce_id uuid NOT NULL REFERENCES public.ilceler(id) ON DELETE CASCADE,
  ad text NOT NULL,
  toplam_secmen integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.okullar ENABLE ROW LEVEL SECURITY;

-- assigned_school_id FK
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_assigned_school_fk
  FOREIGN KEY (assigned_school_id) REFERENCES public.okullar(id) ON DELETE SET NULL;

-- =========================================
-- PARTILER
-- =========================================
CREATE TABLE public.partiler (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad text NOT NULL UNIQUE,
  kisaltma text,
  logo_url text,
  renk text DEFAULT '#3b82f6',
  sira integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.partiler ENABLE ROW LEVEL SECURITY;

-- =========================================
-- SANDIK SONUCLARI
-- =========================================
CREATE TABLE public.sandik_sonuclari (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  okul_id uuid NOT NULL UNIQUE REFERENCES public.okullar(id) ON DELETE CASCADE,
  toplam_secmen integer NOT NULL DEFAULT 0,
  kullanilan_oy integer NOT NULL DEFAULT 0,
  gecersiz_oy integer NOT NULL DEFAULT 0,
  giren_user_id uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sandik_sonuclari ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.parti_oylari (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sandik_id uuid NOT NULL REFERENCES public.sandik_sonuclari(id) ON DELETE CASCADE,
  parti_id uuid NOT NULL REFERENCES public.partiler(id) ON DELETE CASCADE,
  oy_sayisi integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(sandik_id, parti_id)
);
ALTER TABLE public.parti_oylari ENABLE ROW LEVEL SECURITY;

-- =========================================
-- TRIGGERS
-- =========================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_sandik_updated BEFORE UPDATE ON public.sandik_sonuclari
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================
-- RLS POLICIES
-- =========================================

-- user_roles: only superadmin manages; users can read their own
CREATE POLICY "users see own role" ON public.user_roles FOR SELECT
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'superadmin'));
CREATE POLICY "superadmin manages roles" ON public.user_roles FOR ALL
  USING (public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

-- profiles
CREATE POLICY "self read profile" ON public.profiles FOR SELECT
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'superadmin') OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "self update limited" ON public.profiles FOR UPDATE
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'superadmin'));
CREATE POLICY "superadmin insert profiles" ON public.profiles FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'superadmin') OR user_id = auth.uid());
CREATE POLICY "superadmin delete profiles" ON public.profiles FOR DELETE
  USING (public.has_role(auth.uid(), 'superadmin'));

-- iller / ilceler / okullar: herkes okuyabilir (auth), sadece superadmin yazar
CREATE POLICY "auth read iller" ON public.iller FOR SELECT TO authenticated USING (true);
CREATE POLICY "superadmin write iller" ON public.iller FOR ALL
  USING (public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

CREATE POLICY "auth read ilceler" ON public.ilceler FOR SELECT TO authenticated USING (true);
CREATE POLICY "superadmin write ilceler" ON public.ilceler FOR ALL
  USING (public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

CREATE POLICY "auth read okullar" ON public.okullar FOR SELECT TO authenticated USING (true);
CREATE POLICY "superadmin write okullar" ON public.okullar FOR ALL
  USING (public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

-- partiler: tüm authenticated okur, superadmin yazar
CREATE POLICY "auth read partiler" ON public.partiler FOR SELECT TO authenticated USING (true);
CREATE POLICY "superadmin write partiler" ON public.partiler FOR ALL
  USING (public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

-- sandik_sonuclari: tüm auth okur; müşahit yalnızca atanmış okul; admin/superadmin her şey
CREATE POLICY "auth read sandik" ON public.sandik_sonuclari FOR SELECT TO authenticated USING (true);

CREATE POLICY "musahit insert own school" ON public.sandik_sonuclari FOR INSERT
  WITH CHECK (
    public.has_role(auth.uid(), 'musahit')
    AND okul_id = (SELECT assigned_school_id FROM public.profiles WHERE user_id = auth.uid())
    AND giren_user_id = auth.uid()
  );

CREATE POLICY "musahit update own school" ON public.sandik_sonuclari FOR UPDATE
  USING (
    public.has_role(auth.uid(), 'musahit')
    AND okul_id = (SELECT assigned_school_id FROM public.profiles WHERE user_id = auth.uid())
    AND giren_user_id = auth.uid()
  );

CREATE POLICY "admin manage sandik" ON public.sandik_sonuclari FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'superadmin'));

-- parti_oylari: aynı mantık (sandığın sahibi)
CREATE POLICY "auth read parti_oylari" ON public.parti_oylari FOR SELECT TO authenticated USING (true);

CREATE POLICY "musahit insert parti_oylari" ON public.parti_oylari FOR INSERT
  WITH CHECK (
    public.has_role(auth.uid(), 'musahit')
    AND EXISTS (
      SELECT 1 FROM public.sandik_sonuclari s
      JOIN public.profiles p ON p.assigned_school_id = s.okul_id
      WHERE s.id = sandik_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "musahit update parti_oylari" ON public.parti_oylari FOR UPDATE
  USING (
    public.has_role(auth.uid(), 'musahit')
    AND EXISTS (
      SELECT 1 FROM public.sandik_sonuclari s
      JOIN public.profiles p ON p.assigned_school_id = s.okul_id
      WHERE s.id = sandik_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "admin manage parti_oylari" ON public.parti_oylari FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'superadmin'));

-- =========================================
-- INCREMENT LOGIN COUNT (for musahit limit)
-- =========================================
CREATE OR REPLACE FUNCTION public.increment_login()
RETURNS TABLE(login_count integer, is_locked boolean, role public.app_role)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  r public.app_role;
  new_count integer;
  locked boolean;
BEGIN
  SELECT ur.role INTO r FROM public.user_roles ur WHERE ur.user_id = uid LIMIT 1;
  IF r = 'musahit' THEN
    UPDATE public.profiles
       SET login_count = profiles.login_count + 1,
           is_locked = (profiles.login_count + 1 >= 3)
     WHERE user_id = uid
     RETURNING profiles.login_count, profiles.is_locked INTO new_count, locked;
  ELSE
    SELECT p.login_count, p.is_locked INTO new_count, locked
      FROM public.profiles p WHERE p.user_id = uid;
  END IF;
  RETURN QUERY SELECT new_count, locked, r;
END; $$;

-- =========================================
-- SEED 81 İL
-- =========================================
INSERT INTO public.iller (ad, plaka) VALUES
('Adana',1),('Adıyaman',2),('Afyonkarahisar',3),('Ağrı',4),('Amasya',5),
('Ankara',6),('Antalya',7),('Artvin',8),('Aydın',9),('Balıkesir',10),
('Bilecik',11),('Bingöl',12),('Bitlis',13),('Bolu',14),('Burdur',15),
('Bursa',16),('Çanakkale',17),('Çankırı',18),('Çorum',19),('Denizli',20),
('Diyarbakır',21),('Edirne',22),('Elazığ',23),('Erzincan',24),('Erzurum',25),
('Eskişehir',26),('Gaziantep',27),('Giresun',28),('Gümüşhane',29),('Hakkari',30),
('Hatay',31),('Isparta',32),('Mersin',33),('İstanbul',34),('İzmir',35),
('Kars',36),('Kastamonu',37),('Kayseri',38),('Kırklareli',39),('Kırşehir',40),
('Kocaeli',41),('Konya',42),('Kütahya',43),('Malatya',44),('Manisa',45),
('Kahramanmaraş',46),('Mardin',47),('Muğla',48),('Muş',49),('Nevşehir',50),
('Niğde',51),('Ordu',52),('Rize',53),('Sakarya',54),('Samsun',55),
('Siirt',56),('Sinop',57),('Sivas',58),('Tekirdağ',59),('Tokat',60),
('Trabzon',61),('Tunceli',62),('Şanlıurfa',63),('Uşak',64),('Van',65),
('Yozgat',66),('Zonguldak',67),('Aksaray',68),('Bayburt',69),('Karaman',70),
('Kırıkkale',71),('Batman',72),('Şırnak',73),('Bartın',74),('Ardahan',75),
('Iğdır',76),('Yalova',77),('Karabük',78),('Kilis',79),('Osmaniye',80),
('Düzce',81);
