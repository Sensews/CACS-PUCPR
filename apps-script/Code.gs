const PROJECT_ID = "cacs-pucpr";
const DEFAULT_SITE_URL = "https://cacs-pucpr.web.app/pages/index.html";
const SENDER_NAME = "CACS PUCPR";
const REPLY_TO = "ca.ciberseguranca@gmail.com";
const CONFIRMATION_COOLDOWN_MS = 15 * 60 * 1000;

function configure() {
  PropertiesService.getScriptProperties().setProperty("SITE_URL", DEFAULT_SITE_URL);
  console.log("Configurado. Agora publique o projeto como aplicativo da web.");
}

function doPost(event) {
  try {
    const payload = JSON.parse((event.postData && event.postData.contents) || "{}");

    if (payload.action === "subscribe") {
      subscribe_(payload);
      return json_({ ok: true });
    }

    if (payload.action === "notify") {
      notifySubscribers_(payload);
      return json_({ ok: true });
    }

    return json_({ ok: false, error: "Ação inválida." });
  } catch (error) {
    console.error(error && error.stack ? error.stack : error);
    return json_({ ok: false, error: "Não foi possível processar a solicitação." });
  }
}

function doGet(event) {
  const action = String((event.parameter && event.parameter.action) || "");
  const token = String((event.parameter && event.parameter.token) || "");

  try {
    if (action === "confirm") {
      confirmSubscription_(token);
      return page_("Inscrição confirmada", "Pronto! Você receberá as próximas publicações do CACS.");
    }

    if (action === "unsubscribe") {
      unsubscribe_(token);
      return page_("Inscrição cancelada", "Seu e-mail foi removido dos próximos avisos do blog.");
    }
  } catch (error) {
    console.error(error && error.stack ? error.stack : error);
    return page_("Link inválido", "Este link não existe ou já expirou.");
  }

  return page_("CACS PUCPR", "Serviço de inscrições do blog.");
}

function subscribe_(payload) {
  if (String(payload.website || "").trim()) return;

  const email = normalizeEmail_(payload.email);
  if (!isValidEmail_(email)) throw new Error("E-mail inválido.");

  const properties = PropertiesService.getScriptProperties();
  const subscriberId = sha256_(email);
  const subscriberKey = "subscriber:" + subscriberId;
  const now = Date.now();
  let subscriber;
  let confirmationToken;

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    subscriber = parseProperty_(properties.getProperty(subscriberKey)) || {};
    if (subscriber.status === "active") return;
    if (subscriber.lastConfirmationAt && now - subscriber.lastConfirmationAt < CONFIRMATION_COOLDOWN_MS) return;

    if (subscriber.confirmTokenHash) {
      properties.deleteProperty("confirm:" + subscriber.confirmTokenHash);
    }

    confirmationToken = randomToken_();
    const confirmationHash = sha256_(confirmationToken);
    const unsubscribeToken = subscriber.unsubscribeToken || randomToken_();
    subscriber = {
      email,
      status: "pending",
      confirmTokenHash: confirmationHash,
      unsubscribeToken,
      createdAt: subscriber.createdAt || new Date(now).toISOString(),
      lastConfirmationAt: now,
    };

    properties.setProperties({
      [subscriberKey]: JSON.stringify(subscriber),
      ["confirm:" + confirmationHash]: subscriberId,
      ["unsubscribe:" + unsubscribeToken]: subscriberId,
    });
  } finally {
    lock.releaseLock();
  }

  const confirmationUrl = serviceUrl_() + "?action=confirm&token=" + encodeURIComponent(confirmationToken);
  sendMail_(email, "Confirme sua inscrição no blog do CACS", [
    "Você pediu para receber novas publicações do CACS PUCPR.",
    "Confirme sua inscrição neste link: " + confirmationUrl,
  ].join("\n\n"),
  '<p>Você pediu para receber novas publicações do CACS PUCPR.</p>' +
    '<p><a href="' + escapeHtml_(confirmationUrl) + '">Confirmar inscrição</a></p>' +
    '<p>Se não foi você, ignore este e-mail.</p>');
}

function confirmSubscription_(token) {
  if (!token) throw new Error("Token ausente.");

  const properties = PropertiesService.getScriptProperties();
  const confirmationHash = sha256_(token);
  const confirmationKey = "confirm:" + confirmationHash;
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const subscriberId = properties.getProperty(confirmationKey);
    if (!subscriberId) throw new Error("Token inválido.");

    const subscriberKey = "subscriber:" + subscriberId;
    const subscriber = parseProperty_(properties.getProperty(subscriberKey));
    if (!subscriber || subscriber.confirmTokenHash !== confirmationHash) throw new Error("Token inválido.");

    subscriber.status = "active";
    subscriber.confirmedAt = new Date().toISOString();
    delete subscriber.confirmTokenHash;
    properties.setProperty(subscriberKey, JSON.stringify(subscriber));
    properties.deleteProperty(confirmationKey);
  } finally {
    lock.releaseLock();
  }
}

