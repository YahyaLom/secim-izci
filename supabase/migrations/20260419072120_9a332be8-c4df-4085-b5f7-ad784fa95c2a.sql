CREATE OR REPLACE FUNCTION public.increment_login()
 RETURNS TABLE(login_count integer, is_locked boolean, role app_role)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  r public.app_role;
  new_count integer;
  locked boolean;
BEGIN
  SELECT ur.role INTO r FROM public.user_roles ur WHERE ur.user_id = uid LIMIT 1;
  UPDATE public.profiles
     SET login_count = profiles.login_count + 1,
         is_locked = false
   WHERE user_id = uid
   RETURNING profiles.login_count, profiles.is_locked INTO new_count, locked;
  IF new_count IS NULL THEN
    SELECT p.login_count, p.is_locked INTO new_count, locked
      FROM public.profiles p WHERE p.user_id = uid;
  END IF;
  RETURN QUERY SELECT new_count, locked, r;
END; $function$;

-- Unlock all currently locked users
UPDATE public.profiles SET is_locked = false WHERE is_locked = true;