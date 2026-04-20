-- Bir sandık yalnızca bir müşahite atanabilir
ALTER TABLE public.musahit_sandik
  ADD CONSTRAINT musahit_sandik_sandik_id_unique UNIQUE (sandik_id);

-- Müşahitlerin atamayı silmesini engelle: sadece superadmin silebilir.
-- Mevcut "superadmin manage musahit_sandik" politikası zaten ALL kapsıyor; ek bir DELETE policy eklemiyoruz, böylece müşahit silme yapamaz.
-- (Self read policy zaten okuma izni veriyor.)