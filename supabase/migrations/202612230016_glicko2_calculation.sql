-- S41_03_Glicko2_Calculation
-- Reference: Mark E. Glickman, https://www.glicko.net/glicko/glicko2.pdf
-- Pure calculation for one player. No table reads or writes.
BEGIN;

CREATE FUNCTION public.glicko2_calculate(
  p_rating float8, p_rd float8, p_sigma float8,
  p_opponents float8[], p_opponent_rds float8[], p_scores float8[]
) RETURNS TABLE (new_rating float8, new_rd float8, new_volatility float8)
LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  scale_factor CONSTANT float8 := 173.7178;
  tau CONSTANT float8 := 0.5;
  n integer := cardinality(p_scores);
  phi float8;
  i integer;
  weight float8;
  expected float8;
  information float8 := 0;
  residual float8 := 0;
  variance float8;
  delta2 float8;
  a float8;
  lo float8;
  hi float8;
  x float8;
  ex float8;
  z float8;
  fx float8;
  next_phi float8;
BEGIN
  IF p_rating IS NULL OR NOT (abs(p_rating) < 'Infinity'::float8)
     OR p_rd IS NULL OR NOT (p_rd > 0 AND p_rd < 'Infinity'::float8)
     OR p_sigma IS NULL OR NOT (p_sigma > 0 AND p_sigma < 'Infinity'::float8)
     OR n IS NULL OR n < 1
     OR cardinality(p_opponents) IS DISTINCT FROM n
     OR cardinality(p_opponent_rds) IS DISTINCT FROM n
     OR array_ndims(p_scores) <> 1 OR array_ndims(p_opponents) <> 1
     OR array_ndims(p_opponent_rds) <> 1
     OR array_lower(p_scores,1) <> 1 OR array_lower(p_opponents,1) <> 1
     OR array_lower(p_opponent_rds,1) <> 1 THEN
    RAISE EXCEPTION 'Invalid Glicko-2 inputs' USING ERRCODE = '22023';
  END IF;

  phi := p_rd / scale_factor;
  FOR i IN 1..n LOOP
    IF p_scores[i] IS NULL OR p_scores[i] NOT IN (0, 0.5, 1)
       OR p_opponents[i] IS NULL OR NOT (abs(p_opponents[i]) < 'Infinity'::float8)
       OR p_opponent_rds[i] IS NULL
       OR NOT (p_opponent_rds[i] > 0 AND p_opponent_rds[i] < 'Infinity'::float8) THEN
      RAISE EXCEPTION 'Invalid opponent or score at position %', i USING ERRCODE = '22023';
    END IF;
    weight := 1 / sqrt(1 + 3 * (p_opponent_rds[i] / scale_factor)^2 / pi()^2);
    -- The common rating centre cancels when taking the difference.
    expected := 1 / (1 + exp(weight * (p_opponents[i] - p_rating) / scale_factor));
    information := information + weight^2 * expected * (1 - expected);
    residual := residual + weight * (p_scores[i] - expected);
  END LOOP;
  IF information <= 0 THEN RAISE EXCEPTION 'No numerical information'; END IF;
  variance := 1 / information;
  delta2 := (variance * residual)^2;
  a := ln(p_sigma^2);

  -- Bracket the volatility root, then bisect until the log-scale error is small.
  z := phi^2 + variance;
  IF delta2 > z THEN
    lo := least(a, ln(delta2 - z));
    hi := greatest(a, ln(delta2 - z));
  ELSE
    hi := a;
    lo := a - tau;
    FOR i IN 1..100 LOOP
      ex := exp(lo);
      fx := ex * (delta2 - z - ex) / (2 * (z + ex)^2) - (lo - a) / tau^2;
      EXIT WHEN fx >= 0;
      IF i = 100 THEN RAISE EXCEPTION 'Volatility root not bracketed'; END IF;
      lo := lo - tau;
    END LOOP;
  END IF;
  FOR i IN 1..100 LOOP
    EXIT WHEN hi - lo <= 1e-10;
    x := (lo + hi) / 2;
    ex := exp(x);
    fx := ex * (delta2 - z - ex) / (2 * (z + ex)^2) - (x - a) / tau^2;
    IF fx > 0 THEN lo := x; ELSE hi := x; END IF;
  END LOOP;
  IF hi - lo > 1e-10 THEN RAISE EXCEPTION 'Volatility did not converge'; END IF;
  new_volatility := exp((lo + hi) / 4);
  next_phi := 1 / sqrt(1 / (phi^2 + new_volatility^2) + information);
  new_rating := p_rating + scale_factor * next_phi^2 * residual;
  new_rd := scale_factor * next_phi;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.glicko2_calculate(float8,float8,float8,float8[],float8[],float8[])
FROM PUBLIC, anon, authenticated;

-- Roll back the installation if the published example fails.
DO $$
DECLARE sample record;
BEGIN
  SELECT * INTO STRICT sample FROM public.glicko2_calculate(
    1500, 200, 0.06, ARRAY[1400,1550,1700], ARRAY[30,100,300], ARRAY[1,0,0]);
  IF abs(sample.new_rating - 1464.06) > 0.01
     OR abs(sample.new_rd - 151.52) > 0.01
     OR abs(sample.new_volatility - 0.05999) > 0.00001 THEN
    RAISE EXCEPTION 'Glicko-2 reference check failed';
  END IF;
END;
$$;
COMMIT;

-- Synthetic examples only. No actual player records are changed.
SELECT scenario, 1200 AS starting_rating,
       round(r.new_rating::numeric,2) AS new_rating,
       round(r.new_rd::numeric,2) AS new_rd,
       round(r.new_volatility::numeric,8) AS new_volatility
FROM (VALUES ('Win',1.0),('Draw',0.5),('Loss',0.0)) AS example(scenario,score)
CROSS JOIN LATERAL public.glicko2_calculate(
  1200,350,0.06,ARRAY[1200],ARRAY[350],ARRAY[example.score]) AS r
ORDER BY r.new_rating DESC;
