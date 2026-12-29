-- Migration: origem da atividade (change add-meeting-transcript-tasks)
-- Permite destacar no mural as tarefas e demandas criadas a partir de transcrição de reunião.
-- NULL = criada pelos formulários ou pelo assistente.
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS origin TEXT;
ALTER TABLE public.activities DROP CONSTRAINT IF EXISTS activities_origin_check;
ALTER TABLE public.activities ADD CONSTRAINT activities_origin_check CHECK (origin IN ('meeting'));
