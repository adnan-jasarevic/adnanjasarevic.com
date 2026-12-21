package store

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

type Profile struct {
	FullName    string    `json:"fullName" db:"full_name"`
	Headline    string    `json:"headline" db:"headline"`
	HeadlineBs  string    `json:"headlineBs" db:"headline_bs"`
	Summary     string    `json:"summary" db:"summary"`
	SummaryBs   string    `json:"summaryBs" db:"summary_bs"`
	Location    string    `json:"location" db:"location"`
	LocationBs  string    `json:"locationBs" db:"location_bs"`
	Email       *string   `json:"email" db:"email"`
	GithubURL   *string   `json:"githubUrl" db:"github_url"`
	LinkedinURL *string   `json:"linkedinUrl" db:"linkedin_url"`
	UpdatedAt   time.Time `json:"updatedAt" db:"updated_at"`
}

type Experience struct {
	ID            int64      `json:"id" db:"id"`
	Company       string     `json:"company" db:"company"`
	Role          string     `json:"role" db:"role"`
	RoleBs        string     `json:"roleBs" db:"role_bs"`
	Location      string     `json:"location" db:"location"`
	LocationBs    string     `json:"locationBs" db:"location_bs"`
	StartDate     time.Time  `json:"startDate" db:"start_date"`
	EndDate       *time.Time `json:"endDate" db:"end_date"`
	Description   string     `json:"description" db:"description"`
	DescriptionBs string     `json:"descriptionBs" db:"description_bs"`
	Highlights    []string   `json:"highlights" db:"highlights"`
	HighlightsBs  []string   `json:"highlightsBs" db:"highlights_bs"`
}

type Education struct {
	ID            int64      `json:"id" db:"id"`
	Institution   string     `json:"institution" db:"institution"`
	InstitutionBs string     `json:"institutionBs" db:"institution_bs"`
	Degree        string     `json:"degree" db:"degree"`
	DegreeBs      string     `json:"degreeBs" db:"degree_bs"`
	Field         string     `json:"field" db:"field"`
	FieldBs       string     `json:"fieldBs" db:"field_bs"`
	StartDate     time.Time  `json:"startDate" db:"start_date"`
	EndDate       *time.Time `json:"endDate" db:"end_date"`
	Description   string     `json:"description" db:"description"`
	DescriptionBs string     `json:"descriptionBs" db:"description_bs"`
}

type Skill struct {
	ID         int64  `json:"id" db:"id"`
	Name       string `json:"name" db:"name"`
	NameBs     string `json:"nameBs" db:"name_bs"`
	Category   string `json:"category" db:"category"`
	CategoryBs string `json:"categoryBs" db:"category_bs"`
	SortOrder  int    `json:"sortOrder" db:"sort_order"`
}

const (
	profileColumns = `full_name, headline, headline_bs, summary, summary_bs, location, location_bs,
		email, github_url, linkedin_url, updated_at`
	experienceColumns = `id, company, role, role_bs, location, location_bs, start_date, end_date,
		description, description_bs, highlights, highlights_bs`
	educationColumns = `id, institution, institution_bs, degree, degree_bs, field, field_bs, start_date, end_date,
		description, description_bs`
	skillColumns = `id, name, name_bs, category, category_bs, sort_order`
)

type CV struct {
	Profile    *Profile     `json:"profile"`
	Experience []Experience `json:"experience"`
	Education  []Education  `json:"education"`
	Skills     []Skill      `json:"skills"`
}

func (s *Store) GetCV(ctx context.Context) (CV, error) {
	batch := &pgx.Batch{}
	batch.Queue(`
		SELECT ` + profileColumns + `
		FROM profile`)
	batch.Queue(`
		SELECT ` + experienceColumns + `
		FROM experience
		ORDER BY start_date DESC`)
	batch.Queue(`
		SELECT ` + educationColumns + `
		FROM education
		ORDER BY start_date DESC`)
	batch.Queue(`
		SELECT ` + skillColumns + `
		FROM skills
		ORDER BY category, sort_order, name`)

	results := s.pool.SendBatch(ctx, batch)
	defer results.Close()

	var cv CV

	rows, err := results.Query()
	if err != nil {
		return CV{}, fmt.Errorf("query profile: %w", err)
	}
	profile, err := pgx.CollectOneRow(rows, pgx.RowToStructByName[Profile])
	switch {
	case errors.Is(err, pgx.ErrNoRows):
	case err != nil:
		return CV{}, fmt.Errorf("collect profile: %w", err)
	default:
		cv.Profile = &profile
	}

	rows, err = results.Query()
	if err != nil {
		return CV{}, fmt.Errorf("query experience: %w", err)
	}
	if cv.Experience, err = pgx.CollectRows(rows, pgx.RowToStructByName[Experience]); err != nil {
		return CV{}, fmt.Errorf("collect experience: %w", err)
	}

	rows, err = results.Query()
	if err != nil {
		return CV{}, fmt.Errorf("query education: %w", err)
	}
	if cv.Education, err = pgx.CollectRows(rows, pgx.RowToStructByName[Education]); err != nil {
		return CV{}, fmt.Errorf("collect education: %w", err)
	}

	rows, err = results.Query()
	if err != nil {
		return CV{}, fmt.Errorf("query skills: %w", err)
	}
	if cv.Skills, err = pgx.CollectRows(rows, pgx.RowToStructByName[Skill]); err != nil {
		return CV{}, fmt.Errorf("collect skills: %w", err)
	}

	return cv, nil
}
