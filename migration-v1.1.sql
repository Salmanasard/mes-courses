BEGIN;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON public.lists, public.members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.items TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_list(text), public.join_list(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.delete_list(target uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentification requise'; END IF;
  DELETE FROM public.lists WHERE id = target AND owner = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Suppression non autorisée ou liste inexistante'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_list(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_list(uuid) TO authenticated;
COMMIT;
