# Supabase setup (optional login and backup)

The login and backup feature stays hidden until `sf-supabase-config.js` holds a project URL and the public anon key.

1. Create a free project at https://supabase.com (sign in with GitHub or Google).
2. In the project, open SQL Editor and run the SQL below once.
3. Authentication > Providers > Email: keep it enabled.
4. Authentication > URL Configuration: set Site URL to `https://ym6642909-pixel.github.io/StudyFlow/` and add the same address under Redirect URLs.
5. Google sign-in: create an OAuth client in Google Cloud Console (type Web application). Add the redirect URI shown on Supabase under Authentication > Providers > Google (it looks like `https://<project>.supabase.co/auth/v1/callback`). Paste the client ID and client secret into that Supabase page, and enable it.
6. Project Settings > API: copy the Project URL and the `anon` public key. Never use or share the `service_role` key.

```sql
create table if not exists public.sf_backups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.sf_backups enable row level security;
create policy "own select" on public.sf_backups for select using (auth.uid() = user_id);
create policy "own insert" on public.sf_backups for insert with check (auth.uid() = user_id);
create policy "own update" on public.sf_backups for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own delete" on public.sf_backups for delete using (auth.uid() = user_id);
```

Each user can only read and write their own row. The AI key and the PDF files themselves are never uploaded.
