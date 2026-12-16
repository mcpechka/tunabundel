// Fill these in from Supabase: Project Settings -> API.
// The anon key is meant to be public; access is enforced by the rules in
// supabase/setup.sql. Never put the service_role key here.
export const SUPABASE_URL = 'https://YOUR-PROJECT.supabase.co';
export const SUPABASE_ANON_KEY = 'YOUR-ANON-KEY';

// Storage bucket that holds the PDFs (created by setup.sql).
export const BUCKET = 'cancionero';

// How long a download link stays valid, in seconds.
export const LINK_SECONDS = 600;
