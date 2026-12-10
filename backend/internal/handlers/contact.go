package handlers

import (
	"context"
	"log"
	"net/http"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/adnan-jasarevic/adnanjasarevic.com/backend/internal/store"
)

const (
	maxContactBodyBytes = 16 << 10
	minFillTime         = 3 * time.Second
)

type contactRequest struct {
	Name      string `json:"name"`
	Email     string `json:"email"`
	Phone     string `json:"phone"`
	Message   string `json:"message"`
	Website   string `json:"website"`
	ElapsedMs int64  `json:"elapsedMs"`
}

func (c contactRequest) spamReason() string {
	switch {
	case c.Website != "":
		return "honeypot filled"
	case time.Duration(c.ElapsedMs)*time.Millisecond < minFillTime:
		return "submitted too fast"
	}
	return ""
}

func (c *contactRequest) normalize() {
	c.Name = strings.TrimSpace(c.Name)
	c.Email = strings.TrimSpace(c.Email)
	c.Phone = strings.TrimSpace(c.Phone)
	c.Message = strings.TrimSpace(c.Message)
}

func (c contactRequest) validate() map[string]string {
	errs := map[string]string{}

	switch {
	case c.Name == "":
		errs["name"] = "is required"
	case utf8.RuneCountInString(c.Name) > 100:
		errs["name"] = "must be at most 100 characters"
	}

	switch {
	case c.Email == "" && c.Phone == "":
		errs["email"] = "email or phone is required"
	case c.Email != "" && (len(c.Email) > 254 || !isEmail(c.Email)):
		errs["email"] = "must be a valid email address"
	}

	if c.Phone != "" && !isPhone(c.Phone) {
		errs["phone"] = "must be a valid phone number"
	}

	switch {
	case c.Message == "":
		errs["message"] = "is required"
	case utf8.RuneCountInString(c.Message) > 5000:
		errs["message"] = "must be at most 5000 characters"
	}

	return errs
}

func isEmail(s string) bool {
	addr, err := mail.ParseAddress(s)
	return err == nil && addr.Address == s
}

// isPhone accepts local and international numbers with common separators.
func isPhone(s string) bool {
	if len(s) > 30 {
		return false
	}
	digits := 0
	for i, r := range s {
		switch {
		case r >= '0' && r <= '9':
			digits++
		case r == '+' && i == 0:
		case strings.ContainsRune(" -/().", r):
		default:
			return false
		}
	}
	return digits >= 6 && digits <= 15
}

func (a *API) createContact(w http.ResponseWriter, r *http.Request) {
	var req contactRequest
	if !decodeJSON(w, r, &req, maxContactBodyBytes) {
		return
	}

	if reason := req.spamReason(); reason != "" {
		log.Printf("contact message dropped: %s", reason)
		writeJSON(w, http.StatusCreated, map[string]string{"status": "received"})
		return
	}

	req.normalize()
	if errs := req.validate(); len(errs) > 0 {
		writeFieldErrors(w, http.StatusBadRequest, errs)
		return
	}

	msg := store.NewContactMessage{Name: req.Name, Email: req.Email, Phone: req.Phone, Message: req.Message}
	id, err := a.db.CreateContactMessage(r.Context(), msg)
	if err != nil {
		log.Printf("create contact message: %v", err)
		writeError(w, http.StatusInternalServerError, "could not send message")
		return
	}

	if a.notifier != nil {
		ctx := context.WithoutCancel(r.Context())
		a.background.Go(func() {
			ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
			defer cancel()
			if err := a.notifier.NotifyContact(ctx, id, msg); err != nil {
				log.Printf("notify contact message %d: %v", id, err)
			}
		})
	}

	writeJSON(w, http.StatusCreated, map[string]string{"status": "received"})
}
