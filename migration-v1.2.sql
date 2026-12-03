BEGIN;
CREATE TABLE IF NOT EXISTS public.product_frequency (
 list_id uuid NOT NULL REFERENCES public.lists ON DELETE CASCADE,
 product_key text NOT NULL, name text NOT NULL, uses bigint NOT NULL DEFAULT 1,
 PRIMARY KEY(list_id, product_key)
);
ALTER TABLE public.product_frequency ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS read_frequency ON public.product_frequency;
CREATE POLICY read_frequency ON public.product_frequency FOR SELECT TO authenticated
 USING (EXISTS (SELECT 1 FROM public.members m WHERE m.list_id=product_frequency.list_id AND m.uid=auth.uid()));
REVOKE ALL ON public.product_frequency FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.product_frequency TO authenticated;
INSERT INTO public.product_frequency(list_id,product_key,name,uses)
 SELECT list_id,lower(btrim(name)),min(name),count(*) FROM public.items GROUP BY list_id,lower(btrim(name)) ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION public.count_product_add() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.bought THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN IF NOT OLD.bought THEN RETURN NEW; END IF; END IF;
 INSERT INTO public.product_frequency(list_id,product_key,name,uses) VALUES(NEW.list_id,lower(btrim(NEW.name)),NEW.name,1)
 ON CONFLICT(list_id,product_key) DO UPDATE SET uses=public.product_frequency.uses+1;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.count_product_add() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS count_product_add ON public.items;
CREATE TRIGGER count_product_add AFTER INSERT OR UPDATE OF bought ON public.items FOR EACH ROW EXECUTE FUNCTION public.count_product_add();
COMMIT;
