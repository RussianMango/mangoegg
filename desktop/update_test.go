package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
	"time"
)


var version, apiCalls int

// fake stands in for GitHub, serving files. sent counts downloads.
func fake(t *testing.T, files map[string]string, corrupt string, sent *int) {
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "/info/refs") {
			fmt.Fprintf(w, "0032%040x refs/heads/main-old\n003f%040x refs/heads/main\n", 999, version)
			return
		}
		if strings.Contains(r.URL.Path, "/git/trees/") {
			apiCalls++
			var l []string
			for n, c := range files {
				l = append(l, fmt.Sprintf(`{"path":%q,"type":"blob","sha":%q,"size":%d}`, n, gitHash([]byte(c)), len(c)))
			}
			fmt.Fprintf(w, `{"tree":[%s]}`, strings.Join(l, ","))
			return
		}
		*sent++
		n := strings.SplitN(r.URL.Path, "/play/", 2)[1]
		if n == corrupt {
			fmt.Fprint(w, strings.Repeat("x", len(files[n])))
			return
		}
		fmt.Fprint(w, files[n])
	}))
	t.Cleanup(s.Close)
	version++
	gitBase, apiBase, rawBase = s.URL, s.URL, s.URL
}

func open(t *testing.T, dir string) *game {
	g, err := newGame(fstest.MapFS{"index.html": {Data: []byte("v1")}, "a.js": {Data: []byte("a1")}}, dir)
	if err != nil {
		t.Fatal(err)
	}
	return g
}

func want(t *testing.T, g *game, name, text string) {
	t.Helper()
	if b, _ := g.read(name); string(b) != text {
		t.Fatalf("%s = %q, want %q", name, b, text)
	}
}

func TestUpdate(t *testing.T) {
	dir, sent := t.TempDir(), 0
	fake(t, map[string]string{"index.html": "v2", "a.js": "a1", "sub/new file.js": "n"}, "", &sent)
	g := open(t, dir)
	if err := g.update(); err != nil {
		t.Fatal(err)
	}
	want(t, g, "index.html", "v2")
	want(t, g, "sub/new file.js", "n")
	if sent != 2 {
		t.Fatalf("downloaded %d files, want only the 2 that changed", sent)
	}
	// Launching again with nothing new makes no API request.
	calls := apiCalls
	g = open(t, dir)
	if err := g.update(); err != nil || apiCalls != calls {
		t.Fatal(err, apiCalls)
	}
	// Next launch: offline still has v2; online downloads nothing.
	gitBase = "http://127.0.0.1:1"
	g = open(t, dir)
	if g.update() == nil || !g.done {
		t.Fatal("offline launch should fail to update and still be ready")
	}
	want(t, g, "index.html", "v2")
	// Going back to the built-in version works, and a removed file goes away.
	fake(t, map[string]string{"index.html": "v1", "a.js": "a1"}, "", &sent)
	if err := g.update(); err != nil || sent != 2 {
		t.Fatal(err, sent)
	}
	want(t, g, "index.html", "v1")
	want(t, g, "sub/new file.js", "")
}

func TestBadDownloadKeepsOldVersion(t *testing.T) {
	sent := 0
	fake(t, map[string]string{"index.html": "v2", "a.js": "a2"}, "a.js", &sent)
	g := open(t, t.TempDir())
	if g.update() == nil {
		t.Fatal("damaged file accepted")
	}
	want(t, g, "index.html", "v1")
	want(t, g, "a.js", "a1")
}

func TestServer(t *testing.T) {
	g := open(t, t.TempDir())
	h := g.handler(fstest.MapFS{"x.js": {Data: []byte("lib")}}, "")
	page := func(p string) string {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", p, nil))
		return w.Body.String()
	}
	if !strings.Contains(page("/"), "Checking for updates") {
		t.Fatal("no wait page")
	}
	gitBase = "http://127.0.0.1:1"
	start := time.Now()
	g.update()
	if page("/") != "v1" || page("/_lib/x.js") != "lib" || time.Since(start) > 7*time.Second {
		t.Fatal("game not served")
	}
}
