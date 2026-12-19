import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { existsSync } from "node:fs";
import express from "express";
import wisp from "wisp-server-node";
import { uvPath } from "@titaniumnetwork-dev/ultraviolet";
import { epoxyPath } from "@mercuryworkshop/epoxy-transport";
import { baremuxPath } from "@mercuryworkshop/bare-mux/node";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { controllerPath } from "@mercuryworkshop/scramjet-controller/path";

// libcurl-transport has no path helper, so find its browser files from where Node resolves the package.
const libcurlPath = dirname(fileURLToPath(import.meta.resolve("@mercuryworkshop/libcurl-transport")));

const publicPath = join(fileURLToPath(new URL(".", import.meta.url)), "public");
const app = express();

const hasSite = existsSync(join(publicPath, "index.html"));
if (!hasSite) console.error("public/index.html is missing. The public folder must sit next to server.js in the repo root.");

// Visit /healthz to check that this server (and not the host's own router) is answering.
const BUILD = "2026-12-18.4";
app.get("/healthz", (req, res) => res.type("text").send(hasSite ? "ok, build " + BUILD : "running, but the public folder is missing"));

// Our files first, so public/uv/uv.config.js and public/uv/sw.js override Ultraviolet's defaults.
app.use(express.static(publicPath));
// The big library files only change when the packages are updated, so browsers may keep them for a day instead of asking again every visit.
const lib = { maxAge: "1d" };
app.use("/uv/", express.static(uvPath, lib));
app.use("/epoxy/", express.static(epoxyPath, lib));
app.use("/baremux/", express.static(baremuxPath, lib));
// Scramjet (backup proxy): its core, its page/service-worker controller, and the libcurl transport it tunnels through.
app.use("/scramjet/", express.static(scramjetPath, lib));
app.use("/controller/", express.static(controllerPath, lib));
app.use("/libcurl/", express.static(libcurlPath, lib));

app.use((req, res) => {
  if (/\.[a-z0-9]+$/i.test(req.path)) return res.status(404).end();
  if (!hasSite) return res.status(500).type("text").send("The server is running, but the public folder is missing. Upload it next to server.js so the repo root holds package.json, server.js and public/.");
  res.sendFile(join(publicPath, "index.html"));
});

const server = createServer(app);

// Wisp tunnel used by Epoxy (Ultraviolet) and libcurl (Scramjet) for proxied traffic.
server.on("upgrade", (req, socket, head) => {
  if (req.url && req.url.endsWith("/wisp/")) wisp.routeRequest(req, socket, head);
  else socket.destroy();
});

// Most hosts pass PORT. Some panel hosts pass SERVER_PORT instead.
const port = Number(process.env.PORT || process.env.SERVER_PORT) || 8080;
server.listen({ port, host: "0.0.0.0" }, () => console.log("Pablo Prox listening on port " + port));

const stop = () => { server.close(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
