-- The project is now called openKeel. Only the untouched default is rewritten:
-- a name the operator chose is left alone.
UPDATE settings
SET value = 'openKeel', updated_at = NOW()
WHERE key IN ('panel_name', 'smtp_from_name') AND value = 'CyberHunter - Panel';
