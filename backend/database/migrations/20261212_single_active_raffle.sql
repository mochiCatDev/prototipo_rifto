USE rifto_db;

-- Conserva únicamente la rifa activa más reciente antes de aplicar la
-- restricción. Si no existe ninguna activa, la actualización no cambia filas.
UPDATE raffles
SET status = 'closed'
WHERE status = 'active'
  AND id <> (
    SELECT id
    FROM raffles
    WHERE status = 'active'
    ORDER BY id DESC
    LIMIT 1
  );

ALTER TABLE raffles
  ADD COLUMN IF NOT EXISTS active_marker TINYINT
    GENERATED ALWAYS AS (
      CASE WHEN status = 'active' THEN 1 ELSE NULL END
    ) STORED;

ALTER TABLE raffles
  ADD UNIQUE INDEX IF NOT EXISTS uq_raffles_single_active (active_marker);
