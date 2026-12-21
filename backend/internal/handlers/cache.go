package handlers

import (
	"sync"

	"github.com/adnan-jasarevic/adnanjasarevic.com/backend/internal/store"
)

// publicCache keeps the data behind GET /cv, GET /projects and project images in memory, so
// visitors don't wake the database. Admin writes clear it (see requireAdmin).
// Data changed directly in the database shows up after the next restart.
type publicCache struct {
	mu       sync.Mutex
	cv       *store.CV
	projects *[]store.Project
	images   imageCache
}

func (c *publicCache) invalidate() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.cv = nil
	c.projects = nil
	c.images.clear()
}

// loadCached returns the cached value in slot, or loads and stores it. The lock
// is held while loading, so a burst of requests causes a single query.
func loadCached[T any](c *publicCache, slot **T, load func() (T, error)) (T, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if *slot != nil {
		return **slot, nil
	}
	v, err := load()
	if err != nil {
		return v, err
	}
	*slot = &v
	return v, nil
}
