package store

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var (
	ErrSkillTaken = errors.New("skill name already taken")
	ErrDateOrder  = errors.New("end date before start date")
)

type ProfileInput struct {
	FullName    string
	Headline    string
	HeadlineBs  string
	Summary     string
	SummaryBs   string
	Location    string
	LocationBs  string
	Email       *string
	GithubURL   *string
	LinkedinURL *string
}

func (s *Store) PutProfile(ctx context.Context, p ProfileInput) (Profile, error) {
	return queryOne[Profile](ctx, s, `
		INSERT INTO profile (full_name, headline, headline_bs, summary, summary_bs, location, location_bs,
			email, github_url, linkedin_url)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
		ON CONFLICT (id) DO UPDATE SET
			full_name    = excluded.full_name,
			headline     = excluded.headline,
			headline_bs  = excluded.headline_bs,
			summary      = excluded.summary,
			summary_bs   = excluded.summary_bs,
			location     = excluded.location,
			location_bs  = excluded.location_bs,
			email        = excluded.email,
			github_url   = excluded.github_url,
			linkedin_url = excluded.linkedin_url,
			updated_at   = now()
		RETURNING `+profileColumns,
		p.FullName, p.Headline, p.HeadlineBs, p.Summary, p.SummaryBs, p.Location, p.LocationBs,
		p.Email, p.GithubURL, p.LinkedinURL)
}

type NewExperience struct {
	Company       string
	Role          string
	RoleBs        string
	Location      string
	LocationBs    string
	StartDate     time.Time
	EndDate       *time.Time
	Description   string
	DescriptionBs string
	Highlights    []string
	HighlightsBs  []string
}

// ExperiencePatch holds the fields to change. Nil fields are left unchanged.
// ClearEndDate sets end_date to NULL and wins over EndDate.
type ExperiencePatch struct {
	Company       *string
	Role          *string
	RoleBs        *string
	Location      *string
	LocationBs    *string
	StartDate     *time.Time
	EndDate       *time.Time
	ClearEndDate  bool
	Description   *string
	DescriptionBs *string
	Highlights    *[]string
	HighlightsBs  *[]string
}

func (s *Store) CreateExperience(ctx context.Context, e NewExperience) (Experience, error) {
	return queryOne[Experience](ctx, s, `
		INSERT INTO experience (company, role, role_bs, location, location_bs, start_date, end_date,
			description, description_bs, highlights, highlights_bs)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, coalesce($10, '{}'::text[]), coalesce($11, '{}'::text[]))
		RETURNING `+experienceColumns,
		e.Company, e.Role, e.RoleBs, e.Location, e.LocationBs, e.StartDate, e.EndDate,
		e.Description, e.DescriptionBs, e.Highlights, e.HighlightsBs)
}

func (s *Store) UpdateExperience(ctx context.Context, id int64, e ExperiencePatch) (Experience, error) {
	return queryOne[Experience](ctx, s, `
		UPDATE experience SET
			company        = coalesce($2, company),
			role           = coalesce($3, role),
			role_bs        = coalesce($4, role_bs),
			location       = coalesce($5, location),
			location_bs    = coalesce($6, location_bs),
			start_date     = coalesce($7, start_date),
			end_date       = CASE WHEN $9 THEN NULL ELSE coalesce($8, end_date) END,
			description    = coalesce($10, description),
			description_bs = coalesce($11, description_bs),
			highlights     = coalesce($12, highlights),
			highlights_bs  = coalesce($13, highlights_bs),
			updated_at     = now()
		WHERE id = $1
		RETURNING `+experienceColumns,
		id, e.Company, e.Role, e.RoleBs, e.Location, e.LocationBs, e.StartDate, e.EndDate, e.ClearEndDate,
		e.Description, e.DescriptionBs, e.Highlights, e.HighlightsBs)
}

func (s *Store) DeleteExperience(ctx context.Context, id int64) error {
	return s.deleteByID(ctx, "experience", id)
}

type NewEducation struct {
	Institution   string
	InstitutionBs string
	Degree        string
	DegreeBs      string
	Field         string
	FieldBs       string
	StartDate     time.Time
	EndDate       *time.Time
	Description   string
	DescriptionBs string
}

