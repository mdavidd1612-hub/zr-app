-- 258_material_texto_extraido_ia.sql
-- v2.17: Columna opcional para guardar el texto ligero extraído en navegador
-- (hasta ~4000 caracteres de PDF/PPTX/DOCX/TXT) y alimentar la generación de
-- Casos IA desde el contenido real de las guías y presentaciones del módulo.

alter table public.content_items
  add column if not exists extracted_text text;

comment on column public.content_items.extracted_text is
  'Extracto de texto plano (máx ~4000 chars) leído en el navegador al subir PDF/PPTX/DOCX/TXT para alimentar generar-casos (IA).';
