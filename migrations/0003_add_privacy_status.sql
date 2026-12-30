-- Adds YouTube privacy selection to new UpItQ posts. Existing rows default to private.
ALTER TABLE upitq_posts ADD COLUMN privacy_status TEXT NOT NULL DEFAULT 'private'
CHECK (privacy_status IN ('public', 'unlisted', 'private'));
