package store

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
)

// ProjectImage describes a project's screenshot. URL is relative to the API's address.
type ProjectImage struct {
	URL    string `json:"url"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
}

type NewProjectImage struct {
	ContentType string
	Hash        string
	Width       int
	Height      int
	Data        []byte
}

type ProjectImageData struct {
	ContentType string `db:"content_type"`
	Hash        string `db:"hash"`
	Data        []byte `db:"data"`
}

// GetProjectImage returns the image bytes. With publishedOnly set, images of unpublished projects are not found.
func (s *Store) GetProjectImage(ctx context.Context, id int64, publishedOnly bool) (ProjectImageData, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT i.content_type, i.hash, i.data
		FROM project_images i
		JOIN projects p ON p.id = i.project_id
		WHERE i.project_id = $1 AND (p.published OR NOT $2)`, id, publishedOnly)
	if err != nil {
		return ProjectImageData{}, err
	}
	image, err := pgx.CollectOneRow(rows, pgx.RowToStructByName[ProjectImageData])
	if errors.Is(err, pgx.ErrNoRows) {
		return ProjectImageData{}, ErrNotFound
	}
	return image, err
}

// PutProjectImage adds or replaces the project's image and returns the project.
func (s *Store) PutProjectImage(ctx context.Context, id int64, img NewProjectImage) (Project, error) {
	var project Project
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `UPDATE projects SET updated_at = now() WHERE id = $1`, id)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return ErrNotFound
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO project_images (project_id, content_type, hash, width, height, data)
			VALUES ($1, $2, $3, $4, $5, $6)
			ON CONFLICT (project_id) DO UPDATE SET
				content_type = excluded.content_type,
				hash         = excluded.hash,
				width        = excluded.width,
				height       = excluded.height,
				data         = excluded.data,
				updated_at   = now()`,
			id, img.ContentType, img.Hash, img.Width, img.Height, img.Data)
		if err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `SELECT `+projectColumns+` FROM projects WHERE id = $1`, id)
		if err != nil {
			return err
		}
		project, err = pgx.CollectOneRow(rows, pgx.RowToStructByName[Project])
		return err
	})
	return project, err
}

func (s *Store) DeleteProjectImage(ctx context.Context, id int64) error {
	tag, err := s.pool.Exec(ctx, `
		WITH deleted AS (
			DELETE FROM project_images WHERE project_id = $1 RETURNING project_id
		)
		UPDATE projects SET updated_at = now()
		FROM deleted
		WHERE projects.id = deleted.project_id`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}
