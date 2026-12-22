package main

// Keeps an installed game up to date. The "play" folder on GitHub is the latest version:
// each launch compares its files with ours by git hash and downloads only what changed.
// Any failure (offline, GitHub down, damaged download) leaves the version we have in place.

import (
	"context"
	"crypto/sha1"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

const repo = "RussianMango/mangoegg"

// branch players update from. Tests build with -ldflags "-X main.branch=...".
var branch = "main"

var (
	gitBase = "https://github.com"
	apiBase = "https://api.github.com"
	rawBase = "https://raw.githubusercontent.com"
	hashRe  = regexp.MustCompile(`^[0-9a-f]{40}$`)
)

type game struct {
	builtin fs.FS             // files inside the exe
	base    map[string]string // their name -> git hash
	builtID string            // identifies this exe's files
	dir     string            // where downloaded files are kept

	mu     sync.Mutex
	commit string            // the GitHub commit it came from, if downloaded
	files  map[string]string // the version being played: name -> git hash
	done   bool
	msg    string
	pct    int
	cancel context.CancelFunc
}

type saved struct {
	Commit  string            `json:"commit"`
	BuiltID string            `json:"builtId"`
	Files   map[string]string `json:"files"`
}

func gitHash(b []byte) string {
	h := sha1.New()
	fmt.Fprintf(h, "blob %d\x00", len(b))
	h.Write(b)
	return hex.EncodeToString(h.Sum(nil))
}

func newGame(builtin fs.FS, dir string) (*game, error) {
	g := &game{builtin: builtin, dir: dir, base: map[string]string{}, msg: "Checking for updates"}
	err := fs.WalkDir(builtin, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		b, err := fs.ReadFile(builtin, p)
		g.base[p] = gitHash(b)
		return err
	})
	if err != nil {
		return nil, err
	}
	id, _ := json.Marshal(g.base)
	g.builtID = gitHash(id)
	g.files = g.base
	// Use the last downloaded version, if it came with this exe and is complete.
	var s saved
	if b, err := os.ReadFile(filepath.Join(dir, "current.json")); err == nil &&
		json.Unmarshal(b, &s) == nil && s.BuiltID == g.builtID && s.Files["index.html"] != "" {
		ok := true
		for name, h := range s.Files {
			if _, err := g.load(name, h); err != nil {
				ok = false
				break
			}
		}
		if ok {
			g.files, g.commit = s.Files, s.Commit
		}
	}
	return g, nil
}

// load returns a file by name and hash, from the exe or from the downloads.
func (g *game) load(name, h string) ([]byte, error) {
	if g.base[name] == h {
		return fs.ReadFile(g.builtin, name)
	}
	if !hashRe.MatchString(h) {
		return nil, fs.ErrNotExist
	}
	b, err := os.ReadFile(filepath.Join(g.dir, h))
	if err == nil && gitHash(b) != h {
		return nil, fmt.Errorf("%s is damaged", name)
	}
	return b, err
}

func (g *game) read(name string) ([]byte, error) {
	g.mu.Lock()
	h := g.files[name]
	g.mu.Unlock()
	if h == "" {
		return nil, fs.ErrNotExist
	}
	return g.load(name, h)
}

func get(ctx context.Context, u, accept string, limit int64) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", u, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "NightOwl-Windows")
	if accept != "" {
		req.Header.Set("Accept", accept)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil, fmt.Errorf("%s: %s", u, res.Status)
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if err == nil && int64(len(b)) > limit {
		err = fmt.Errorf("%s is too big", u)
	}
	return b, err
}

// update runs once per launch, then marks the game ready whatever happened.
func (g *game) update() error {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	g.mu.Lock()
	g.cancel = cancel
	g.mu.Unlock()
	err := g.fetch(ctx)
	note := "up to date with " + g.commit
	if err != nil {
		note = "not updated: " + err.Error()
	}
	os.MkdirAll(g.dir, 0o755)
	os.WriteFile(filepath.Join(g.dir, "log.txt"), []byte(time.Now().Format(time.RFC3339)+" "+note+"\n"), 0o644)
	g.mu.Lock()
	g.done = true
	g.mu.Unlock()
	return err
}

