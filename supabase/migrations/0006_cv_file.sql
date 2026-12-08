-- =============================================================
-- 0006: an uploadable CV (PDF) for the "Download CV" button.
-- Run once in Supabase Dashboard > SQL Editor after 0005.
-- Until this runs (or while no file is uploaded) the site serves
-- the CV bundled with the code at /Md-Adnan-Hossain-Mayaz-CV.pdf.
-- =============================================================

alter table public.profile add column if not exists cv_url text;

-- Let the media bucket hold PDFs as well as images (still 5 MB per file).
update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'application/pdf']
where id = 'media';
