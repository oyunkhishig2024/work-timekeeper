-- Up Migration
-- The install key of a phone may belong to only ONE ACTIVE device (PRD 6.7 buddy punching: DEVICE_CONFLICT). Until now the key was
-- unique across every device row, so a phone could never be registered for a second person: the disabled, lost or replaced device
-- of the first person kept the key for good, and on an iPhone the key survives deleting the app. The key stays on the old row (it is
-- history, and shows which phone it was); only an active device holds it exclusively.

DROP INDEX device_attestation_key_idx;
CREATE UNIQUE INDEX device_attestation_key_idx ON device (tenant_id, attestation_key_id)
  WHERE attestation_key_id IS NOT NULL AND status = 'ACTIVE';
-- The lookups by key (the event batch, the conflict alert) still want an index over every status.
CREATE INDEX device_attestation_key_any_idx ON device (tenant_id, attestation_key_id)
  WHERE attestation_key_id IS NOT NULL;

-- Down Migration
-- Keys that two rows now share cannot go back under the old rule: the newest row (active first) keeps its key, the others lose it.
UPDATE device SET attestation_key_id = NULL WHERE id IN (
  SELECT id FROM (
    SELECT id, row_number() OVER (
             PARTITION BY tenant_id, attestation_key_id
             ORDER BY (status = 'ACTIVE') DESC, registered_at DESC, id) AS rn
      FROM device WHERE attestation_key_id IS NOT NULL
  ) ranked WHERE rn > 1
);
DROP INDEX device_attestation_key_any_idx;
DROP INDEX device_attestation_key_idx;
CREATE UNIQUE INDEX device_attestation_key_idx ON device (tenant_id, attestation_key_id) WHERE attestation_key_id IS NOT NULL;
