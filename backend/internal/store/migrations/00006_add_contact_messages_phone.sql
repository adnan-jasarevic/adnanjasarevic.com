-- +goose Up
ALTER TABLE contact_messages
    ADD COLUMN phone text,
    ALTER COLUMN email DROP NOT NULL,
    ADD CONSTRAINT contact_messages_reachable CHECK (email IS NOT NULL OR phone IS NOT NULL);

-- +goose Down
ALTER TABLE contact_messages DROP CONSTRAINT contact_messages_reachable;
UPDATE contact_messages SET email = '' WHERE email IS NULL;
ALTER TABLE contact_messages
    ALTER COLUMN email SET NOT NULL,
    DROP COLUMN phone;
