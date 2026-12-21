package handlers

import (
	"context"
	"log"
	"net/http"

	"github.com/adnan-jasarevic/adnanjasarevic.com/backend/internal/store"
)

func (a *API) publishedProjects(ctx context.Context) ([]store.Project, error) {
	return loadCached(&a.cache, &a.cache.projects, func() ([]store.Project, error) {
		projects, err := a.db.ListPublishedProjects(ctx)
		if projects == nil {
			projects = []store.Project{}
		}
		return projects, err
	})
}

func (a *API) listProjects(w http.ResponseWriter, r *http.Request) {
	projects, err := a.publishedProjects(r.Context())
	if err != nil {
		log.Printf("list projects: %v", err)
		writeError(w, http.StatusInternalServerError, "could not load projects")
		return
	}
	writeJSON(w, http.StatusOK, projects)
}
