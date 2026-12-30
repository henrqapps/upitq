create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  file_name text not null,
  storage_path text not null,
  networks text[] not null default '{}',
  caption text not null default '',
  scheduled_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.posts enable row level security;
drop policy if exists "Users can read their own posts" on public.posts;
drop policy if exists "Users can insert their own posts" on public.posts;
create policy "Users can read their own posts" on public.posts for select to authenticated using (auth.uid() = user_id);
create policy "Users can insert their own posts" on public.posts for insert to authenticated with check (auth.uid() = user_id);

-- Private video bucket policies: users can only manage files inside their own UUID folder.
 drop policy if exists "Users can upload their own videos" on storage.objects;
drop policy if exists "Users can read their own videos" on storage.objects;
drop policy if exists "Users can delete their own videos" on storage.objects;
create policy "Users can upload their own videos" on storage.objects for insert to authenticated with check (bucket_id = 'upitq-videos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can read their own videos" on storage.objects for select to authenticated using (bucket_id = 'upitq-videos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can delete their own videos" on storage.objects for delete to authenticated using (bucket_id = 'upitq-videos' and (storage.foldername(name))[1] = auth.uid()::text);