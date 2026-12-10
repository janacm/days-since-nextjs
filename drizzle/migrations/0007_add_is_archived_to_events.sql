-- Add is_archived column to events table
ALTER TABLE IF EXISTS "events" 
ADD COLUMN IF NOT EXISTS "is_archived" BOOLEAN NOT NULL DEFAULT FALSE;
