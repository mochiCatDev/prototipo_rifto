USE rifto_db;

ALTER TABLE raffles
  ADD COLUMN IF NOT EXISTS subtitle VARCHAR(200) NULL AFTER title,
  ADD COLUMN IF NOT EXISTS banner_url MEDIUMTEXT NULL AFTER description,
  ADD COLUMN IF NOT EXISTS total_tickets INT NOT NULL DEFAULT 0 AFTER max_tickets,
  ADD COLUMN IF NOT EXISTS draws_at DATE NULL AFTER status;

ALTER TABLE raffles
  MODIFY COLUMN image_url MEDIUMTEXT NULL;

ALTER TABLE prizes
  ADD COLUMN IF NOT EXISTS image_url MEDIUMTEXT NULL AFTER description;

UPDATE raffles r
SET r.total_tickets = (
  SELECT COUNT(*) FROM tickets t WHERE t.raffle_id = r.id
)
WHERE r.total_tickets = 0;
