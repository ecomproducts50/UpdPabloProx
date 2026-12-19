// Service worker for Scramjet (the backup proxy). Ultraviolet keeps its own worker at /uv/sw.js.
importScripts("/controller/controller.sw.js");

self.addEventListener("fetch", (event) => {
  // Only requests under Scramjet's prefix are handled here; everything else goes to the network as normal.
  if ($scramjetController.shouldRoute(event)) event.respondWith($scramjetController.route(event));
});
