package deploy

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"time"
)

// Hook starts a deploy by calling a deploy hook. Anyone with the URL can
// start deploys, so errors returned from this package never contain it.
type Hook struct {
	url    string
	client *http.Client
}

func NewHook(hookURL string) (*Hook, error) {
	u, err := url.Parse(hookURL)
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.Host == "" {
		return nil, errors.New("deploy hook is not an http or https URL")
	}
	return &Hook{
		url: hookURL,
		client: &http.Client{
			Timeout: 10 * time.Second,
			CheckRedirect: func(*http.Request, []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
	}, nil
}

func (h *Hook) StartDeploy(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, h.url, nil)
	if err != nil {
		return errors.New("could not create the deploy hook request")
	}
	resp, err := h.client.Do(req)
	if err != nil {
		var urlErr *url.Error
		if errors.As(err, &urlErr) {
			err = urlErr.Err
		}
		return fmt.Errorf("call deploy hook: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return fmt.Errorf("deploy hook returned status %d", resp.StatusCode)
	}
	return nil
}
