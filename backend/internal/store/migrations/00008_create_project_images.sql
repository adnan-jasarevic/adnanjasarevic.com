-- +goose Up
CREATE TABLE project_images (
    project_id   bigint      PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
    content_type text        NOT NULL,
    hash         text        NOT NULL,
    width        integer     NOT NULL,
    height       integer     NOT NULL,
    data         bytea       NOT NULL,
    updated_at   timestamptz NOT NULL DEFAULT now()
);

-- The images are already compressed, so skip Postgres's own compression.
ALTER TABLE project_images ALTER COLUMN data SET STORAGE EXTERNAL;

-- +goose Down
DROP TABLE project_images;
