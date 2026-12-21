package handlers

import (
	"context"
	"sync"
	"time"

	"github.com/adnan-jasarevic/adnanjasarevic.com/backend/internal/store"
)

const (
	maxImageCacheBytes = 32 << 20
	imageLoadTimeout   = 10 * time.Second
)

// imageLoads limits concurrent image queries, leaving database connections free for other requests.
var imageLoads = make(chan struct{}, 2)

// imageCache keeps public image bytes in memory. Unlike loadCached, it loads
// without holding the lock; requests for the same image share one load.
type imageCache struct {
	mu      sync.Mutex
	entries map[int64]*imageEntry
	bytes   int
}

type imageEntry struct {
	done  chan struct{}
	image store.ProjectImageData
	err   error
	// size is 0 until the image is loaded and counted in imageCache.bytes.
	size int
}

func (c *imageCache) clear() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.entries = nil
	c.bytes = 0
}

func (c *imageCache) get(ctx context.Context, id int64, load func(context.Context) (store.ProjectImageData, error)) (store.ProjectImageData, error) {
	c.mu.Lock()
	e, ok := c.entries[id]
	if !ok {
		e = &imageEntry{done: make(chan struct{})}
		if c.entries == nil {
			c.entries = map[int64]*imageEntry{}
		}
		c.entries[id] = e
		// Detached, because other requests may be waiting for the same image.
		go c.load(context.WithoutCancel(ctx), id, e, load)
	}
	c.mu.Unlock()

	select {
	case <-e.done:
		return e.image, e.err
	case <-ctx.Done():
		return store.ProjectImageData{}, ctx.Err()
	}
}

func (c *imageCache) load(ctx context.Context, id int64, e *imageEntry, load func(context.Context) (store.ProjectImageData, error)) {
	ctx, cancel := context.WithTimeout(ctx, imageLoadTimeout)
	defer cancel()

	select {
	case imageLoads <- struct{}{}:
		e.image, e.err = load(ctx)
		<-imageLoads
	case <-ctx.Done():
		e.err = ctx.Err()
	}

	c.mu.Lock()
	defer c.mu.Unlock()
	defer close(e.done)
	// If the cache was cleared during the load, this image may be outdated: don't keep it.
	if c.entries[id] != e {
		return
	}
	if e.err != nil {
		delete(c.entries, id)
		return
	}
	e.size = len(e.image.Data)
	c.bytes += e.size
	for otherID, other := range c.entries {
		if c.bytes <= maxImageCacheBytes {
			break
		}
		if other != e && other.size > 0 {
			delete(c.entries, otherID)
			c.bytes -= other.size
		}
	}
}