function unsubscribe_(token) {
  if (!token) throw new Error("Token ausente.");

  const properties = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const subscriberId = properties.getProperty("unsubscribe:" + token);
    if (!subscriberId) throw new Error("Token inválido.");

    const subscriberKey = "subscriber:" + subscriberId;
    const subscriber = parseProperty_(properties.getProperty(subscriberKey));
    if (!subscriber) throw new Error("Inscrição inexistente.");

    subscriber.status = "unsubscribed";
    subscriber.unsubscribedAt = new Date().toISOString();
    properties.setProperty(subscriberKey, JSON.stringify(subscriber));
  } finally {
    lock.releaseLock();
  }
}

function notifySubscribers_(payload) {
  verifyAdmin_(String(payload.idToken || ""));

  const post = payload.post || {};
  const postId = String(post.id || "").trim();
  const title = String(post.title || "Nova publicação").trim().slice(0, 180);
  const summary = String(post.summary || "").trim().slice(0, 600);
  if (!postId) throw new Error("Publicação inválida.");

  const properties = PropertiesService.getScriptProperties();
  const sentKey = "postSent:" + postId;
  if (properties.getProperty(sentKey)) return;

  const subscribers = Object.keys(properties.getProperties())
    .filter((key) => key.indexOf("subscriber:") === 0)
    .map((key) => parseProperty_(properties.getProperty(key)))
    .filter((subscriber) => subscriber && subscriber.status === "active");

  if (!subscribers.length) {
    properties.setProperty(sentKey, new Date().toISOString());
    return;
  }

  if (MailApp.getRemainingDailyQuota() < subscribers.length) {
    throw new Error("Cota diária insuficiente para avisar todos os inscritos.");
  }

  const siteUrl = siteUrl_();
  subscribers.forEach((subscriber) => {
    const unsubscribeUrl = serviceUrl_() + "?action=unsubscribe&token=" + encodeURIComponent(subscriber.unsubscribeToken);
    const plain = title + "\n\n" + summary + "\n\nLeia no blog: " + siteUrl + "\n\nCancelar inscrição: " + unsubscribeUrl;
    const html = '<h2>' + escapeHtml_(title) + '</h2>' +
      (summary ? '<p>' + escapeHtml_(summary) + '</p>' : '') +
      '<p><a href="' + escapeHtml_(siteUrl) + '">Ler publicação</a></p>' +
      '<p style="font-size:12px;color:#666"><a href="' + escapeHtml_(unsubscribeUrl) + '">Cancelar inscrição</a></p>';
    sendMail_(subscriber.email, "Novo post do CACS: " + title, plain, html);
  });

  properties.setProperty(sentKey, new Date().toISOString());
}

function verifyAdmin_(idToken) {
  if (!idToken) throw new Error("Autenticação ausente.");

  let payload;
  try {
    const encodedPayload = idToken.split(".")[1];
    payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(encodedPayload)).getDataAsString());
  } catch (error) {
    throw new Error("Token inválido.");
  }

  const uid = String(payload.user_id || payload.sub || "");
  if (!uid || payload.aud !== PROJECT_ID || Number(payload.exp || 0) * 1000 <= Date.now()) {
    throw new Error("Token inválido ou expirado.");
  }

  const url = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID +
    "/databases/(default)/documents/admins/" + encodeURIComponent(uid);
  const response = UrlFetchApp.fetch(url, {
    method: "get",
    headers: { Authorization: "Bearer " + idToken },
    muteHttpExceptions: true,
  });

  if (response.getResponseCode() !== 200) throw new Error("Usuário sem permissão administrativa.");
}

function sendMail_(to, subject, body, htmlBody) {
  MailApp.sendEmail({ to, subject, body, htmlBody, name: SENDER_NAME, replyTo: REPLY_TO });
}

function serviceUrl_() {
  const url = ScriptApp.getService().getUrl();
  if (!url) throw new Error("Publique o projeto como aplicativo da web.");
  return url;
}

function siteUrl_() {
  return PropertiesService.getScriptProperties().getProperty("SITE_URL") || DEFAULT_SITE_URL;
}

function normalizeEmail_(value) {
  return String(value || "").trim().toLowerCase();
}

function isValidEmail_(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

function randomToken_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
}

function sha256_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value)
    .map((byte) => (byte < 0 ? byte + 256 : byte).toString(16).padStart(2, "0"))
    .join("");
}

function parseProperty_(value) {
  if (!value) return null;
  try { return JSON.parse(value); } catch (error) { return null; }
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function page_(title, message) {
  return HtmlService.createHtmlOutput(
    '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
    '<title>' + escapeHtml_(title) + '</title><style>body{margin:0;background:#081018;color:#f5f7fa;font:16px system-ui;display:grid;place-items:center;min-height:100vh}main{max-width:560px;padding:40px;border:1px solid #253444;border-radius:18px;background:#0d1721}h1{margin-top:0;color:#41bfff}a{color:#41bfff}</style></head>' +
    '<body><main><h1>' + escapeHtml_(title) + '</h1><p>' + escapeHtml_(message) + '</p><p><a href="' + escapeHtml_(siteUrl_()) + '">Voltar ao site</a></p></main></body></html>'
  );
}

function escapeHtml_(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
