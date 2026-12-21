-- +goose Up
ALTER TABLE profile
    ADD COLUMN headline_bs text NOT NULL DEFAULT '',
    ADD COLUMN summary_bs  text NOT NULL DEFAULT '',
    ADD COLUMN location_bs text NOT NULL DEFAULT '';

ALTER TABLE experience
    ADD COLUMN role_bs        text   NOT NULL DEFAULT '',
    ADD COLUMN location_bs    text   NOT NULL DEFAULT '',
    ADD COLUMN description_bs text   NOT NULL DEFAULT '',
    ADD COLUMN highlights_bs  text[] NOT NULL DEFAULT '{}';

ALTER TABLE education
    ADD COLUMN institution_bs text NOT NULL DEFAULT '',
    ADD COLUMN degree_bs      text NOT NULL DEFAULT '',
    ADD COLUMN field_bs       text NOT NULL DEFAULT '',
    ADD COLUMN description_bs text NOT NULL DEFAULT '';

ALTER TABLE skills
    ADD COLUMN name_bs     text NOT NULL DEFAULT '',
    ADD COLUMN category_bs text NOT NULL DEFAULT '';

ALTER TABLE projects
    ADD COLUMN title_bs       text NOT NULL DEFAULT '',
    ADD COLUMN summary_bs     text NOT NULL DEFAULT '',
    ADD COLUMN description_bs text NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE projects
    DROP COLUMN title_bs,
    DROP COLUMN summary_bs,
    DROP COLUMN description_bs;

ALTER TABLE skills
    DROP COLUMN name_bs,
    DROP COLUMN category_bs;

ALTER TABLE education
    DROP COLUMN institution_bs,
    DROP COLUMN degree_bs,
    DROP COLUMN field_bs,
    DROP COLUMN description_bs;

ALTER TABLE experience
    DROP COLUMN role_bs,
    DROP COLUMN location_bs,
    DROP COLUMN description_bs,
    DROP COLUMN highlights_bs;

ALTER TABLE profile
    DROP COLUMN headline_bs,
    DROP COLUMN summary_bs,
    DROP COLUMN location_bs;
