/**
 * Cross-device transport via Supabase Realtime broadcast channels. NOT CONNECTED YET.
 *
 * To enable (next phase):
 *  1. Create a free Supabase project. Put its URL + anon key in .env.local:
 *       VITE_SUPABASE_URL=https://<ref>.supabase.co
 *       VITE_SUPABASE_ANON_KEY=...
 *  2. npm i @supabase/supabase-js and implement the Transport interface with
 *     supabase.channel(`room:${room}`, { config: { broadcast: { self: false } } })
 *  3. Add <ref>.supabase.co to the cloud environment's allowed hosts.
 */
export {};
