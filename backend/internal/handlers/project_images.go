package handlers

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"log"
	"mime"
	"net/http"
	"slices"
	"time"

	"golang.org/x/image/webp"

	"github.com/adnan-jasarevic/adnanjasarevic.com/backend/internal/store"
)

const (
	maxImageBytes = 300 << 10
	maxImageSide  = 4000

	// Slow connections need longer for an image than the server's normal timeouts allow.
	imageTransferTimeout = 60 * time.Second
)

var imageDecoders = map[string]func(io.Reader) (image.Config, error){
	"image/webp": webp.DecodeConfig,
	"image/jpeg": jpeg.DecodeConfig,
	"image/png":  png.DecodeConfig,
}

func (a *API) putProjectImage(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	contentType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	decodeConfig, supported := imageDecoders[contentType]
	if err != nil || !supported {
		writeError(w, http.StatusUnsupportedMediaType, "image must be WebP, JPEG or PNG")
		return
	}

	rc := http.NewResponseController(w)
	rc.SetReadDeadline(time.Now().Add(imageTransferTimeout))
	rc.SetWriteDeadline(time.Now().Add(imageTransferTimeout + 10*time.Second))

	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxImageBytes))
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			writeError(w, http.StatusRequestEntityTooLarge, "image must be at most 300 KB")
			return
		}
		writeError(w, http.StatusBadRequest, "could not read the image")
		return
	}
	if len(data) == 0 {
		writeError(w, http.StatusBadRequest, "image is empty")
		return
	}
	if http.DetectContentType(data) != contentType {
		writeError(w, http.StatusUnsupportedMediaType, "file content does not match its image type")
		return
	}
	size, err := decodeConfig(bytes.NewReader(data))
	if err != nil || size.Width <= 0 || size.Height <= 0 {
		writeError(w, http.StatusBadRequest, "image is damaged")
		return
	}
	if size.Width > maxImageSide || size.Height > maxImageSide {
		writeError(w, http.StatusBadRequest, "image must be at most 4000 pixels on each side")
		return
	}

	sum := sha256.Sum256(data)
	project, err := a.db.PutProjectImage(r.Context(), id, store.NewProjectImage{
		ContentType: contentType,
		Hash:        hex.EncodeToString(sum[:8]),
		Width:       size.Width,
		Height:      size.Height,
		Data:        data,
	})
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "project not found")
		return
	}
	if err != nil {
		log.Printf("put image of project %d: %v", id, err)
		writeError(w, http.StatusInternalServerError, "could not save the image")
		return
	}
	writeJSON(w, http.StatusOK, project)
}

func (a *API) deleteProjectImage(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	err := a.db.DeleteProjectImage(r.Context(), id)
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "image not found")
		return
	}
	if err != nil {
		log.Printf("delete image of project %d: %v", id, err)
		writeError(w, http.StatusInternalServerError, "could not delete the image")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *API) getAdminProjectImage(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	img, err := a.db.GetProjectImage(r.Context(), id, false)
	if err != nil {
		writeImageError(w, id, err)
		return
	}
	serveImage(w, r, img, "private, no-cache")
}

func (a *API) getProjectImage(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	// The cached project list answers for unknown and unpublished projects, so
	// guessing IDs never reaches the database.
	projects, err := a.publishedProjects(r.Context())
	if err != nil {
		writeImageError(w, id, err)
		return
	}
	if !slices.ContainsFunc(projects, func(p store.Project) bool { return p.ID == id && p.Image != nil }) {
		writeImageError(w, id, store.ErrNotFound)
		return
	}
	img, err := a.cache.images.get(r.Context(), id, func(ctx context.Context) (store.ProjectImageData, error) {
		return a.db.GetProjectImage(ctx, id, true)
	})
	if err != nil {
		writeImageError(w, id, err)
		return
	}
	if ok, retryAfter := a.imageBudget.allow("all"); !ok {
		writeRateLimited(w, retryAfter)
		return
	}
	cacheControl := "no-cache"
	if r.URL.Query().Get("v") == img.Hash {
		cacheControl = "public, max-age=31536000, immutable"
	}
	serveImage(w, r, img, cacheControl)
}

func writeImageError(w http.ResponseWriter, id int64, err error) {
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "image not found")
		return
	}
	log.Printf("get image of project %d: %v", id, err)
	writeError(w, http.StatusInternalServerError, "could not load the image")
}

func serveImage(w http.ResponseWriter, r *http.Request, img store.ProjectImageData, cacheControl string) {
	http.NewResponseController(w).SetWriteDeadline(time.Now().Add(imageTransferTimeout))
	h := w.Header()
	h.Set("Content-Type", img.ContentType)
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Cache-Control", cacheControl)
	h.Set("ETag", `"`+img.Hash+`"`)
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(img.Data))
}