func (g *game) fetch(ctx context.Context) error {
	quick, stop := context.WithTimeout(ctx, 12*time.Second)
	defer stop()
	// Ask git itself for the newest commit. GitHub's API allows only 60 requests an hour
	// per network, so use that only when there is something new.
	refs, err := get(quick, gitBase+"/"+repo+".git/info/refs?service=git-upload-pack", "", 5<<20)
	if err != nil {
		return err
	}
	m := regexp.MustCompile(`([0-9a-f]{40}) refs/heads/` + regexp.QuoteMeta(branch) + `\n`).FindSubmatch(refs)
	if m == nil {
		return fmt.Errorf("branch %s not found", branch)
	}
	commit := string(m[1])
	if commit == g.commit {
		return nil
	}
	b, err := get(quick, apiBase+"/repos/"+repo+"/git/trees/"+commit+":play?recursive=1", "", 5<<20)
	if err != nil {
		return err
	}
	var tree struct {
		Truncated bool
		Tree      []struct {
			Path, Type, Sha string
			Size            int64
		}
	}
	if err := json.Unmarshal(b, &tree); err != nil {
		return err
	}
	files := map[string]string{}
	type item struct {
		name, hash string
		size       int64
	}
	var need []item
	var total, got int64
	for _, f := range tree.Tree {
		if f.Type != "blob" {
			continue
		}
		files[f.Path] = f.Sha
		if _, err := g.load(f.Path, f.Sha); err != nil {
			need = append(need, item{f.Path, f.Sha, f.Size})
			total += f.Size
		}
	}
	if tree.Truncated || files["index.html"] == "" {
		return fmt.Errorf("incomplete file list")
	}
	if err := os.MkdirAll(g.dir, 0o755); err != nil {
		return err
	}
	for _, f := range need {
		g.mu.Lock()
		g.msg, g.pct = "Updating Night Owl", int(got*100/max(total, 1))
		g.mu.Unlock()
		u := rawBase + "/" + repo + "/" + commit + "/play/" + (&url.URL{Path: f.name}).EscapedPath()
		b, err := get(ctx, u, "", f.size)
		if err != nil {
			return err
		}
		if gitHash(b) != f.hash {
			return fmt.Errorf("%s did not download correctly", f.name)
		}
		if err := writeFile(filepath.Join(g.dir, f.hash), b); err != nil {
			return err
		}
		got += f.size
	}
	// Everything is here and checked: switch over in one step.
	s, _ := json.Marshal(saved{commit, g.builtID, files})
	if err := writeFile(filepath.Join(g.dir, "current.json"), s); err != nil {
		return err
	}
	g.mu.Lock()
	g.files, g.commit = files, commit
	g.mu.Unlock()
	keep := map[string]bool{}
	for _, h := range files {
		keep[h] = true
	}
	old, _ := os.ReadDir(g.dir)
	for _, e := range old {
		if hashRe.MatchString(e.Name()) && !keep[e.Name()] {
			os.Remove(filepath.Join(g.dir, e.Name()))
		}
	}
	return nil
}

func writeFile(p string, b []byte) error {
	if err := os.WriteFile(p+".tmp", b, 0o644); err != nil {
		return err
	}
	return os.Rename(p+".tmp", p)
}

const waitPage = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Night Owl</title>
<style>html,body{height:100%}body{margin:0;background:#07050c;color:#f6f0ff;font:18px system-ui,sans-serif;display:grid;place-content:center;justify-items:center;gap:18px}
#b{width:280px;height:8px;border-radius:9px;background:#21163a;overflow:hidden}#b i{display:block;height:100%;width:0;background:#ffa62b;transition:width .3s}
button{font:inherit;font-size:15px;min-height:44px;padding:0 18px;color:#cbbce6;background:none;border:1px solid #563a88;border-radius:8px;cursor:pointer;visibility:hidden}</style>
<div id="m" role="status">Checking for updates</div><div id="b"><i></i></div><button id="s">Play without updating</button>
<script>
const $=i=>document.getElementById(i);setTimeout(()=>$('s').style.visibility='visible',4000);
$('s').onclick=()=>fetch('/_skip',{method:'POST'});
(async function tick(){try{const s=await(await fetch('/_status')).json();$('m').textContent=s.msg;document.querySelector('#b i').style.width=s.pct+'%';if(s.done)return location.replace('/')}catch{}setTimeout(tick,150)})();
</script></html>`

var types = map[string]string{
	".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
	".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
	".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".mp4": "video/mp4",
	".glb": "model/gltf-binary", ".woff2": "font/woff2", ".wasm": "application/wasm",
}

var (
	preconnect = regexp.MustCompile(`(?m)^.*rel="preconnect".*\n`)
	fontLink   = regexp.MustCompile(`https://fonts\.googleapis\.com/css2[^"]*`)
)

// offline points the page at the built-in 3D engine and fonts.
func offline(b []byte) []byte {
	s := strings.ReplaceAll(string(b), "https://cdn.jsdelivr.net/npm/three@0.170.0/", "./_lib/three/")
	s = preconnect.ReplaceAllString(s, "")
	return []byte(fontLink.ReplaceAllString(s, "_lib/fonts/fonts.css"))
}

func (g *game) handler(lib fs.FS, host string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if host != "" && r.Host != host {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		name := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
		if name == "" {
			name = "index.html"
		}
		g.mu.Lock()
		done, msg, pct, cancel := g.done, g.msg, g.pct, g.cancel
		g.mu.Unlock()
		var b []byte
		var err error
		switch {
		case name == "_status":
			w.Header().Set("Content-Type", types[".json"])
			json.NewEncoder(w).Encode(map[string]any{"done": done, "msg": msg, "pct": pct})
			return
		case name == "_skip":
			if r.Method == "POST" && cancel != nil {
				cancel()
			}
			return
		case name == "index.html" && !done:
			b = []byte(waitPage)
		case strings.HasPrefix(name, "_lib/"):
			b, err = fs.ReadFile(lib, strings.TrimPrefix(name, "_lib/"))
		default:
			b, err = g.read(name)
			if name == "index.html" {
				b = offline(b)
			}
		}
		if err != nil {
			http.NotFound(w, r)
			return
		}
		if t := types[strings.ToLower(path.Ext(name))]; t != "" {
			w.Header().Set("Content-Type", t)
		}
		w.Write(b)
	})
}
