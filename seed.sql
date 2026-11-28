-- OPTIONAL: only for a brand-new, empty database. Re-running is harmless
-- (existing players are left untouched).
-- Login only checks the username, so the password value is just a placeholder.
INSERT OR IGNORE INTO users (id, username, password_hash, role, team_name) VALUES
  ('u-admin',  'Sylwek',  'changeme', 'admin', 'Lotniki'),
  ('u-user-1', 'Klaudia', 'changeme', 'user',  'Słodziaki'),
  ('u-user-2', 'Artur',   'changeme', 'user',  'Śnieżne Pantery'),
  ('u-user-3', 'Filip',   'changeme', 'user',  'Skrzydlate Lwy');
