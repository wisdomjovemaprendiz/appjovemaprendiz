begin;
create table if not exists public.student_occurrences (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete restrict,
  occurrence_date date not null,
  content text not null check (length(btrim(content)) between 1 and 30000),
  created_by uuid not null,
  created_by_name text not null,
  created_at timestamptz not null default now(),
  updated_by uuid not null,
  updated_by_name text not null,
  updated_by_email text,
  updated_at timestamptz not null default now(),
  revision integer not null default 1 check (revision > 0),
  edit_reason text check (edit_reason is null or length(btrim(edit_reason)) between 1 and 1000)
);
create index if not exists student_occurrences_student_idx on public.student_occurrences (student_id, occurrence_date desc, created_at desc, id);
alter table public.student_occurrences enable row level security;
revoke all on public.student_occurrences from public, anon, authenticated, service_role;
grant select, insert, update on public.student_occurrences to service_role;

create table if not exists public.student_document_categories (
  key text primary key check (key ~ '^extra_[a-z0-9]+(_[a-z0-9]+)*$' and length(key) <= 86),
  label text not null check (length(btrim(label)) between 2 and 80),
  folder text not null unique,
  code text not null,
  created_by uuid not null,
  created_at timestamptz not null default now()
);
alter table public.student_document_categories enable row level security;
revoke all on public.student_document_categories from public, anon, authenticated, service_role;
grant select, insert on public.student_document_categories to service_role;

create or replace function public.student_occurrences_audit_change()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if TG_OP = 'UPDATE' then
    new.student_id := old.student_id;
    new.id := old.id;
    new.created_by := old.created_by;
    new.created_by_name := old.created_by_name;
    new.created_at := old.created_at;
    new.revision := old.revision + 1;
    new.updated_at := now();
    if new.edit_reason is null or length(btrim(new.edit_reason)) = 0 then
      raise exception 'Motivo de alteração obrigatório.';
    end if;
    insert into public.audit_logs (acao,tabela,entity_type,entity_id,user_id,user_email,usuario_nome,valor_anterior,valor_novo,motivo)
      values ('editou_ocorrencia_estagiario','student_occurrences','estagiario',new.student_id,new.updated_by,new.updated_by_email,new.updated_by_name,to_jsonb(old),to_jsonb(new),new.edit_reason);
  else
    insert into public.audit_logs (acao,tabela,entity_type,entity_id,user_id,user_email,usuario_nome,valor_novo,motivo)
      values ('criou_ocorrencia_estagiario','student_occurrences','estagiario',new.student_id,new.updated_by,new.updated_by_email,new.updated_by_name,to_jsonb(new),'Novo registro de acompanhamento.');
  end if;
  return new;
end;
$$;
revoke all on function public.student_occurrences_audit_change() from public, anon, authenticated;
grant execute on function public.student_occurrences_audit_change() to service_role;
drop trigger if exists student_occurrences_audit_trigger on public.student_occurrences;
create trigger student_occurrences_audit_trigger before insert or update on public.student_occurrences
for each row execute function public.student_occurrences_audit_change();
commit;
