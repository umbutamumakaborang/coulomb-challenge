-- Skema Database Supabase untuk COULOMB CHALLENGE
-- Jalankan seluruh skrip ini di SQL Editor Supabase.

create extension if not exists pgcrypto;

-- 1. Tabel profiles untuk peran pengguna (admin / user)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'user' check (role in ('admin', 'user')),
  created_at timestamptz not null default now()
);

-- Sinkronisasi otomatis saat akun baru dibuat di Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'user')
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Fungsi bantu cek status admin tanpa memicu rekursi RLS
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- 2. Tabel game_results untuk rekap skor setiap percobaan siswa
create table if not exists public.game_results (
  id uuid primary key default gen_random_uuid(),
  student_name text not null check (char_length(btrim(student_name)) between 2 and 60),
  session_1_score integer not null default 0 check (session_1_score in (0, 20)),
  session_2_score integer not null default 0 check (session_2_score in (0, 20)),
  session_3_score integer not null default 0 check (session_3_score in (0, 20)),
  session_4_score integer not null default 0 check (session_4_score in (0, 20)),
  session_5_score integer not null default 0 check (session_5_score in (0, 20)),
  total_score integer not null default 0 check (total_score between 0 and 100),
  correct_count integer not null default 0 check (correct_count between 0 and 5),
  wrong_count integer not null default 0 check (wrong_count between 0 and 5),
  unanswered_count integer not null default 0 check (unanswered_count between 0 and 5),
  started_at timestamptz not null,
  finished_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_game_results_created_at on public.game_results (created_at desc);
create index if not exists idx_game_results_total_score on public.game_results (total_score desc);
create index if not exists idx_game_results_student_name on public.game_results (lower(student_name));

-- 3. Tabel game_answers untuk rincian jawaban per sesi (1 s.d. 5)
create table if not exists public.game_answers (
  id uuid primary key default gen_random_uuid(),
  result_id uuid not null references public.game_results(id) on delete cascade,
  session_number integer not null check (session_number between 1 and 5),
  selected_answer text check (selected_answer in ('A', 'B', 'C', 'D') or selected_answer is null),
  correct_answer text not null check (correct_answer in ('A', 'B', 'C', 'D')),
  is_correct boolean not null default false,
  is_timeout boolean not null default false,
  score integer not null default 0 check (score in (0, 20)),
  created_at timestamptz not null default now(),
  unique (result_id, session_number)
);

create index if not exists idx_game_answers_result_id on public.game_answers (result_id, session_number);

-- 4. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.game_results enable row level security;
alter table public.game_answers enable row level security;

drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id or public.is_admin());

drop policy if exists "game_results_admin_select" on public.game_results;
create policy "game_results_admin_select"
  on public.game_results
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "game_results_admin_delete" on public.game_results;
create policy "game_results_admin_delete"
  on public.game_results
  for delete
  to authenticated
  using (public.is_admin());

drop policy if exists "game_answers_admin_select" on public.game_answers;
create policy "game_answers_admin_select"
  on public.game_answers
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "game_answers_admin_delete" on public.game_answers;
create policy "game_answers_admin_delete"
  on public.game_answers
  for delete
  to authenticated
  using (public.is_admin());