// EducationPatch works like ExperiencePatch.
type EducationPatch struct {
	Institution   *string
	InstitutionBs *string
	Degree        *string
	DegreeBs      *string
	Field         *string
	FieldBs       *string
	StartDate     *time.Time
	EndDate       *time.Time
	ClearEndDate  bool
	Description   *string
	DescriptionBs *string
}

func (s *Store) CreateEducation(ctx context.Context, e NewEducation) (Education, error) {
	return queryOne[Education](ctx, s, `
		INSERT INTO education (institution, institution_bs, degree, degree_bs, field, field_bs, start_date, end_date,
			description, description_bs)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
		RETURNING `+educationColumns,
		e.Institution, e.InstitutionBs, e.Degree, e.DegreeBs, e.Field, e.FieldBs, e.StartDate, e.EndDate,
		e.Description, e.DescriptionBs)
}

func (s *Store) UpdateEducation(ctx context.Context, id int64, e EducationPatch) (Education, error) {
	return queryOne[Education](ctx, s, `
		UPDATE education SET
			institution    = coalesce($2, institution),
			institution_bs = coalesce($3, institution_bs),
			degree         = coalesce($4, degree),
			degree_bs      = coalesce($5, degree_bs),
			field          = coalesce($6, field),
			field_bs       = coalesce($7, field_bs),
			start_date     = coalesce($8, start_date),
			end_date       = CASE WHEN $10 THEN NULL ELSE coalesce($9, end_date) END,
			description    = coalesce($11, description),
			description_bs = coalesce($12, description_bs),
			updated_at     = now()
		WHERE id = $1
		RETURNING `+educationColumns,
		id, e.Institution, e.InstitutionBs, e.Degree, e.DegreeBs, e.Field, e.FieldBs, e.StartDate, e.EndDate, e.ClearEndDate,
		e.Description, e.DescriptionBs)
}

func (s *Store) DeleteEducation(ctx context.Context, id int64) error {
	return s.deleteByID(ctx, "education", id)
}

type NewSkill struct {
	Name       string
	NameBs     string
	Category   string
	CategoryBs string
	SortOrder  int
}

// SkillPatch holds the fields to change. Nil fields are left unchanged.
type SkillPatch struct {
	Name       *string
	NameBs     *string
	Category   *string
	CategoryBs *string
	SortOrder  *int
}

func (s *Store) CreateSkill(ctx context.Context, sk NewSkill) (Skill, error) {
	return queryOne[Skill](ctx, s, `
		INSERT INTO skills (name, name_bs, category, category_bs, sort_order)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING `+skillColumns,
		sk.Name, sk.NameBs, sk.Category, sk.CategoryBs, sk.SortOrder)
}

func (s *Store) UpdateSkill(ctx context.Context, id int64, sk SkillPatch) (Skill, error) {
	return queryOne[Skill](ctx, s, `
		UPDATE skills SET
			name        = coalesce($2, name),
			name_bs     = coalesce($3, name_bs),
			category    = coalesce($4, category),
			category_bs = coalesce($5, category_bs),
			sort_order  = coalesce($6, sort_order),
			updated_at  = now()
		WHERE id = $1
		RETURNING `+skillColumns,
		id, sk.Name, sk.NameBs, sk.Category, sk.CategoryBs, sk.SortOrder)
}

func (s *Store) DeleteSkill(ctx context.Context, id int64) error {
	return s.deleteByID(ctx, "skills", id)
}

// queryOne runs a query that returns one row and maps it to T.
// It is a function, not a method, because Go methods cannot have type parameters.
func queryOne[T any](ctx context.Context, s *Store, sql string, args ...any) (T, error) {
	rows, err := s.pool.Query(ctx, sql, args...)
	if err != nil {
		var zero T
		return zero, err
	}
	row, err := pgx.CollectOneRow(rows, pgx.RowToStructByName[T])
	return row, cvError(err)
}

// deleteByID deletes one row. table must be a constant, never user input.
func (s *Store) deleteByID(ctx context.Context, table string, id int64) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM `+table+` WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func cvError(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch {
		case pgErr.Code == "23505" && pgErr.ConstraintName == "skills_name_key":
			return ErrSkillTaken
		case pgErr.Code == "23514" && (pgErr.TableName == "experience" || pgErr.TableName == "education"):
			return ErrDateOrder
		}
	}
	return err
}
