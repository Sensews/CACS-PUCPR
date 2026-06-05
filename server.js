const http = require("node:http");
const https = require("node:https");
const fs = require("node:fs");
const path = require("node:path");

const port = process.env.PORT || 5600;
const root = __dirname;
const cacheDirectory = path.join(root, ".cache");
const ctftimeCacheFile = path.join(cacheDirectory, "ctftime-events.json");
const ctftimeCache = {
  body: "",
  expiresAt: 0,
};
const ctftimeCacheTime = 1000 * 60 * 10;
let ctftimeRefreshInFlight = null;

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function send(response, status, body, headers = {}) {
  response.writeHead(status, headers);
  response.end(body);
}

function loadCtftimeCache() {
  try {
    const cached = JSON.parse(fs.readFileSync(ctftimeCacheFile, "utf8"));
    if (typeof cached.body === "string" && typeof cached.expiresAt === "number") {
      ctftimeCache.body = cached.body;
      ctftimeCache.expiresAt = cached.expiresAt;
    }
  } catch (error) {
    // No cache yet.
  }
}

function saveCtftimeCache() {
  fs.mkdir(cacheDirectory, { recursive: true }, () => {
    fs.writeFile(
      ctftimeCacheFile,
      JSON.stringify(ctftimeCache),
      "utf8",
      () => {}
    );
  });
}

function serveStatic(request, response) {
  const requestUrl = new URL(request.url, `http://localhost:${port}`);
  const pageAliases = {
    "/": "/pages/index.html",
    "/index.html": "/pages/index.html",
    "/ctf.html": "/pages/ctf.html",
    "/matriz.html": "/pages/matriz.html",
  };
  const pathname = pageAliases[requestUrl.pathname] || requestUrl.pathname;
  const filePath = path.normalize(path.join(root, decodeURIComponent(pathname)));

  if (!filePath.startsWith(root)) {
    send(response, 403, "Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      send(response, 404, "Not found");
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    send(response, 200, data, {
      "Content-Type": mimeTypes[extension] || "application/octet-stream",
    });
  });
}

function fetchCtftimeEvents() {
  if (ctftimeRefreshInFlight) {
    return ctftimeRefreshInFlight;
  }

  ctftimeRefreshInFlight = new Promise((resolve, reject) => {
    const request = https.get(
      "https://ctftime.org/api/v1/events/?limit=80",
      {
        headers: {
          "User-Agent": "CACS-PUCPR website",
          Accept: "application/json",
        },
        timeout: 8000,
      },
      (proxyResponse) => {
        let body = "";

        proxyResponse.on("data", (chunk) => {
          body += chunk;
        });

        proxyResponse.on("end", () => {
          const status = proxyResponse.statusCode || 200;

          if (status >= 400) {
            reject(new Error(`CTFtime returned ${status}`));
            return;
          }

          ctftimeCache.body = body;
          ctftimeCache.expiresAt = Date.now() + ctftimeCacheTime;
          saveCtftimeCache();
          resolve(body);
        });
      }
    );

    request.on("timeout", () => {
      request.destroy(new Error("CTFtime timeout"));
    });

    request.on("error", reject);
  }).finally(() => {
    ctftimeRefreshInFlight = null;
  });

  return ctftimeRefreshInFlight;
}

function sendCtftimeBody(response, body, cacheStatus) {
  send(response, 200, body, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "public, max-age=300",
    "X-CTFtime-Cache": cacheStatus,
  });
}

function proxyCtftime(response) {
  const hasCache = Boolean(ctftimeCache.body);
  const cacheIsFresh = ctftimeCache.expiresAt > Date.now();

  if (hasCache && cacheIsFresh) {
    sendCtftimeBody(response, ctftimeCache.body, "fresh");
    return;
  }

  if (hasCache) {
    sendCtftimeBody(response, ctftimeCache.body, "stale");
    fetchCtftimeEvents().catch(() => {});
    return;
  }

  fetchCtftimeEvents()
    .then((body) => {
      sendCtftimeBody(response, body, "miss");
    })
    .catch(() => {
      send(response, 502, JSON.stringify({ error: "CTFtime unavailable" }), {
        "Content-Type": "application/json; charset=utf-8",
      });
    });
}

const server = http.createServer((request, response) => {
  if (request.url.startsWith("/api/ctftime")) {
    proxyCtftime(response);
    return;
  }

  serveStatic(request, response);
});

loadCtftimeCache();

server.listen(port, () => {
  console.log(`CACS site running at http://127.0.0.1:${port}`);
});