-- 5. Fungsi RPC submit_coulomb_game untuk menyimpan hasil permainan siswa secara atomik
create or replace function public.submit_coulomb_game(
  p_student_name text,
  p_started_at timestamptz,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_name text := btrim(coalesce(p_student_name, ''));
  v_result_id uuid;
  v_finished_at timestamptz := now();
  v_started_at timestamptz := coalesce(p_started_at, v_finished_at);
  v_item jsonb;
  v_session int;
  v_selected text;
  v_correct text;
  v_timeout boolean;
  v_is_correct boolean;
  v_score int;
  v_s1 int := 0;
  v_s2 int := 0;
  v_s3 int := 0;
  v_s4 int := 0;
  v_s5 int := 0;
  v_total int := 0;
  v_correct_count int := 0;
  v_wrong_count int := 0;
  v_unanswered_count int := 0;
  v_seen_sessions int[] := array[]::int[];
begin
  if char_length(v_clean_name) < 2 or char_length(v_clean_name) > 60 then
    raise exception 'Nama siswa harus terdiri dari 2 hingga 60 karakter.';
  end if;

  if jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) <> 5 then
    raise exception 'Data jawaban harus berupa array JSON berisi tepat 5 sesi.';
  end if;

  -- Hitung skor tiap sesi sebelum menyimpan ke game_results
  for v_item in select * from jsonb_array_elements(p_answers)
  loop
    v_session := (v_item ->> 'session_number')::int;
    if v_session is null or v_session < 1 or v_session > 5 or v_session = any(v_seen_sessions) then
      raise exception 'Nomor sesi tidak valid atau duplikat.';
    end if;
    v_seen_sessions := array_append(v_seen_sessions, v_session);

    v_selected := nullif(upper(btrim(coalesce(v_item ->> 'selected_answer', ''))), '');
    v_correct := upper(btrim(coalesce(v_item ->> 'correct_answer', '')));
    v_timeout := coalesce((v_item ->> 'is_timeout')::boolean, false);

    if v_correct not in ('A', 'B', 'C', 'D') then
      raise exception 'Kunci jawaban sesi % tidak valid.', v_session;
    end if;

    if v_timeout or v_selected is null then
      v_selected := null;
      v_timeout := true;
      v_is_correct := false;
      v_score := 0;
      v_unanswered_count := v_unanswered_count + 1;
    elsif v_selected not in ('A', 'B', 'C', 'D') then
      raise exception 'Pilihan jawaban sesi % tidak valid.', v_session;
    elsif v_selected = v_correct then
      v_is_correct := true;
      v_score := 20;
      v_correct_count := v_correct_count + 1;
    else
      v_is_correct := false;
      v_score := 0;
      v_wrong_count := v_wrong_count + 1;
    end if;

    v_total := v_total + v_score;
    case v_session
      when 1 then v_s1 := v_score;
      when 2 then v_s2 := v_score;
      when 3 then v_s3 := v_score;
      when 4 then v_s4 := v_score;
      when 5 then v_s5 := v_score;
    end case;
  end loop;

  if v_started_at > v_finished_at then
    v_started_at := v_finished_at;
  end if;

  insert into public.game_results (
    student_name,
    session_1_score,
    session_2_score,
    session_3_score,
    session_4_score,
    session_5_score,
    total_score,
    correct_count,
    wrong_count,
    unanswered_count,
    started_at,
    finished_at
  )
  values (
    v_clean_name,
    v_s1,
    v_s2,
    v_s3,
    v_s4,
    v_s5,
    v_total,
    v_correct_count,
    v_wrong_count,
    v_unanswered_count,
    v_started_at,
    v_finished_at
  )
  returning id into v_result_id;

  -- Simpan rincian 5 sesi ke game_answers
  for v_item in select * from jsonb_array_elements(p_answers)
  loop
    v_session := (v_item ->> 'session_number')::int;
    v_selected := nullif(upper(btrim(coalesce(v_item ->> 'selected_answer', ''))), '');
    v_correct := upper(btrim(coalesce(v_item ->> 'correct_answer', '')));
    v_timeout := coalesce((v_item ->> 'is_timeout')::boolean, false);

    if v_timeout or v_selected is null then
      v_selected := null;
      v_timeout := true;
      v_is_correct := false;
      v_score := 0;
    else
      v_is_correct := (v_selected = v_correct);
      v_score := case when v_is_correct then 20 else 0 end;
    end if;

    insert into public.game_answers (
      result_id,
      session_number,
      selected_answer,
      correct_answer,
      is_correct,
      is_timeout,
      score
    )
    values (
      v_result_id,
      v_session,
      v_selected,
      v_correct,
      v_is_correct,
      v_timeout,
      v_score
    );
  end loop;

  return jsonb_build_object(
    'result_id', v_result_id,
    'total_score', v_total,
    'correct_count', v_correct_count,
    'wrong_count', v_wrong_count,
    'unanswered_count', v_unanswered_count,
    'finished_at', v_finished_at
  );
end;
$$;

grant execute on function public.submit_coulomb_game(text, timestamptz, jsonb) to anon, authenticated;

-- Contoh promosi akun guru menjadi admin setelah akun terdaftar di Supabase Auth:
-- update public.profiles set role = 'admin' where email = 'guru@sekolah.sch.id';
