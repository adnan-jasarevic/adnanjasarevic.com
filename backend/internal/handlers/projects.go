package handlers

import (
	"log"
	"net/http"

	"github.com/adnan-jasarevic/adnanjasarevic.com/backend/internal/store"
)

func (a *API) listProjects(w http.ResponseWriter, r *http.Request) {
	projects, err := loadCached(&a.cache, &a.cache.projects, func() ([]store.Project, error) {
		projects, err := a.db.ListPublishedProjects(r.Context())
		if projects == nil {
			projects = []store.Project{}
		}
		return projects, err
	})
	if err != nil {
		log.Printf("list projects: %v", err)
		writeError(w, http.StatusInternalServerError, "could not load projects")
		return
	}
	writeJSON(w, http.StatusOK, projects)
}
