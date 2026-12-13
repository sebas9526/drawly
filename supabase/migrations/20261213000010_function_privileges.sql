-- =============================================================================
-- Function privileges, defense in depth.
--
-- PostgreSQL grants EXECUTE on every new function to PUBLIC, which anon
-- inherits. Every admin function already rejects callers without a session
-- (private.require_uid -> 401), but anon should not be able to reach them at
-- all. Revoke everything, then grant back exactly the public portal surface.
-- =============================================================================

alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon;

revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon, authenticated;

grant execute on function
  public.get_public_raffle(text),
  public.list_public_tickets(text, integer, integer),
  public.list_public_collaborators(text),
  public.get_referral_raffles(uuid),
  public.public_reserve(text, integer, text, text, uuid, text, text),
  public.health()
to anon;
