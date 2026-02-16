-- Migration: 021_ir_drills_actual_participants
-- Description: Add actual_participants field to track who really participated vs who was invited
-- SOC 2 CC7.4: Better tracking of IR drill participation rates

-- Add actual_participants column (who actually participated in the drill)
ALTER TABLE _vaultbrix.incident_response_drills
ADD COLUMN IF NOT EXISTS invited_participants JSONB NOT NULL DEFAULT '[]';

-- Rename existing participants to be clearer - it will now store actual participants
-- First, copy existing data to invited_participants (they were the invited ones)
UPDATE _vaultbrix.incident_response_drills
SET invited_participants = participants
WHERE invited_participants = '[]'::jsonb;

-- Add comment for clarity
COMMENT ON COLUMN _vaultbrix.incident_response_drills.participants IS 'Actual participants who attended the drill';
COMMENT ON COLUMN _vaultbrix.incident_response_drills.invited_participants IS 'Participants who were invited to the drill';

-- For scheduled drills, participants should be empty (they havent participated yet)
-- For completed drills, participants contains who actually showed up
UPDATE _vaultbrix.incident_response_drills
SET participants = '[]'::jsonb
WHERE status IN ('scheduled', 'cancelled');
