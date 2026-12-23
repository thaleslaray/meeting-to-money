-- A geração de plano e preço (duas chamadas de IA) ganha teto próprio: 300 por mês,
-- dez por diagnóstico. Fica fora da cota de diagnósticos porque a tela chama a cada seleção.
ALTER TABLE public.usage_limits ADD COLUMN IF NOT EXISTS work_plans_count INTEGER NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.check_and_increment_plan_usage(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_month_year TEXT := to_char(now(), 'YYYY-MM');
  v_count INTEGER;
  v_limit INTEGER := 300;
BEGIN
  INSERT INTO public.usage_limits (user_id, month_year)
  VALUES (p_user_id, v_month_year)
  ON CONFLICT (user_id, month_year) DO NOTHING;

  -- A condição no próprio UPDATE torna a cobrança atômica.
  UPDATE public.usage_limits SET work_plans_count = work_plans_count + 1
  WHERE user_id = p_user_id AND month_year = v_month_year AND work_plans_count < v_limit
  RETURNING work_plans_count INTO v_count;

  RETURN jsonb_build_object('allowed', v_count IS NOT NULL, 'current', coalesce(v_count, v_limit), 'limit', v_limit);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_and_increment_plan_usage(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_increment_plan_usage(uuid) TO service_role;
