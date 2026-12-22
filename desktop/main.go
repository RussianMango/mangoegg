// Night Owl for Windows: shows the web game in its own window, with every file built in.
package main

import (
	"embed"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"unsafe"

	"github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
)

//go:embed all:game
var files embed.FS

// Saves belong to this address, so the port must never change.
const addr = "127.0.0.1:47616"

const webviewHelp = "https://developer.microsoft.com/microsoft-edge/webview2/#download"

func say(text string) {
	t, _ := windows.UTF16PtrFromString(text)
	c, _ := windows.UTF16PtrFromString("Night Owl")
	windows.MessageBox(0, t, c, windows.MB_OK|windows.MB_ICONINFORMATION)
}

func main() {
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		say("Night Owl is already open. If you can't see it, restart your computer and try again.")
		return
	}
	game, _ := fs.Sub(files, "game")
	server := http.FileServer(http.FS(game))
	go http.Serve(ln, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		// Set types here: Windows can have wrong ones in its registry.
		switch filepath.Ext(r.URL.Path) {
		case ".js":
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
		case ".css":
			w.Header().Set("Content-Type", "text/css; charset=utf-8")
		}
		server.ServeHTTP(w, r)
	}))

	dir, err := os.UserCacheDir()
	if err != nil {
		dir = os.TempDir()
	}
	w := webview2.NewWithOptions(webview2.WebViewOptions{
		AutoFocus: true,
		DataPath:  filepath.Join(dir, "MangoEgg", "NightOwl"),
		WindowOptions: webview2.WindowOptions{
			Title: "Night Owl", Width: 1280, Height: 800, IconId: 1, Center: true,
		},
	})
	if w == nil {
		say("Night Owl needs Microsoft's free WebView2, which this PC doesn't have. Get it from:\n\n" + webviewHelp)
		return
	}
	defer w.Destroy()
	w.SetSize(800, 560, webview2.HintMin)
	show := windows.NewLazySystemDLL("user32.dll").NewProc("ShowWindow")
	show.Call(uintptr(unsafe.Pointer(w.Window())), 3) // 3 = maximised
	w.Navigate("http://" + addr + "/")
	w.Run()
}
