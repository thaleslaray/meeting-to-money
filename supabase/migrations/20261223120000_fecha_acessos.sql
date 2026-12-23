-- Revisão de segurança.

-- 1. Promover admin é só para o dono do banco (SQL Editor) e o service_role.
REVOKE EXECUTE ON FUNCTION public.assign_admin_to_user(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_admin_to_user(text) TO service_role;

-- 2. A cota mensal só muda pela função abaixo: sem isso o usuário zerava o próprio contador.
DROP POLICY IF EXISTS "Users can insert their own usage" ON public.usage_limits;
DROP POLICY IF EXISTS "Users can update their own usage" ON public.usage_limits;

-- 3. Cada um só consome a própria cota.
CREATE OR REPLACE FUNCTION public.check_and_increment_usage(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_month_year TEXT := to_char(now(), 'YYYY-MM');
  v_current_count INTEGER;
  v_limit INTEGER := 30;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND p_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.usage_limits (user_id, month_year, diagnostics_count)
  VALUES (p_user_id, v_month_year, 0)
  ON CONFLICT (user_id, month_year) DO NOTHING;

  SELECT diagnostics_count INTO v_current_count
  FROM public.usage_limits
  WHERE user_id = p_user_id AND month_year = v_month_year
  FOR UPDATE;

  IF v_current_count >= v_limit THEN
    RETURN jsonb_build_object('allowed', false, 'current', v_current_count, 'limit', v_limit,
      'message', 'Limite mensal de diagnósticos atingido');
  END IF;

  UPDATE public.usage_limits
  SET diagnostics_count = diagnostics_count + 1, updated_at = now()
  WHERE user_id = p_user_id AND month_year = v_month_year;

  RETURN jsonb_build_object('allowed', true, 'current', v_current_count + 1, 'limit', v_limit);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_and_increment_usage(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_and_increment_usage(uuid) TO authenticated, service_role;
