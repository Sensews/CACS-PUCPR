import { writeFile } from "node:fs/promises";

const endpoint = "https://ctftime.org/api/v1/events/?limit=80";
const output = new URL("../data/ctftime-events.json", import.meta.url);

const response = await fetch(endpoint, {
  headers: {
    Accept: "application/json",
    "User-Agent": "CACS-PUCPR/1.0 (CTF calendar cache updater)",
  },
});

if (!response.ok) {
  throw new Error(`CTFtime respondeu com HTTP ${response.status}.`);
}

const events = await response.json();

if (!Array.isArray(events)) {
  throw new TypeError("A resposta do CTFtime nao e uma lista de eventos.");
}

await writeFile(output, `${JSON.stringify(events, null, 2)}\n`, "utf8");
console.log(`${events.length} eventos salvos em data/ctftime-events.json.`);
