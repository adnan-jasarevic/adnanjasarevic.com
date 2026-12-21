package handlers

import (
	"log"
	"net/http"
	"time"
)

func (a *API) startDeploy(w http.ResponseWriter, r *http.Request) {
	if a.deployer == nil {
		writeError(w, http.StatusServiceUnavailable, "deploys are not configured")
		return
	}
	// The hook may take as long as the server's normal write timeout.
	http.NewResponseController(w).SetWriteDeadline(time.Now().Add(20 * time.Second))

	if err := a.deployer.StartDeploy(r.Context()); err != nil {
		log.Printf("start deploy: %v", err)
		writeError(w, http.StatusBadGateway, "could not start the deploy")
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]string{"status": "started"})
}
