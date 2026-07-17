-- ATLAS Migration Rollback Script
-- Reverts applications schema extensions and restores original clean state.

BEGIN;

-- 1. Remove added migration audit logs or temporary tables
DROP TABLE IF EXISTS migration_audit_log;

-- 2. Restore application status to original basic states if any custom states were added
UPDATE applications 
SET status = 'applied' 
WHERE status NOT IN ('applied', 'viewed', 'interview', 'offered', 'rejected');

-- 3. In case the entire applications tracking table needs to be rolled back/recreated:
-- DROP TABLE IF EXISTS applications;

COMMIT;
