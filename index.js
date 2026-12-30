const express = require("express");
const app = express();
app.use(express.json());

const VERIFY_TOKEN = "systecam_cesy_2026";
const META_TOKEN = process.env.META_WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = "1267250503134581";

// ============ API ENDPOINTS ============
var CALENDAR_API = "https://cesy.base44.app/api/apps/6a62196e2adcb0256123773e/functions/calendarManager";
var LOOKUP_API = "https://systecam-admin-flow.base44.app/api/apps/6a68d0fd479a5dbdc16652fb/functions/lookupClient";
var CATALOG_API = "https://systecam-admin-flow.base44.app/api/apps/6a68d0fd479a5dbdc16652fb/functions/catalogPublic";
var EMAIL_API = "https://cesy.base44.app/api/apps/6a62196e2adcb0256123773e/functions/sendBookingEmail";
var AGENT_API = "https://app.base44.com/api/agents/6a62196e2adcb0256123773e/conversations/6a621972c2ba4e8b611c5197/messages";
var BASE44_KEY = process.env.BASE44_API_KEY;

// ============ STATE MACHINE ============
var userStates = new Map();

// ============ MENU TEXTS ============

var MAIN_MENU = "Hola! Como estas? Soy *Cesy*, la asistente virtual de *Systecam*. Selecciona que tipo de cliente sos:\n\na. 🏠 Cliente particular\n\nb. 🏢 Cliente corporativo";

var PARTICULAR_MENU = 'Perfecto, elegiste la opcion "a." *Cliente particular*. Cual es el motivo de tu mensaje?\n\na. 🛡️ Necesito presupuesto para instalar y configurar un equipo de seguridad\n\nb. 🔧 Necesito presupuesto por un servicio tecnico\n\nc. ⚽ Necesito informacion con respecto a *Systecam Sport*\n\nd. 🛜 Necesito informacion con respecto a *Camaras Ezviz*\n\ne. 👤 Necesito hablar con una persona\n\nf. ↩️ Volver al menu principal\n\ng. 👋 Finalizar conversacion';

var EQUIPMENT_MENU = 'Bien, elegiste la opcion "a." *Presupuesto para equipo de seguridad*. Que equipo necesitas instalar?\n\na. 📷 Camaras de seguridad\n\nb. 🔔 Central de alarma\n\nc. 🚪 Portero visor\n\nd. 🔑 Control de acceso\n\ne. 📋 Presupuesto por mas de una de las opciones\n\nf. ↩️ Volver al menu anterior\n\ng. 👋 Finalizar conversacion';

var CAMERAS_MENU = 'Genial! Elegiste *Camaras de seguridad* 📷. Cuantas camaras necesita instalar?\n\na. 📹 1 camara\n\nb. 📹 2 camaras\n\nc. 📹 3 camaras\n\nd. 📹 4 camaras\n\ne. 📹 5 camaras\n\nf. 📹 6 camaras\n\ng. 📹 7 camaras\n\nh. 📹 8 camaras\n\ni. 📹 Mas de 8 camaras\n\nj. ↩️ Volver al menu anterior\n\nk. 👋 Finalizar conversacion';

var PRICE_CLOSING = "\n\nc. ↩️ Volver al menu anterior\n\nd. 👋 Finalizar conversacion";

var INTERESTED_MSG = 'Eligio la opcion "a" *Me interesa*, seguir el cierre del presupuesto con una persona. Para el seguimiento con nuestro personal deberas esperar al horario de atencion, que es de *lunes a viernes de 9 a 18*. Ni bien lea su solicitud le daran una respuesta. Te puedo ayudar con otra consulta?\n\na. 🏠 Si, volver al menu principal\n\nb. 👋 No, gracias';

var NOT_INTERESTED_CLOSE = 'Entendido!! Cualquier cosa te podes volver a comunicar conmigo con un *"hola Cesy"* o con nuestro personal que estan de *lunes a viernes de 9 a 18 y sabados de 9 a 13*. Doy por finalizada la conversacion, que termine bien su dia! 👋';

var NO_THANKS_CLOSE = 'Entendido!! Cualquier cosa te podes volver a comunicar conmigo con un *"hola Cesy"* o con nuestro personal que estan de *lunes a viernes de 9 a 18 y sabados de 9 a 13*. Doy por finalizada la conversacion, que termine bien su dia! 👋';

var FINALIZAR_MSG = 'Entendido!! Cualquier cosa te podes volver a comunicar conmigo con un *"hola Cesy"* y con gusto te ayudo. Doy por finalizada la conversacion, que termines muy bien tu dia! 👋';

// ============ HELPER FUNCTIONS ============

function cameraPriceMsg(optionLetter, count, price) {
  var word = count === 1 ? "camara" : "camaras";
  return 'Perfecto! Elegiste *' + count + ' ' + word + '* 📹. Te comento, el valor aproximado por la instalacion de ' + count + ' ' + word + ' de seguridad esta *$' + price + ',00* final IVA incluido. El mismo puede variar segun la complejidad del trabajo a realizar o la lejania de la zona, puede ser mas o menos. Por favor, elija alguna de las siguientes respuestas para avanzar:\n\na. ✅ Me interesa, seguir el cierre del presupuesto con una persona\n\nb. ❌ No me interesa' + PRICE_CLOSING;
}

function equipmentPriceMsg(optionLetter, name, price) {
  return 'Genial! Elegiste *' + name + '*. Te comento, el valor aproximado por la instalacion y configuracion de ' + name + ' basica esta *$' + price + ',00* final IVA incluido. El mismo puede variar segun la complejidad del trabajo a realizar o la lejania de la zona, puede ser mas o menos. Por favor, elija alguna de las siguientes respuestas para avanzar:\n\na. ✅ Me interesa, seguir el cierre del presupuesto con una persona\n\nb. ❌ No me interesa' + PRICE_CLOSING;
}

// Builds the "motivo de tu mensaje" menu shown to corporate clients once identified
function buildCorpIdentifiedMsg(companyName) {
  return 'Genial, gracias!! Te has identificado como *"' + companyName + '"*. Cual es el motivo de tu mensaje?\n\na. 📅 Necesito agendar una fecha para un trabajo\n\nb. 📋 Necesito agendar una fecha para realizar un relevamiento\n\nc. 👤 Necesito comunicarme con el tecnico para hablar sobre un proyecto\n\nd. 🛰️ Necesito informacion con respecto al servicio de *Monitoreo de estado*\n\ne. ↩️ Volver al menu anterior\n\nf. 👋 Finalizar conversacion';
}

// ============ API CALLS ============

async function getAvailability(eventType, startDateISO) {
  try {
    var body = { action: "getAvailability", eventType: eventType };
    if (startDateISO) body.startDate = startDateISO;
    var res = await fetch(CALENDAR_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    return await res.json();
  } catch (err) {
    console.error("Error getAvailability:", err.message);
    return { available: [], count: 0, error: err.message };
  }
}

async function createCalendarEvent(startISO, endISO, title, description) {
  try {
    var res = await fetch(CALENDAR_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "createEvent", startISO: startISO, endISO: endISO, title: title, description: description })
    });
    return await res.json();
  } catch (err) {
    console.error("Error createEvent:", err.message);
    return { success: false, error: err.message };
  }
}

async function sendBookingEmail(clientEmail, companyName, serviceType, bookedDates) {
  try {
    var emailMsg = "SEND_EMAIL|" + (clientEmail || "") + "|" + (companyName || "") + "|" + (serviceType || "") + "|" + (bookedDates || "");
    fetch(AGENT_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "api_key": BASE44_KEY },
      body: JSON.stringify({ content: emailMsg })
    }).catch(function(err) {
      console.error("Error sendBookingEmail fetch:", err.message);
    });
    console.log("Email request sent to agent");
    return { success: true, message: "Email request sent to agent" };
  } catch (err) {
    console.error("Error sendBookingEmail:", err.message);
    return { success: false, error: err.message };
  }
}

var LOG_API = "https://base44.app/api/apps/6a62196e2adcb0256123773e/entities/ConversationLog";

// Guarda el mensaje crudo que entra al bot (sirve para leer codigos de verificacion de Instagram, etc.)
function guardarMensajeCrudo(phone, texto) {
  (async function () {
    try {
      var r = await fetch(ADM_REST + "ConfiguracionSistema?limit=200", { headers: authHeaders() });
      var j = await r.json();
      var arr = Array.isArray(j) ? j : (j.items || []);
      var row = null;
      for (var i = 0; i < arr.length; i++) { if (arr[i].clave === "registro_mensajes") row = arr[i]; }
      var lista = [];
      if (row) { try { lista = JSON.parse(row.valor || "[]"); } catch (e) { lista = []; } }
      lista.push({ t: new Date().toISOString(), telefono: phone, texto: String(texto || "").slice(0, 300) });
      lista = lista.slice(-40);
      var cuerpo = JSON.stringify({ clave: "registro_mensajes", valor: JSON.stringify(lista) });
      if (row) {
        await fetch(ADM_REST + "ConfiguracionSistema/" + row.id, { method: "PUT", headers: authHeaders(), body: cuerpo });
      } else {
        await fetch(ADM_REST + "ConfiguracionSistema", { method: "POST", headers: authHeaders(), body: cuerpo });
      }
    } catch (e) { console.error("guardarMensajeCrudo:", e.message); }
  })();
}

function logConversation(phone, userText, botResponse, state, clientName) {
  try {
    var logMsg = "LOG_CONVERSATION|" + phone + "|" + (userText || "") + "|" + (botResponse || "") + "|" + (state || "") + "|" + (clientName || "");
    fetch(AGENT_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "api_key": BASE44_KEY },
      body: JSON.stringify({ content: logMsg })
    }).catch(function(err) {
      console.error("Error logConversation fetch:", err.message);
    });
    console.log("Log notification sent to agent");
  } catch (err) {
    console.error("Error logConversation:", err.message);
  }
}

// Send notification to Karen's WhatsApp directly
var KAREN_PHONE = "5491134298519";
var AGUSTIN_PHONE = "5491167684802";
var AGUSTIN_ALT_PHONE = "5491127110113";
var STAFF_PHONES = [AGUSTIN_PHONE, AGUSTIN_ALT_PHONE, KAREN_PHONE];
var PLANTILLA_AVISO = "aviso_consulta_v2";

// In-memory log of recent client interactions for staff reports
var recentInteractions = [];
var MAX_INTERACTIONS = 50;

function addInteraction(phone, userText, botResponse, state) {
  recentInteractions.push({
    phone: phone,
    message: userText,
    response: botResponse,
    state: state,
    timestamp: new Date().toISOString()
  });
  if (recentInteractions.length > MAX_INTERACTIONS) {
    recentInteractions.shift();
  }
}

function buildStaffReport() {
  if (recentInteractions.length === 0) {
    return "Hola Karen! 👋\n\nPor ahora no hubo consultas de clientes recientes. Te voy a avisar apenas llegue una. 🤗";
  }
  var report = "Hola Karen! 👋\n\n";
  report += "*📊 Reporte de consultas recientes:*\n";
  report += "Total: " + recentInteractions.length + " interacciones\n\n";
  
  // Group by phone number
  var byPhone = {};
  for (var i = 0; i < recentInteractions.length; i++) {
    var i_phone = recentInteractions[i].phone;
    if (!byPhone[i_phone]) byPhone[i_phone] = [];
    byPhone[i_phone].push(recentInteractions[i]);
  }
  
  var phoneCount = Object.keys(byPhone).length;
  report += "Clientes unicos: " + phoneCount + "\n\n";
  
  for (var p in byPhone) {
    var interactions = byPhone[p];
    var last = interactions[interactions.length - 1];
    report += "*📞 " + p + "*\n";
    report += "Interacciones: " + interactions.length + "\n";
    report += "Ultimo mensaje: " + (interactions[interactions.length - 1].message || "").substring(0, 80) + "\n";
    report += "Estado actual: " + (last.state || "START") + "\n";
    report += "Hora: " + new Date(last.timestamp).toLocaleString("es-AR", {timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit"}) + "hs\n\n";
  }
  
  report += "_Cada nueva consulta te va a llegar automaticamente._";
  return report;
}

function sendKarenNotification(phone, userText, botResponse, state, clientName) {
  try {
    var name = clientName || "No identificado";
    var msg = "*🔔 Nueva consulta de cliente*\n\n";
    msg += "*📞 Tel:* " + phone + "\n";
    msg += "*👤 Cliente:* " + name + "\n";
    msg += "*💬 Escribio:* " + (userText || "").substring(0, 200) + "\n";
    msg += "*🤖 Respuesta:* " + (botResponse || "").substring(0, 200) + "\n";
    msg += "*📍 Estado:* " + (state || "START");
    sendWhatsApp(KAREN_PHONE, msg).catch(function(err) {
      console.error("Error sending Karen notification:", err.message);
    });
    console.log("Notification sent to Karen");
  } catch (err) {
    console.error("Error sendKarenNotification:", err.message);
  }
}
async function lookupClient(phone) {
  try {
    var res = await fetch(LOOKUP_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: phone })
    });
    return await res.json();
  } catch (err) {
    console.error("Error lookupClient:", err.message);
    return { found: false, error: err.message };
  }
}

// ============ BUILD AVAILABILITY MESSAGE ============

function buildAvailabilityMsg(slots, eventType) {
  var typeWord = eventType === "trabajo" ? "un trabajo" : "un relevamiento";
  var typeEmoji = eventType === "trabajo" ? "🔧" : "📋";
  
  if (!slots || slots.length === 0) {
    return 'No tengo fechas disponibles en este momento. Por favor comunicate con nuestro personal de *lunes a viernes de 9 a 18 y sabados de 9 a 13* y te ayudaran a coordinar. 📞\n\na. ↩️ Volver al menu anterior\n\nb. 👋 Finalizar conversacion';
  }
  
  var letters = "abcdefghijklmnopqrstuvwxyz";
  var msg = 'Genial! Elegiste *agendar una fecha para ' + typeWord + '* ' + typeEmoji + '. Estas son las fechas disponibles:\n\n';
  
  for (var i = 0; i < slots.length && i < 8; i++) {
    var s = slots[i];
    var capLabel = s.weekday.charAt(0).toUpperCase() + s.weekday.slice(1);
    msg += letters[i] + '. 📅 ' + capLabel + ' ' + s.dayNum + '/' + s.monthName + '\n\n';
  }
  
  var nextIdx = slots.length < 8 ? slots.length : 8;
  msg += letters[nextIdx] + '. ➡️ Ver siguientes fechas\n\n';
  nextIdx++;
  msg += letters[nextIdx] + '. 📋 Necesito fecha para un sabado/domingo\n\n';
  nextIdx++;
  msg += letters[nextIdx] + '. ↩️ Volver al menu anterior\n\n';
  nextIdx++;
  msg += letters[nextIdx] + '. 👋 Finalizar conversacion\n\n';
  msg += '_Podes elegir uno o mas dias separados por coma. Ej: a,b,c_';
  
  return msg;
}

// ============ PARSE MULTI-DAY SELECTION ============

function parseSelection(text, maxSlots) {
  var letters = "abcdefghijklmnopqrstuvwxyz";
  var cleaned = text.toLowerCase().trim().replace(/\s/g, "");
  var parts = cleaned.split(",");
  var indices = [];
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i].trim();
    if (p.length === 1) {
      var idx = letters.indexOf(p);
      if (idx >= 0 && idx < maxSlots && indices.indexOf(idx) === -1) {
        indices.push(idx);
      }
    }
  }
  return indices;
}


// ============ MODO CONVERSACIONAL: PRODUCTOS ============
var WELCOME_MSG = 'Hola! Como estas? Soy *Cesy*, la asistente virtual de *Systecam* 😊 En que puedo ayudarte?\n\nSi viste algun producto o promo en nuestras redes, contame cual te intereso (por ej. *Smart Watch*, *Camara WiFi*) y te paso precio y stock enseguida.\n\nSi necesitas un presupuesto, un servicio tecnico o hablar con una persona, escribi *menu* y te muestro las opciones.';

var catalogCache = { at: 0, data: null };
var CATALOG_TTL = 5 * 60 * 1000;

var ADM_APP_ID = "6a68d0fd479a5dbdc16652fb";
var ADM_REST = "https://base44.app/api/apps/" + ADM_APP_ID + "/entities/";
var BASE44_PAT = process.env.BASE44_PAT;

async function restList(entity, limit, skip) {
  try {
    var headers = { "Accept": "application/json" };
    if (BASE44_PAT) { headers["Authorization"] = "Bearer " + BASE44_PAT; }
    var url = ADM_REST + entity + "?limit=" + (limit || 300);
    if (skip) url += "&skip=" + skip;
    var res = await fetch(url, { headers: headers });
    if (!res.ok) { console.error("REST " + entity + " status " + res.status); return null; }
    var j = await res.json();
    if (Array.isArray(j)) return j;
    if (j && Array.isArray(j.items)) return j.items;
    if (j && Array.isArray(j.data)) return j.data;
    return null;
  } catch (err) {
    console.error("REST " + entity + " error: " + err.message);
    return null;
  }
}

// trae TODAS las filas de una entidad de ADM, paginando (antes cortaba en 300 y
// se quedaban afuera productos del catalogo)
async function restListAll(entity, pageSize) {
  var size = pageSize || 200;
  var out = [], vistos = {}, skip = 0, vueltas = 0;
  while (vueltas < 12) {
    var page = await restList(entity, size, skip);
    if (!page || !page.length) break;
    var nuevos = 0;
    for (var i = 0; i < page.length; i++) {
      var id = String((page[i] && page[i].id) || ("x" + skip + i));
      if (!vistos[id]) { vistos[id] = true; out.push(page[i]); nuevos++; }
    }
    if (!nuevos || page.length < size) break;
    skip += size;
    vueltas++;
  }
  return out;
}

function publicPrice(it) {
  // precio de lista = costo de compra (proveedor) + porcentaje de ganancia.
  // pre_efect es el precio en efectivo (-10%), NO aplica al ecommerce: nunca se usa.
  var costo = it.proveedor;
  var pct = it.porcentaje;
  if (typeof costo === "number" && pct !== null && pct !== undefined && costo > 0) {
    return Math.round(costo * (1 + Number(pct) / 100));
  }
  return null;
}

async function buildCatalogFromAdm() {
  var items = await restListAll("ItemBase", 200);
  if (!items || !items.length) return null;
  var promosRaw = await restListAll("MarketingPromo", 100);
  var productos = [];
  var byId = {};
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    if (it.tipo && it.tipo !== "producto") continue;
    var p = {
      id: it.id,
      descripcion: it.descripcion || "",
      marca: it.marca || "",
      modelo: it.modelo || "",
      caracteristicas: it.caracteristicas || "",
      disponible: (typeof it.stock === "number" ? it.stock : 0) > 0,
      precio: publicPrice(it)
    };
    productos.push(p);
    byId[p.id] = p;
  }
  var promos = [];
  var list = promosRaw || [];
  for (var k = 0; k < list.length; k++) {
    var pr = list[k];
    var p1 = byId[pr.producto_1_id];
    var p2 = byId[pr.producto_2_id];
    var precioPromo = null;
    if (p1 && p2 && p1.precio && p2.precio && typeof pr.descuento_pct === "number") {
      precioPromo = Math.round((p1.precio + p2.precio) * (1 - pr.descuento_pct / 100));
    }
    promos.push({
      id: pr.id,
      titulo: pr.titulo || "",
      descuento_pct: pr.descuento_pct || 0,
      producto_1_id: pr.producto_1_id,
      producto_1_descripcion: pr.producto_1_descripcion || "",
      producto_2_id: pr.producto_2_id,
      producto_2_descripcion: pr.producto_2_descripcion || "",
      precio_promo: precioPromo
    });
  }
  return { ok: true, productos: productos, promos: promos };
}

async function fetchCatalog() {
  var now = Date.now();
  if (catalogCache.data && (now - catalogCache.at) < CATALOG_TTL) return catalogCache.data;
  var data = null;
  if (BASE44_PAT) data = await buildCatalogFromAdm();
  if (!data) {
    try {
      var res = await fetch(CATALOG_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: "", limit: 100 }) });
      var json = await res.json();
      if (json && json.ok === true) data = json;
    } catch (err) {
      console.error("Error fetchCatalog API:", err.message);
    }
  }
  if (data) catalogCache = { at: now, data: data };
  return data || catalogCache.data || null;
}

function normTxt(s) {
  return (s || "").toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

var STOPWORDS = ["hola","buenas","buenos","buen","dia","tardes","noches","cesy","soy","quiero","quisiera","querria","queria","me","interesa","intereso","interesaria","el","la","los","las","lo","de","del","un","una","unos","unas","combo","combos","promo","promos","promocion","precio","precios","cuanto","cuanta","sale","salen","stock","hay","tenes","tiene","tienen","por","para","y","con","sin","info","informacion","saber","necesito","necesitaria","consulta","pregunta","favor","gracias","si","ok","dale","hola","esta","este","ese","esa","mi","tu","que","cual","como","viste","vi","publicaron","instagram","ig","redes"];

function toks(s) {
  // "Color Vu" y "ColorVu" son la misma cosa: se unifican antes de tokenizar
  var plano = normTxt(s).replace(/[^a-z0-9\s]/g, " ").replace(/\bcolor\s+vu\b/g, "colorvu").replace(/\bcolor-vu\b/g, "colorvu");
  var arr = plano.split(/\s+/);
  var out = [];
  for (var i = 0; i < arr.length; i++) {
    var t = arr[i];
    if (t.length > 1 && STOPWORDS.indexOf(t) < 0) out.push(t);
  }
  return out;
}

function money(n) {
  if (n === null || n === undefined || isNaN(n)) return null;
  var v = Math.round(n).toString();
  var out = "";
  for (var i = 0; i < v.length; i++) {
    var rem = v.length - i;
    out += v[i];
    if (rem > 1 && (rem - 1) % 3 === 0) out += ".";
  }
  return "$" + out;
}

var BLOCKED_TOPICS = ["costo","costos","margen","margenes","proveedor","proveedores","ganancia","ganancias","comision","mayorista","mayoristas","cuanto facturan","cuanto factura","cuanto facturo","facturacion anual","cuanto venden","ventas anuales","abonado","abonados","deuda","deudas","sueldo","sueldos","empleado","empleados","legajo","base de datos","contraseña","password","token","api key","servidor","servidores","ip ","cuit de","cuanto pagas","cuanto les cuesta","cuanto sale a ustedes","precio de costo","ganan","ganamos","ganas","sacan por","a cuanto lo compran","cuanto lo compran","comisionan"];

function isBlocked(text) {
  var n = normTxt(text);
  for (var i = 0; i < BLOCKED_TOPICS.length; i++) {
    if (n.indexOf(BLOCKED_TOPICS[i]) >= 0) return true;
  }
  return false;
}

var BLOCKED_REPLY = 'Esa informacion la maneja directamente el equipo de Systecam 😊 Si queres, te paso con una persona: escribi *menu* y elegi la opcion de hablar con alguien.';

var SERVICE_HINTS = ["presupuesto","instalar","instalacion","camara","camaras","alarma","portero","control de acceso","servicio tecnico","service","monitoreo","sport","ezviz","turno","relevamiento","visita","arreglo","reparacion"];

function looksLikeService(text) {
  var n = normTxt(text);
  for (var i = 0; i < SERVICE_HINTS.length; i++) {
    if (n.indexOf(SERVICE_HINTS[i]) >= 0) return true;
  }
  return false;
}

var rateMap = new Map();
var RATE_LIMIT_MSG = "Recibi muchos mensajes seguidos \u{1F605} Para no marearte, seguimos en un rato o te paso con una persona: escribi *menu*.";
function rateAllowed(from) {
  var now = Date.now();
  var arr = (rateMap.get(from) || []).filter(function (t) { return now - t < 3600000; });
  if (arr.length >= 15) { rateMap.set(from, arr); return false; }
  arr.push(now);
  rateMap.set(from, arr);
  return true;
}

// barrera anti-bot: si un numero repite el mismo mensaje mas de 5 veces seguidas,
// el bot deja de responderle para siempre y lo guarda en la lista de bloqueados (ADM).
var REPETICIONES_MAX = 5;
var repetidos = new Map();
var BLOQUEADOS_CLAVE = "numeros_bloqueados";
var bloqueados = new Map();
var bloqueadosId = null;
var bloqueadosCargados = false;
var MENSAJE_BLOQUEO = "Recib\u00ed el mismo mensaje muchas veces \u{1F605} Para no repetirme, te paso con una persona del equipo: escrib\u00ed *menu*.";

function claveRepeticion(texto) {
  return normTxt(texto || "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

async function cargarBloqueados() {
  if (bloqueadosCargados) return;
  try {
    var r = await fetch(ADM_REST + "ConfiguracionSistema?limit=200", { headers: authHeaders() });
    var j = await r.json();
    var arr = Array.isArray(j) ? j : (j.items || []);
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].clave === BLOQUEADOS_CLAVE) {
        bloqueadosId = arr[i].id;
        var lista = [];
        try { lista = JSON.parse(arr[i].valor || "[]"); } catch (e) { lista = []; }
        for (var k = 0; k < lista.length; k++) {
          if (lista[k] && lista[k].tel) bloqueados.set(String(lista[k].tel), lista[k]);
        }
        break;
      }
    }
    bloqueadosCargados = true;
    console.log("Numeros bloqueados cargados: " + bloqueados.size);
  } catch (e) {
    console.error("cargarBloqueados:", e.message);
  }
}

async function guardarBloqueados() {
  try {
    var lista = [];
    bloqueados.forEach(function (v, tel) {
      lista.push({ tel: String(tel), fecha: (v && v.fecha) || "", veces: (v && v.veces) || 0, motivo: String((v && v.motivo) || "").slice(0, 120) });
    });
    lista = lista.slice(-300);
    var cuerpo = JSON.stringify({ clave: BLOQUEADOS_CLAVE, valor: JSON.stringify(lista) });
    if (bloqueadosId) {
      await fetch(ADM_REST + "ConfiguracionSistema/" + bloqueadosId, { method: "PUT", headers: authHeaders(), body: cuerpo });
    } else {
      var r = await fetch(ADM_REST + "ConfiguracionSistema", { method: "POST", headers: authHeaders(), body: cuerpo });
      try { var j = await r.json(); if (j && j.id) bloqueadosId = j.id; } catch (e) { /* sin id se reintenta la proxima */ }
    }
  } catch (e) {
    console.error("guardarBloqueados:", e.message);
  }
}

function revisarRepeticion(from, userText) {
  if (bloqueados.has(String(from))) return { accion: "bloqueado", veces: 0 };
  var clave = claveRepeticion(userText);
  if (!clave) return { accion: "seguir", veces: 0 };
  var reg = repetidos.get(from) || { texto: "", veces: 0 };
  if (clave === reg.texto) reg.veces++;
  else { reg.texto = clave; reg.veces = 1; }
  if (reg.veces > REPETICIONES_MAX) {
    repetidos.delete(from);
    return { accion: "bloquear", veces: reg.veces };
  }
  repetidos.set(from, reg);
  return { accion: "seguir", veces: reg.veces };
}

async function bloquearNumero(from, veces) {
  var tel = String(from);
  bloqueados.set(tel, { fecha: new Date().toISOString(), veces: veces, motivo: "repitio el mismo mensaje " + veces + " veces seguidas (posible bot)" });
  await guardarBloqueados();
  return tel;
}

function coincideModelo(s, t) {
  // el token tiene que coincidir completo: "evo900" no debe matchear "evo900plus"
  var pos = s.indexOf(t);
  while (pos >= 0) {
    var sig = s.charAt(pos + t.length);
    if (!sig || !/[a-z0-9]/.test(sig)) return true;
    pos = s.indexOf(t, pos + 1);
  }
  return false;
}

// los modelos de Hikvision empiezan con "DS-" (o iDS-/IDS-) y los de Ezviz con "CS-"
function marcaPorPrefijo(texto) {
  var t = String(texto || "").toLowerCase();
  if (/(^|\s)i?ds-[a-z0-9]/.test(t)) return "hikvision";
  if (/(^|\s)cs-[a-z0-9]/.test(t)) return "ezviz";
  return "";
}

function productoEsDeMarca(p, marcaHint) {
  if (!marcaHint) return true;
  var mp = normTxt(p.marca || "");
  var mod = normTxt(p.modelo || "").replace(/[^a-z0-9]/g, "");
  if (marcaHint === "hikvision") return /hikvision/.test(mp) || /^(i?ds)/.test(mod);
  if (marcaHint === "ezviz") return /ezviz/.test(mp) || /^cs/.test(mod);
  return true;
}

function scoreProduct(p, toksArr, rawNorm, marcaHint) {
  if (!productoEsDeMarca(p, marcaHint)) return 0;
  var s = 0;
  var mod = normTxt(p.modelo || "").replace(/[^a-z0-9]/g, "");
  if (mod.length >= 3 && rawNorm.replace(/[^a-z0-9]/g, "").indexOf(mod) >= 0) {
    s += 100;
  } else if (mod.length >= 3) {
    // el cliente suele escribir solo el modelo corto (ej. "h1c" de "CS-H1c")
    for (var mi = 0; mi < toksArr.length; mi++) {
      var mt = toksArr[mi];
      var tieneDigito = /[0-9]/.test(mt);
      if (mt.length >= 3 && (tieneDigito || mod.length <= 6) && coincideModelo(mod, mt)) { s += 90; break; }
    }
  }
  var marca = normTxt(p.marca || "");
  if (marca && toksArr.indexOf(marca) >= 0) s += 25;
  var dt = toks(p.descripcion || "");
  var djoin = dt.join(" ");
  for (var i = 0; i < toksArr.length; i++) {
    var t = toksArr[i];
    if (dt.indexOf(t) >= 0) s += 12;
    else if (t.length >= 4 && djoin.indexOf(t) >= 0) s += 6;
  }
  return s;
}

function esProductoParecido(a, b) {
  // dos productos son parecidos si son de la misma marca o comparten el tipo de producto
  var ma = normTxt(a.marca || ""), mb = normTxt(b.marca || "");
  if (ma && ma === mb) return true;
  var ta = toks(a.descripcion || ""), tb = toks(b.descripcion || "");
  for (var i = 0; i < ta.length; i++) {
    if (ta[i].length >= 4 && tb.indexOf(ta[i]) >= 0) return true;
  }
  return false;
}

function productoPorDescripcion(productos, desc) {
  var d = normTxt(desc || "").trim();
  if (!d) return null;
  for (var i = 0; i < (productos || []).length; i++) {
    if (normTxt(productos[i].descripcion || "").trim() === d) return productos[i];
  }
  return null;
}

function modelosMencionados(pr, productos, toksArr) {
  // cuenta cuantos productos del combo nombro el cliente por modelo (EVO900 no es EVO900 PLUS)
  var n = 0;
  var descs = [pr.producto_1_descripcion, pr.producto_2_descripcion];
  for (var d = 0; d < descs.length; d++) {
    var p = productoPorDescripcion(productos, descs[d]);
    var mod = p ? normTxt(p.modelo || "").replace(/[^a-z0-9]/g, "") : "";
    if (mod.length < 3) continue;
    for (var i = 0; i < toksArr.length; i++) {
      var t = toksArr[i];
      if (t.length >= 3 && coincideModelo(mod, t)) { n++; break; }
    }
  }
  return n;
}

function modelosMencionadosExacto(pr, toksArr) {
  // el combo contiene realmente ese modelo? (S600 si, TWS600 no)
  var descs = [pr.producto_1_descripcion, pr.producto_2_descripcion];
  for (var d = 0; d < descs.length; d++) {
    var dt = toks(descs[d] || "");
    for (var i = 0; i < toksArr.length; i++) {
      if (toksArr[i].length >= 3 && dt.indexOf(toksArr[i]) >= 0) return true;
    }
  }
  return false;
}

// tokens que son especificaciones, no modelos: no sirven para decir que el cliente
// nombro un producto del combo (2mpx, 1080p, poe...)
function esSpecToken(t) {
  return /^(\d+(mpx|mp|k|p|ch|mm|gb|tb|w)|1080p|2k|3k|4k|5mp|poe|wifi|ip|sd|hd|full|domo|bullet|camara)$/.test(String(t || ""));
}

function scorePromo(pr, toksArr, rawNorm, productos) {
  var s = 0;
  var t = toks((pr.titulo || "") + " " + (pr.producto_1_descripcion || "") + " " + (pr.producto_2_descripcion || ""));
  var tjoin = t.join(" ");
  for (var i = 0; i < toksArr.length; i++) {
    var x = toksArr[i];
    if (esSpecToken(x)) continue;
    if (t.indexOf(x) >= 0) s += 14;
    else if (x.length >= 4 && coincideModelo(tjoin, x)) s += 8;
  }
  var flat = rawNorm.replace(/[^a-z0-9]/g, " ");
  function mentionedTipo(desc) {
    var pt = toks(desc || "");
    for (var j = 0; j < pt.length; j++) {
      if (pt[j].length >= 4 && !esSpecToken(pt[j]) && coincideModelo(flat, pt[j])) return true;
    }
    return false;
  }
  var mm = modelosMencionados(pr, productos, toksArr);
  var pideCombo = /combo|promo|pack|oferta/.test(rawNorm || "");
  if (mm >= 2) s += 120;
  else if (mm === 1) s += (pideCombo ? 120 : 40);
  else if (mentionedTipo(pr.producto_1_descripcion) && mentionedTipo(pr.producto_2_descripcion)) s += 40;
  return s;
}

// ============ ENVIOS ============
var SHIPPING_MSG = '📦 El envío corre por cuenta del cliente y podés elegir cómo lo preferís:\n\n• *Andreani*\n• *Correo Argentino*\n• *Servicio privado de moto envío*\n\nCualquiera de las tres opciones va siempre por cuenta del cliente. ¿Querés que te ayude con algún producto en particular? 😊';

// un mensaje larguisimo (una parrafada) no es una consulta de plazo ni de envio:
// se evita contestar "Despachamos..." cuando el texto solo menciona la palabra entrega o envio
function pareceConsultaCorta(t) {
  var s = String(t || "").trim();
  if (!s) return true;
  if (s.length > 180) return false;
  var palabras = s.split(/\s+/).filter(function (w) { return w.length > 0; });
  if (palabras.length > 30) return false;
  return true;
}

function esConsultaEnvio(t) {
  if (!pareceConsultaCorta(t)) return false;
  var n = normTxt(t);
  var claves = ["envio", "envios", "enviar", "enviame", "envia", "envias", "enviamos", "mandan", "mandas", "mandame el envio", "mando", "despach", "correo", "andreani", "moto", "flete", "llega a", "me lo mandas", "me la mandas", "hacen envios"];
  for (var i = 0; i < claves.length; i++) {
    if (n.indexOf(claves[i]) >= 0) return true;
  }
  return false;
}

// ============ DERIVACION A UNA PERSONA ============
var HANDOFF_OFFER = 'Esa consulta te la puede responder mejor una persona del equipo 😊 ¿Querés que le pida a alguien de *Systecam* que te contacte?\n\na. ✅ Sí, que me contacten\n\nb. 👋 No, gracias';

var HANDOFF_DONE = '¡Listo! Ya le avisé al equipo de *Systecam* 📩 Te van a escribir a este mismo número. Nuestro horario de atención es de *lunes a viernes de 9 a 18 y sábados de 9 a 13*. ¡Gracias por escribirnos!';

var INTENT_COMPRA = ["lo quiero", "la quiero", "lo compro", "la compro", "me lo llevo", "me la llevo", "quiero comprarlo", "quiero comprarla", "quiero ese", "quiero esa", "como pago", "como lo pago", "como la pago", "donde pago", "como abono", "transferencia", "mercado pago", "cerramos", "lo llevo", "quiero cerrar"];

var TIENDA_URL = "https://systecam.mitiendanube.com";
var TIENDA_COMBOS = "https://systecam.mitiendanube.com/search/?q=combos";

function esConsultaTienda(t) {
  var n = normTxt(t);
  var claves = ["tienda nube", "tiendanube", "tienda online", "tienda", "pagina web", "pagina", "por internet", "online", "comprar por la web"];
  for (var i = 0; i < claves.length; i++) {
    if (n.indexOf(claves[i]) >= 0) return true;
  }
  return false;
}

var TERMINOS_COMBO = ["combo", "combos", "promo", "promos", "promocion", "promociones", "oferta", "ofertas", "pack", "packs"];

function esConsultaComboGenerica(t) {
  var n = normTxt(t);
  for (var i = 0; i < TERMINOS_COMBO.length; i++) {
    if (n.indexOf(TERMINOS_COMBO[i]) >= 0) return true;
  }
  return false;
}

function combosConProducto(promos, productoId) {
  var id = String(productoId);
  return (promos || []).filter(function (pr) {
    return String(pr.producto_1) === id || String(pr.producto_2) === id ||
           String(pr.producto_1_id) === id || String(pr.producto_2_id) === id;
  });
}

var opcionesPorNumero = new Map();

function recordarOpciones(from, items) {
  if (!from) return;
  opcionesPorNumero.set(String(from), items || []);
}

function lineasPromos(promos, from) {
  if (from) {
    recordarOpciones(from, promos.map(function (pr) { return { tipo: "combo", id: pr.id, titulo: pr.titulo }; }));
  }
  return promos.map(function (pr, i) {
    var pp = money(pr.precio_promo);
    return (i + 1) + ") *" + pr.titulo + "*" + (pp ? " - " + pp : "");
  }).join("\n");
}

function respuestaCombos(promos, from) {
  if (!promos.length) {
    return 'Ahora mismo no tengo combos publicados 😅 Pero si queres te paso precio de Smart Watches, Auriculares o Camaras WiFi: decime cual te interesa.';
  }
  var lista = promos.slice(0, 6);
  var lineas = lineasPromos(lista, from);
  return 'Tenemos estos combos publicados 🎁\n\n' + lineas + '\n\nDecime el *numero* del que te interesa y te paso el detalle completo (o marca y modelo de un producto del combo).\n\n🛒 Tambien podes verlos en la tienda: ' + TIENDA_COMBOS;
}

var MARCAS_PEDIBLES = ["soul", "ezviz", "hikvision"];

// mensaje precargado de la publicidad: "Hola! quiero informacion sobre combos de SOUL"
// devuelve la marca pedida, o "" si no es ese tipo de consulta
function marcaCombosPedida(t) {
  var n = normTxt(t || "");
  if (!n) return "";
  var tieneCombo = false;
  for (var i = 0; i < TERMINOS_COMBO.length; i++) {
    if (n.indexOf(TERMINOS_COMBO[i]) >= 0) { tieneCombo = true; break; }
  }
  if (!tieneCombo) return "";
  // si nombra un modelo (evo400, s600, h6c...) lo resuelve el flujo de producto
  if (/[0-9]/.test(n)) return "";
  for (var j = 0; j < MARCAS_PEDIBLES.length; j++) {
    if (n.indexOf(MARCAS_PEDIBLES[j]) >= 0) return MARCAS_PEDIBLES[j];
  }
  return "";
}

function combosDeMarca(promos, productos, marca) {
  var todos = [], alguno = [];
  for (var k = 0; k < (promos || []).length; k++) {
    var pr = promos[k];
    var descs = [pr.producto_1_descripcion, pr.producto_2_descripcion];
    var todas = true, alguna = false;
    for (var i = 0; i < descs.length; i++) {
      if (!descs[i]) continue;
      var p = productoPorDescripcion(productos, descs[i]);
      var m = p ? normTxt(p.marca || "") : "";
      if (!m) { todas = false; continue; }
      if (m === marca) alguna = true; else todas = false;
    }
    if (todas && alguna) todos.push(pr);
    else if (alguna) alguno.push(pr);
  }
  return todos.length ? todos : alguno;
}

async function respuestaCombosDeMarca(from, marca, data) {
  var catalog = await fetchCatalog();
  if (!catalog) return null;
  var filtrado = filtrarCatalogo(catalog);
  var lista = combosDeMarca(filtrado.promos || [], filtrado.productos || [], marca);
  if (!lista.length) return null;
  var etiqueta = marca.toUpperCase();
  var visibles = lista.slice(0, 6);
  var d = data || {};
  d.ultimoProducto = visibles.map(function (pr) { return pr.titulo; }).join(" / ") + " (combos " + etiqueta + ")";
  d.origen = d.origen || "instagram";
  userStates.set(from, { state: "CONV", data: d });
  var msg = "¡Hola! Soy *Cesy* de *Systecam* 😊 Gracias por escribirnos desde Instagram.\n\n";
  msg += "Estos son los combos de *" + etiqueta + "* que tenemos 🎁\n\n" + lineasPromos(visibles, from);
  msg += "\n\nDecime el *numero* del que te interesa y te paso el detalle completo.";
  if (lista.length > visibles.length) {
    msg += "\n\nHay " + (lista.length - visibles.length) + " combo" + ((lista.length - visibles.length) === 1 ? "" : "s") + " mas de " + etiqueta + ": decime si queres ver el resto.";
  }
  msg += "\n\n🛒 Tambien podes verlos en la tienda: " + TIENDA_COMBOS;
  return { msg: msg };
}

// publicidad de instalacion de camaras WiFi Ezviz: promos + modelos con precio
function esConsultaEzvizWifi(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  if (n.indexOf("ezviz") < 0) return false;
  // si nombra un modelo concreto (h8c, h9c, c6n...) lo resuelve el flujo de producto
  if (/[0-9]/.test(n)) return false;
  var camara = /camara|camaras|domo|bullet|babycam|vigilancia|instalar|instalacion|instalaciones|monitoreo/.test(n);
  var wifi = /wifi|inalambric|wireless|sin cables/.test(n);
  return camara || wifi;
}

function esCamaraWifiEzviz(p) {
  // solo la descripcion y el modelo: las caracteristicas nombran "soporte microSD" y no es un accesorio
  var txt = normTxt((p.descripcion || "") + " " + (p.modelo || ""));
  // fuera accesorios y equipos que no son camaras: el aviso es de camaras WiFi
  if (/nvr|dvr|grabador|cerradura|soporte|panel solar|tag |kit alarma|sirena|sensor|boton de emergencia|memoria|micro ?sd|portero visor|mirilla|fuente|cable|adaptador|chicote|balun/.test(txt)) return false;
  return /ip\/wifi|camara|babycam|bateria recargable/.test(txt);
}

async function respuestaEzvizWifi(from, userText, data) {
  var catalog = await fetchCatalog();
  if (!catalog) return null;
  var filtrado = filtrarCatalogo(catalog);
  var todos = filtrado.productos || [];
  var productos = todos.filter(function (p) { return normTxt(p.marca || "").indexOf("ezviz") >= 0; });
  var camaras = productos.filter(esCamaraWifiEzviz);
  if (!camaras.length) {
    camaras = productos.filter(function (p) { return categoriaProducto(p.descripcion || "") === "camara"; });
  }
  camaras.sort(function (a, b) { return (a.precio || 0) - (b.precio || 0); });
  var promos = combosDeMarca(filtrado.promos || [], todos, "ezviz");
  if (!camaras.length && !promos.length) return null;

  var d = data || {};
  d.origen = d.origen || "instagram";
  d.ultimoProducto = "cámaras WiFi Ezviz (lista)";

  var opciones = [], lineas = [], n = 0;
  var combosVisibles = promos.slice(0, 6);
  if (combosVisibles.length) {
    lineas.push("Estas son las *promos de cámaras WiFi Ezviz* 🎁");
    combosVisibles.forEach(function (pr) {
      n++;
      opciones.push({ tipo: "combo", id: pr.id, titulo: pr.titulo });
      var pp = money(pr.precio_promo);
      lineas.push(n + ") *" + pr.titulo + "*" + (pp ? " - " + pp : ""));
    });
  }

  var modelosVisibles = camaras.slice(0, 6);
  if (modelosVisibles.length) {
    lineas.push("");
    lineas.push(combosVisibles.length ? "Y las cámaras solas, con su precio:" : "Estas son las *cámaras WiFi Ezviz* que tenemos 📷");
    modelosVisibles.forEach(function (p) {
      n++;
      opciones.push({ tipo: "producto", id: p.id, titulo: p.descripcion });
      var pr = money(p.precio);
      lineas.push(n + ") *" + (p.descripcion || "") + "*" + (pr ? " - " + pr : ""));
    });
  }

  var restantes = camaras.length - modelosVisibles.length;
  recordarOpciones(from, opciones);
  userStates.set(from, { state: "CONV", data: d });

  var msg = "¡Hola! Soy *Cesy* de *Systecam* 😊 Gracias por escribirnos desde Instagram.\n\n";
  msg += lineas.join("\n");
  msg += "\n\nDecime el *número* del que te interesa y te paso el detalle completo.";
  if (esConsultaInstalacion(userText)) {
    msg += "\n\nLa instalación también la hacemos nosotros: la coordinamos con el equipo 😊";
  }
  if (restantes > 0) msg += "\n\nHay " + restantes + " modelo" + (restantes === 1 ? "" : "s") + " más de cámaras WiFi Ezviz.";
  msg += "\n\n🛒 Si querés ver todos los productos y combos: " + TIENDA_URL;
  msg += "\n\nY si preferís que te hable alguien del staff, escribí *asesor* 😊";
  return { msg: msg };
}

var TERMINOS_FACTURA = ["factura", "facturas", "facturacion", "facturamos", "comprobante", "factura a", "factura b", "responsable inscripto", "monotributo", "iva"];

function esConsultaFactura(t) {
  var n = normTxt(t);
  for (var i = 0; i < TERMINOS_FACTURA.length; i++) {
    if (n.indexOf(TERMINOS_FACTURA[i]) >= 0) return true;
  }
  return false;
}

function esIntencionCompra(t) {
  var n = normTxt(t);
  if (esConsultaPlazoEntrega(t)) return false;
  for (var i = 0; i < INTENT_COMPRA.length; i++) {
    if (n.indexOf(INTENT_COMPRA[i]) >= 0) return true;
  }
  return false;
}

function pareceConsultaProducto(t) {
  var n = normTxt(t);
  var claves = ["precio", "stock", "combo", "modelo", "disponib", "cuanto sale", "cuanto esta", "caracteristica", "promo"];
  for (var i = 0; i < claves.length; i++) {
    if (n.indexOf(claves[i]) >= 0) return true;
  }
  var partes = n.split(/\s+/);
  for (var j = 0; j < partes.length; j++) {
    if (partes[j].length >= 3 && /[0-9]/.test(partes[j])) return true;
  }
  return false;
}

// consulta real de un cliente que vuelve despues de cerrar la conversacion
function esConsultaReal(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  if (esCierreSuave(t) || esDespedida(t)) return false;
  if (pareceConsultaProducto(t)) return true;
  var claves = ["catalogo", "listado", "cuota", "envio", "garantia", "stock", "disponible",
    "precio", "combo", "promo", "oferta", "tienda", "comprar", "lo quiero", "cuanto",
    "descuento", "factura", "instalacion", "me pasas", "pasame", "tenes", "tienen",
    "venden", "hay", "sirve", "funciona", "camara", "reloj", "auricular", "watch", "soul",
    "ezviz", "hikvision", "dvr", "nvr", "microsd", "memoria"];
  for (var i = 0; i < claves.length; i++) {
    if (n.indexOf(claves[i]) >= 0) return true;
  }
  return false;
}

async function enviarTextoAviso(to, texto) {
  try {
    var res = await fetch("https://graph.facebook.com/v19.0/" + PHONE_NUMBER_ID + "/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + META_TOKEN },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to,
        type: "text",
        text: { body: texto }
      })
    });
    var data = await res.json();
    var ok = res.ok && !data.error;
    return { ok: ok, error: ok ? null : JSON.stringify(data).slice(0, 200) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function enviarPlantillaAviso(to, tel, consulta, producto) {
  try {
    var res = await fetch("https://graph.facebook.com/v19.0/" + PHONE_NUMBER_ID + "/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + META_TOKEN },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to,
        type: "template",
        template: {
          name: PLANTILLA_AVISO,
          language: { code: "es_AR" },
          components: [{
            type: "body",
            parameters: [
              { type: "text", text: String(tel || "sin dato") },
              { type: "text", text: String(consulta || "sin detalle").slice(0, 200) },
              { type: "text", text: String(producto || "no especificado").slice(0, 100) }
            ]
          }]
        }
      })
    });
    var data = await res.json();
    var ok = res.ok && !data.error;
    return { ok: ok, error: ok ? null : JSON.stringify(data).slice(0, 200) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

var AVISOS_CLAVE = "avisos_grupo";
var modoSilencioso = false;
// numeros del equipo que se usan para probar el flujo: sus avisos van marcados como PRUEBA
var NUMEROS_TEST = ["5491127110113", "5491138731422", "13368103670"];

function esNumeroDeTest(telefono) {
  return NUMEROS_TEST.indexOf(String(telefono || "")) >= 0;
}
var referralPorTelefono = new Map();
var referralDetalle = new Map();

async function leerAvisos() {
  try {
    var r = await fetch(ADM_REST + "ConfiguracionSistema?limit=200", { headers: authHeaders() });
    var j = await r.json();
    var arr = Array.isArray(j) ? j : (j.items || []);
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].clave === AVISOS_CLAVE) {
        var lista = [];
        try { lista = JSON.parse(arr[i].valor || "[]"); } catch (e) { lista = []; }
        return { id: arr[i].id, lista: lista };
      }
    }
    return { id: null, lista: [] };
  } catch (e) {
    console.error("leerAvisos:", e.message);
    return { id: null, lista: [] };
  }
}

function recortarAviso(a) {
  return {
    id: a && a.id,
    texto: String((a && a.texto) || "").slice(0, 900),
    ts: a && a.ts,
    enviado: !!(a && a.enviado)
  };
}

async function guardarAvisos(id, lista) {
  try {
    // la cola se guarda en un campo de texto de ADM: si crece demasiado el PUT falla
    // y los avisos se pierden en silencio, asi que se guardan los ultimos 20 recortados
    var recortada = (lista || []).map(recortarAviso).slice(-20);
    var cuerpo = JSON.stringify({ clave: AVISOS_CLAVE, valor: JSON.stringify(recortada) });
    if (id) {
      await fetch(ADM_REST + "ConfiguracionSistema/" + id, { method: "PUT", headers: authHeaders(), body: cuerpo });
    } else {
      await fetch(ADM_REST + "ConfiguracionSistema", { method: "POST", headers: authHeaders(), body: cuerpo });
    }
  } catch (e) {
    console.error("guardarAvisos:", e.message);
  }
}

async function encolarAviso(texto) {
  try {
    var m = String(texto || "").match(/Telefono:\s*(\d+)/);
    if (m && esNumeroDeTest(m[1])) {
      texto = "PRUEBA DEL EQUIPO (no es un cliente real)\n" + texto;
    }
  } catch (e) { /* si falla, se manda igual */ }
  if (modoSilencioso) {
    console.log("[silencio] aviso no encolado: " + String(texto).slice(0, 80));
    return;
  }
  try {
    var d = await leerAvisos();
    d.lista.push({
      id: String(Date.now()) + "-" + Math.floor(Math.random() * 1000),
      texto: texto,
      ts: new Date().toISOString(),
      enviado: false
    });
    await guardarAvisos(d.id, d.lista);
  } catch (e) {
    console.error("encolarAviso:", e.message);
  }
}

function textoPublicacion(from) {
  var d = referralDetalle.get(String(from));
  if (!d) return referralPorTelefono.get(String(from)) || "";
  var t = d.titulo || "";
  if (!t && d.post) t = "anuncio " + d.post;
  return t;
}

function detallePublicacionAviso(from) {
  var d = referralDetalle.get(String(from));
  var lineas = [];
  var titulo = textoPublicacion(from);
  lineas.push("Publicacion: " + (titulo || "sin dato"));
  if (d && d.cuerpo) lineas.push("Texto del anuncio: \"" + d.cuerpo + "\"");
  if (d && d.tipo) lineas.push("Tipo de anuncio: " + d.tipo + (d.post ? " (" + d.post + ")" : ""));
  if (d && d.url && d.url.indexOf("wa.me") < 0) lineas.push("Link del anuncio: " + d.url);
  return lineas.join("\n");
}

async function notificarEquipo(from, consulta, producto, quiereComprar) {
  var titulo = quiereComprar ? '🔥 *Quiere comprar*' : '📩 *Consulta para derivar*';
  var publicacion = textoPublicacion(from);
  var aviso = titulo + '\n\n📱 ' + from + '\n💬 "' + (consulta || "") + '"';
  if (publicacion) aviso += '\n📣 Vino de la publicacion: ' + publicacion;
  if (producto) aviso += '\n🛒 Estaba viendo: ' + producto;

  // aviso en texto simple para el grupo del equipo
  var avisoGrupo = (quiereComprar ? 'QUIERE COMPRAR' : 'CONSULTA PARA DERIVAR') + '\n';
  avisoGrupo += 'Telefono: ' + from + '\n';
  avisoGrupo += detallePublicacionAviso(from) + '\n';
  avisoGrupo += 'Consulta: ' + (consulta || 'sin detalle') + '\n';
  avisoGrupo += 'Producto: ' + (producto || 'no especificado');
  var estadoLead = userStates.get(String(from));
  var ultimaResp = estadoLead && estadoLead.data && estadoLead.data.ultimaRespuesta;
  if (ultimaResp) avisoGrupo += '\nUltima respuesta del bot: "' + String(ultimaResp).slice(0, 300) + '"';
  await encolarAviso(avisoGrupo);
  // los avisos van al grupo del equipo (workflow "Avisos de consultas al grupo").
  // Si algun dia hay que volver a mandarlos por WhatsApp a cada numero, poner esto en true.
  var ENVIAR_TAMBIEN_A_NUMEROS = false;
  if (!ENVIAR_TAMBIEN_A_NUMEROS) return;

  for (var i = 0; i < STAFF_PHONES.length; i++) {
    var destino = STAFF_PHONES[i];
    try {
      var envio = await enviarTextoAviso(destino, aviso);
      if (!envio.ok) {
        console.log("Aviso por texto fallo a " + destino + " (" + envio.error + "), se manda plantilla");
        var alt = await enviarPlantillaAviso(destino, from, consulta, producto);
        console.log("Plantilla a " + destino + ": " + (alt.ok ? "ok" : alt.error));
      }
    } catch (err) {
      console.error("notificarEquipo:", err.message);
    }
  }
}

// marcas con reposicion inmediata: si no hay stock, se consigue y se envia igual
var MARCAS_REPOSICION = ["ezviz", "hikvision", "soul"];

function tieneReposicion(p) {
  var m = normTxt((p && p.marca) || "");
  for (var i = 0; i < MARCAS_REPOSICION.length; i++) {
    if (m.indexOf(MARCAS_REPOSICION[i]) >= 0) return true;
  }
  return false;
}

function stockLabel(p) {
  if (p.disponible) return "En stock";
  if (tieneReposicion(p)) return "Con reposición inmediata";
  return "Sin stock por el momento";
}

// preguntas tecnicas: se contestan con la ficha (campo caracteristicas) del modelo en contexto
var PATRONES_TEMA = {
  noche_color: /color|colorvu/i,
  noche: /noche|nocturn|infrarroj|colorvu|ir\b/i,
  audio: /audio|microfono|bidireccional|parlante|sonido/i,
  deteccion: /detecc|alarma|notificaci|movimiento|personas|sirena|humano|vehiculo/i,
  seguimiento: /motoriz|seguimiento|rotaci|puntos de interes|gira|barrido/i,
  conexion: /wifi|inalambric|bateria|poe|alimentaci/i,
  almacenamiento: /memoria|micro ?sd|almacenamiento|nube|\bsd\b/i,
  grabador: /nvr|dvr|grabador|canales/i,
  resolucion: /resolucion|megapix|mpx|\b2k\b|\b3k\b|\b4k\b|1080|full ?hd/i,
  uso: /intemperie|exterior|interior|lluvia|ip6|polvo/i
};

function temaTecnico(t) {
  var n = normTxt(t || "");
  if (!n) return "";
  if (/color[^.]{0,12}noche|noche[^.]{0,12}color|colorvu|color nocturn|vision nocturna a color/.test(n)) return "noche_color";
  if (/noche|nocturn|oscur|infrarroj/.test(n)) return "noche";
  if (/hablar|comunicar|doble via|parlante|audio|sonido|microfono/.test(n)) return "audio";
  if (/avisa|alerta|notific|detect|movimiento|intrus|entra alguien/.test(n)) return "deteccion";
  if (/sigue|seguimiento|persigue|gira|rota|motoriz/.test(n)) return "seguimiento";
  if (/wifi|inalambric|sin cable|bateria|cableado/.test(n)) return "conexion";
  if (/cuantos dias|memoria|almacenamiento|micro ?sd|nube/.test(n)) return "almacenamiento";
  if (/dvr|nvr|grabador/.test(n)) return "grabador";
  if (/resolucion|megapixel|mpx|full hd/.test(n)) return "resolucion";
  return "";
}

function productoEnContexto(userText, data, productos) {
  var d = data || {};
  if (d.ultimoProducto) {
    var p0 = productoPorDescripcion(productos, d.ultimoProducto);
    if (p0) return p0;
    var limpio = String(d.ultimoProducto).replace(/\s*\(.*\)\s*$/, "").trim();
    var p0b = productoPorDescripcion(productos, limpio);
    if (p0b) return p0b;
  }
  var hint = marcaPorPrefijo(userText);
  var n = normTxt(userText || "");
  var SPECS = /^(\d+(mpx|mp|k|p|ch|mm|gb|tb|w)|1080p|2k|3k|4k|5mp|poe|wifi|ip|sd|nvr|dvr)$/;
  var toksModelo = n.replace(/[^a-z0-9]+/g, " ").split(" ").filter(function (t) {
    if (t.length < 2 || t.length > 8) return false;
    if (!/[a-z]/.test(t) || !/[0-9]/.test(t)) return false;
    return !SPECS.test(t);
  });
  for (var i = 0; i < (productos || []).length; i++) {
    var p = productos[i];
    if (!productoEsDeMarca(p, hint)) continue;
    var mod = normTxt(p.modelo || "").replace(/[^a-z0-9]+/g, "");
    var desc = normTxt(p.descripcion || "");
    if (!mod) continue;
    for (var k = 0; k < toksModelo.length; k++) {
      if (mod.indexOf(toksModelo[k]) >= 0 || desc.indexOf(toksModelo[k]) >= 0) return p;
    }
  }
  return null;
}

// respuestas del diccionario de frases (validadas por Agustin el 29/dic/2026)
async function respuestaDiccionario(from, userText, data) {
  var n = normTxt(userText || "");
  if (!n) return null;
  var d = data || {};
  var plano = n.replace(/[^a-z0-9 ]/g, " ");
  var tieneModelo = /(^| )[a-z]{1,3}[0-9][a-z0-9]*( |$)/.test(plano);

  // "¿la camara incluye instalacion?"
  if (/(incluye|incluida|incluido|viene con|trae|esta incluida)/.test(n) && /instalacion|instalar|colocacion|mano de obra/.test(n)) {
    var mapaInst = await preciosInstalacion();
    var precios = [];
    [1, 2, 3, 4].forEach(function (k) {
      if (mapaInst[k]) precios.push("*" + k + (k === 1 ? " cámara" : " cámaras") + "* " + money(mapaInst[k]));
    });
    var msgInc = "No, el precio publicado es del equipo 😊 La instalación se cotiza aparte según la cantidad de cámaras";
    msgInc += precios.length ? ": " + precios.join(", ") + "." : ".";
    d.ultimoProducto = "instalación y configuración (consulta de precio)";
    return { msg: msgInc };
  }

  // envios a otras provincias
  if (/(envio|envios|envias|envian|despachan|mandan|llega)/.test(n) && /(provincia|interior|cordoba|rosario|mendoza|todo el pais|otra ciudad|otro lado|salta|tucuman|neuquen)/.test(n)) {
    d.ultimoProducto = "envíos a otras provincias";
    return { msg: "Sí, enviamos a todo el país por Andreani o Correo Argentino 😊 El envío corre por cuenta del cliente." };
  }

  // pago mensual o abono
  if (/(pagar|pago|abono|suscripcion|costo mensual|cuota mensual)/.test(n) && /(mensual|por mes|cada mes|abono|suscripcion|todos los meses)/.test(n)) {
    d.ultimoProducto = "costos recurrentes (consulta general)";
    return { msg: "No hay abono obligatorio 😊 La cámara graba en la memoria local y el almacenamiento en la nube, si lo querés, es opcional y tiene su costo aparte." };
  }

  // graba sin internet
  if (/(sin internet|sin conexion|sin wifi|se corta internet|corte de internet|se va la luz|sin luz)/.test(n) && !/precio|cuanto|sale|vale/.test(n)) {
    d.ultimoProducto = "grabación sin internet (consulta general)";
    return { msg: "Sí, puede seguir grabando en la memoria aunque se corte internet 😊 Para verla desde el celular sí necesitás conexión." };
  }

  // necesito dvr o grabador
  if (/(necesito|hace falta|requiere|preciso|va con)/.test(n) && /(dvr|nvr|grabador)/.test(n)) {
    d.ultimoProducto = "requisitos de grabador (consulta general)";
    return { msg: "Las cámaras WiFi Ezviz funcionan solas con la app y la memoria 😊 Las analógicas o PoE sí necesitan grabador." };
  }

  // cuantos dias graba
  if (/(cuantos dias|cuanto tiempo graba|dias de grabacion|capacidad de grabacion|cuanto graba)/.test(n)) {
    d.ultimoProducto = "días de grabación (consulta general)";
    return { msg: "Depende de la memoria, de la resolución y de si graba continuo o solo cuando detecta movimiento 😊 Con el modelo te lo calculo." };
  }

  // me avisa si entra alguien
  if (/(avisa|aviso|notifica|notificacion|alerta|alarma al celular)/.test(n) && /(entra|entran|movimiento|alguien|intruso|persona)/.test(n)) {
    d.ultimoProducto = "detección y notificaciones (consulta general)";
    return { msg: "Sí 😊 Todos los modelos se pueden configurar para que te llegue una notificación a la app cuando detectan movimiento." };
  }

  // no veo las camaras (soporte tecnico)
  if (/(no veo|no se ve|no funciona|no anda|no enciende|no conecta|no graba|dejo de andar|falla)/.test(n) && /camara|camaras|equipo|grabador|dvr|nvr/.test(n)) {
    d.cierrePendiente = true;
    d.cierrePorFallback = true;
    d.ultimaConsulta = userText;
    d.ultimoProducto = "soporte técnico (consulta general)";
    return { msg: "Contame la marca, el modelo y qué te pasa exactamente (no enciende, no se ve la imagen, no conecta) y te oriento 😊 Si preferís, te derivo con el área técnica.\n\n" + CIERRE_PREGUNTA };
  }

  // ya tengo camaras
  if (/ya tengo camaras|tengo camaras instaladas|tengo un sistema de camaras|ya tengo un sistema/.test(n)) {
    d.ultimoProducto = "ampliar sistema existente";
    return { msg: "¿Querés sumar cámaras, mejorar las que ya tenés o resolver algún problema? 😊" };
  }

  // me voy de vacaciones
  if (/vacaciones|me voy de viaje|nos vamos de viaje|viajo|viajamos|me voy unos dias/.test(n) && !/precio|cuanto|sale|vale/.test(n)) {
    d.ultimoProducto = "protección durante vacaciones";
    return { msg: "¡Te podemos ayudar a cuidar la casa y verla desde el celular mientras estás de viaje! 😊 ¿Tenés cámaras instaladas hoy?" };
  }

  if (tieneModelo) return null;

  // cuantas camaras necesito / que camara me conviene
  if (/(cuantas|cantidad de) camaras|que camara me conviene|cual me conviene|me conviene|me recomendas|que me recomendas|recomendame|asesorame|para mi casa|para una casa/.test(n)) {
    d.cierrePendiente = true;
    d.cierrePorFallback = true;
    d.ultimaConsulta = userText;
    d.ultimoProducto = "recomendación según necesidad";
    return { msg: "Para asesorarte bien lo mejor es que hable con un técnico especializado, así no gasta de más ni en vano 😊\n\n" + CIERRE_PREGUNTA };
  }

  // quiero poner camaras
  if (/^\s*(hola[!,.]?\s*)?(quiero|necesito|queria|quisiera|estoy buscando|busco|me gustaria)\b.*\b(poner|colocar|instalar|comprar)\b.*\bcamaras?\b/.test(n) && !/precio|cuanto|sale|vale|costo|modelo/.test(n)) {
    d.ultimoProducto = "necesidad de cámaras (consulta inicial)";
    return { msg: "¡Excelente! ¿Es para una casa, un comercio o una empresa? ¿Cuántos sectores te gustaría proteger?" };
  }

  // necesito una camara
  if (/^\s*(hola[!,.]?\s*)?(quiero|necesito|queria|quisiera|estoy buscando|busco|me gustaria)\b.*\b(camara|camaras)\b/.test(n) && !/precio|cuanto|sale|vale|costo|modelo/.test(n)) {
    d.ultimoProducto = "necesidad de cámara (consulta inicial)";
    return { msg: "¿La necesitás para interior o exterior? Así te recomiendo el modelo adecuado 😊" };
  }

  return null;
}

async function respuestaTecnica(from, userText, data) {
  var tema = temaTecnico(userText);
  if (!tema) return null;
  var catalog = await fetchCatalog();
  if (!catalog) return null;
  var filtrado = filtrarCatalogo(catalog);
  var productos = filtrado.productos || [];
  var p = productoEnContexto(userText, data, productos);
  if (!p) return null;

  var d = data || {};
  var pat = PATRONES_TEMA[tema];
  var feats = String(p.caracteristicas || "").split("\n");
  var lineas = [];
  for (var i = 0; i < feats.length; i++) {
    var l = feats[i].trim();
    if (l && pat.test(l) && lineas.indexOf(l) < 0) lineas.push(l);
  }
  lineas = lineas.slice(0, 4);

  var encabezado = "*" + p.descripcion + "*" + (p.modelo ? " (" + p.modelo + ")" : "");
  var msg;

  if (tema === "noche_color") {
    var conColor = [];
    for (var ci = 0; ci < lineas.length; ci++) {
      if (/color/i.test(lineas[ci])) conColor.push(lineas[ci]);
    }
    var featsNoche = String(p.caracteristicas || "").split("\n").map(function (x) { return x.trim(); }).filter(function (x) { return x && /noche|nocturn|infrarroj/i.test(x); });
    if (conColor.length) {
      msg = encabezado + "\n\nSí, tiene visión nocturna a color 😊\n\n" + conColor.slice(0, 2).map(function (l) { return "• " + l; }).join("\n");
    } else if (featsNoche.length) {
      msg = encabezado + "\n\nNo, este modelo no tiene visión a color de noche. Su ficha dice:\n\n" + featsNoche.slice(0, 2).map(function (l) { return "• " + l; }).join("\n");
    } else {
      msg = encabezado + "\n\nEn la ficha de este modelo no figura ese dato. Dejame confirmarlo con el equipo y te escriben enseguida 😊";
      d.pidioDatoNoDisponible = true;
    }
    msg += "\n\n¿Querés que te muestre algún modelo con visión a color?";
    d.ultimoProducto = p.descripcion;
    d.ultimoPrecio = money(p.precio) || d.ultimoPrecio || "";
    userStates.set(from, { state: "CONV", data: d });
    return { msg: msg };
  }

  if (tema === "conexion" && !lineas.length) {
    var txtProd = normTxt((p.descripcion || "") + " " + (p.modelo || "") + " " + (p.caracteristicas || ""));
    var lineaConexion = "";
    if (/bateria/.test(txtProd)) lineaConexion = "Funciona por *WiFi y a batería*: no necesita cables, solo se recarga cada tanto 😊";
    else if (/wifi|inalambric/.test(txtProd)) lineaConexion = "Funciona por *WiFi*: solo necesita un enchufe para la alimentación, no lleva cable de red 😊";
    else lineaConexion = "Es un modelo *cableado* (va con cable, PoE o analógico), no es WiFi. Si buscás WiFi, la línea Ezviz funciona por WiFi y solo necesita un enchufe 😊";
    msg = encabezado + "\n\n" + lineaConexion + "\n\n¿Querés que te pase el precio o te muestro otro modelo?";
    d.ultimoProducto = p.descripcion;
    d.ultimoPrecio = money(p.precio) || d.ultimoPrecio || "";
    userStates.set(from, { state: "CONV", data: d });
    return { msg: msg };
  }
  if (lineas.length) {
    msg = encabezado + "\n\n" + lineas.map(function (l) { return "• " + l; }).join("\n");
    msg += "\n\n¿Querés que te pase el precio o te muestro otro modelo?";
  } else {
    msg = encabezado + "\n\nEn la ficha de este modelo no figura ese dato. Dejame confirmarlo con el equipo y te escriben enseguida 😊";
    d.pidioDatoNoDisponible = true;
  }
  d.ultimoProducto = p.descripcion;
  d.ultimoPrecio = money(p.precio) || d.ultimoPrecio || "";
  userStates.set(from, { state: "CONV", data: d });
  return { msg: msg };
}

function productReply(p) {
  var msg = "*" + p.descripcion + "*";
  if (p.modelo) msg += " (" + p.modelo + ")";
  msg += " 🛒\n\n";
  var precio = money(p.precio);
  if (precio) msg += "💰 Precio: *" + precio + "*\n";
  else msg += "💰 Precio: te lo confirma el equipo\n";
  msg += "📦 " + stockLabel(p) + "\n";
  var feats = (p.caracteristicas || "").split("\n").filter(function (l) { return l.trim().length > 0; }).slice(0, 3);
  if (feats.length) msg += "\n" + feats.map(function (l) { return "• " + l.trim(); }).join("\n") + "\n";
  msg += "\nEl envio corre por cuenta del cliente (Andreani, Correo Argentino o moto privada). Queres que te pase mas info o te contacto con el equipo?";
  return msg;
}

function promoReply(pr, productos) {
  var byId = {};
  for (var i = 0; i < productos.length; i++) byId[productos[i].id] = productos[i];
  var p1 = byId[pr.producto_1_id];
  var p2 = byId[pr.producto_2_id];
  var msg = "*" + pr.titulo + "* 🎁\n\n";
  msg += "• " + pr.producto_1_descripcion + "\n";
  msg += "• " + pr.producto_2_descripcion + "\n\n";
  var promo = money(pr.precio_promo);
  if (promo) msg += "💰 Precio del combo: *" + promo + "*\n";
  if (pr.descuento_pct) msg += "🏷️ " + pr.descuento_pct + "% de descuento sobre la suma de ambos\n";
  var stock1 = p1 ? stockLabel(p1).toLowerCase() : "a confirmar";
  var stock2 = p2 ? stockLabel(p2).toLowerCase() : "a confirmar";
  msg += "📦 " + (p1 ? p1.descripcion : pr.producto_1_descripcion) + ": " + stock1 + "\n";
  msg += "📦 " + (p2 ? p2.descripcion : pr.producto_2_descripcion) + ": " + stock2 + "\n";
  msg += "\nEl envio corre por cuenta del cliente (Andreani, Correo Argentino o moto privada). Queres que te pase mas info o te contacto con el equipo?";
  return msg;
}

var MARCAS_HABILITADAS = ["soul", "ezviz", "hikvision"];

function marcaHabilitada(p) {
  var m = normTxt((p && p.marca) || "");
  for (var i = 0; i < MARCAS_HABILITADAS.length; i++) {
    if (m.indexOf(MARCAS_HABILITADAS[i]) >= 0) return true;
  }
  return false;
}

function esConsultaMarcaDahua(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  if (n.indexOf("dahua") < 0) return false;
  var patrones = ["trabajan con", "trabajan dahua", "tienen dahua", "manejan dahua", "hacen dahua", "son distribuidores", "venden dahua", "comercializan"];
  for (var i = 0; i < patrones.length; i++) {
    if (n.indexOf(patrones[i]) >= 0) return true;
  }
  return false;
}

function esConsultaZonaInterior(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  var zona = n.indexOf("interior") >= 0 || n.indexOf("zona") >= 0 || n.indexOf("cobertura") >= 0 || n.indexOf("provincia") >= 0 || n.indexOf("otra ciudad") >= 0;
  var accion = n.indexOf("instala") >= 0 || n.indexOf("trabajan") >= 0 || n.indexOf("llegan") >= 0 || n.indexOf("cubren") >= 0 || n.indexOf("hacen") >= 0 || n.indexOf("viajan") >= 0;
  return zona && accion;
}

function esConsultaUbicacion(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  var patrones = ["de donde son", "donde son", "donde estan", "donde quedan", "donde se ubican", "ubicacion", "de que zona", "que zona", "donde tienen el local", "son de capital", "son de buenos aires"];
  for (var i = 0; i < patrones.length; i++) { if (n.indexOf(patrones[i]) >= 0) return true; }
  return false;
}

function esPidePersonaPorNombre(t) {
  var n = normTxt(t || "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  if (!n) return false;
  var nombres = ["gabi", "gabriela", "gabriel", "agustin", "karen"];
  var tiene = false;
  for (var i = 0; i < nombres.length; i++) { if (n.indexOf(nombres[i]) >= 0) { tiene = true; break; } }
  if (!tiene) return false;
  return n.length <= 30 || n.indexOf("hablar") >= 0 || n.indexOf("pasame") >= 0 || n.indexOf("me atendio") >= 0 || n.indexOf("quiero") >= 0 || n.indexOf("hola") >= 0;
}

function esConsultaPlazoEntrega(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  if (!pareceConsultaCorta(t)) return false;
  var cuando = n.indexOf("cuando") >= 0 || n.indexOf("cuanto tarda") >= 0 || n.indexOf("cuanto demora") >= 0 || n.indexOf("cuanto demoran") >= 0 || n.indexOf("tarda mucho") >= 0 || n.indexOf("tardan") >= 0 || n.indexOf("demora") >= 0 || n.indexOf("demoran") >= 0 || n.indexOf("en cuanto tiempo") >= 0 || n.indexOf("tiempo de entrega") >= 0 || n.indexOf("plazo") >= 0 || n.indexOf("despachan") >= 0 || n.indexOf("rapido") >= 0 || n.indexOf("rapida") >= 0 || n.indexOf("cuantos dias") >= 0 || n.indexOf("cuanto es el plazo") >= 0;
  var llega = n.indexOf("llega") >= 0 || n.indexOf("llegaria") >= 0 || n.indexOf("recibo") >= 0 || n.indexOf("envio") >= 0 || n.indexOf("envian") >= 0 || n.indexOf("enviar") >= 0 || n.indexOf("envias") >= 0 || n.indexOf("envia") >= 0 || n.indexOf("mandan") >= 0 || n.indexOf("mandas") >= 0 || n.indexOf("manda") >= 0 || n.indexOf("entrega") >= 0 || n.indexOf("despachan") >= 0 || n.indexOf("tarda") >= 0 || n.indexOf("demora") >= 0 || n.indexOf("lo tengo") >= 0 || n.indexOf("lo tendria") >= 0 || n.indexOf("recibir") >= 0;
  var fecha = n.indexOf("antes del 24") >= 0 || n.indexOf("para el 24") >= 0 || n.indexOf("para el 25") >= 0 || n.indexOf("antes de navidad") >= 0 || n.indexOf("para navidad") >= 0 || n.indexOf("para las fiestas") >= 0 || n.indexOf("a tiempo") >= 0;
  var inmediato = n.indexOf("hoy") >= 0 || n.indexOf("manana") >= 0 || n.indexOf("esta semana") >= 0;
  if (cuando && llega) return true;
  if (llega && fecha) return true;
  if (llega && inmediato) return true;
  if (fecha && n.indexOf("necesito") >= 0) return true;
  var sale = n.indexOf("sale hoy") >= 0 || n.indexOf("sale manana") >= 0 || n.indexOf("sale esta semana") >= 0 || n.indexOf("sale el mismo dia") >= 0 || n.indexOf("sale la semana") >= 0 || n.indexOf("me lo das hoy") >= 0 || n.indexOf("me lo traes hoy") >= 0;
  if (sale) return true;
  return false;
}

function esConsultaDebito(t) {
  var n = normTxt(t || "");
  var patrones = ["debito", "tarjeta de debito", "credito", "con credito", "pagar con tarjeta", "pago con tarjeta", "aceptan tarjeta", "aceptan tarjetas", "metodo de pago", "metodos de pago", "medios de pago", "se puede pagar con tarjeta", "puedo pagar con tarjeta", "tarjetas"];
  for (var i = 0; i < patrones.length; i++) { if (n.indexOf(patrones[i]) >= 0) return true; }
  return false;
}

function esConsultaOriginales(t) {
  var n = normTxt(t || "");
  return n.indexOf("original") >= 0 || n.indexOf("originales") >= 0 || n.indexOf("trucho") >= 0 || n.indexOf("replica") >= 0 || n.indexOf("son de marca") >= 0;
}

function esConsultaCatalogo(t) {
  var n = normTxt(t || "");
  return n.indexOf("catalogo") >= 0 || n.indexOf("me pasas los productos") >= 0 || n.indexOf("lista de productos") >= 0 || n.indexOf("que productos tienen") >= 0 || n.indexOf("que tienen para vender") >= 0;
}

function esConsultaMasEconomico(t) {
  var n = normTxt(t || "");
  var patrones = ["mas economico", "mas economicos", "mas economica", "mas economicas", "algo economico", "algo economicos", "algo economica", "algo economicas", "algo barato", "algo barata", "algo mas barato", "algo mas barata", "mas barato", "mas barata", "mas baratos", "mas baratas", "opcion economica", "opciones economicas", "no tengo mucho presupuesto", "presupuesto ajustado", "algo mas accesible", "mas accesible"];
  var barato = false;
  for (var i = 0; i < patrones.length; i++) { if (n.indexOf(patrones[i]) >= 0) { barato = true; break; } }
  return barato;
}

function esConsultaRecomendacion(t) {
  var n = normTxt(t || "");
  var pide = n.indexOf("me recomendas") >= 0 || n.indexOf("me recomiendas") >= 0 || n.indexOf("que me conviene") >= 0 || n.indexOf("cual me conviene") >= 0 || n.indexOf("asesorame") >= 0 || n.indexOf("que me sugeris") >= 0 || n.indexOf("que me aconsejas") >= 0;
  return pide;
}

function esConsultaAppCelular(t) {
  var n = normTxt(t || "");
  var celular = n.indexOf("celular") >= 0 || n.indexOf("telefono") >= 0 || n.indexOf("app") >= 0 || n.indexOf("aplicacion") >= 0 || n.indexOf("remoto") >= 0;
  var ver = n.indexOf("se ve") >= 0 || n.indexOf("puedo ver") >= 0 || n.indexOf("ver desde") >= 0 || n.indexOf("controlar") >= 0 || n.indexOf("mirar") >= 0 || n.indexOf("acceder") >= 0;
  return celular && ver;
}

function esConsultaMantenimiento(t) {
  var n = normTxt(t || "");
  return n.indexOf("mantenimiento") >= 0 || n.indexOf("service") >= 0 || n.indexOf("servicio tecnico") >= 0 || n.indexOf("reparan") >= 0 || n.indexOf("arreglan") >= 0;
}

function esConsultaHorario(t) {
  var n = normTxt(t || "");
  var dia = n.indexOf("sabado") >= 0 || n.indexOf("sabados") >= 0 || n.indexOf("domingo") >= 0 || n.indexOf("domingos") >= 0 || n.indexOf("horario") >= 0 || n.indexOf("a que hora") >= 0 || n.indexOf("abren") >= 0 || n.indexOf("atienden") >= 0 || n.indexOf("estan abiertos") >= 0;
  return dia;
}

function esConsultaStockGenerica(t) {
  var n = normTxt(t || "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  if (!n || n.length > 40) return false;
  var patrones = ["hay stock", "tenes stock", "tienen stock", "tiene stock", "hay disponibilidad", "tenes disponibilidad", "tienen disponibilidad", "esta disponible", "sigue disponible", "hay algo disponible", "que stock tienen", "que stock tenes"];
  for (var i = 0; i < patrones.length; i++) { if (n.indexOf(patrones[i]) >= 0) return true; }
  return false;
}

function categoriaProducto(txt) {
  var n = normTxt(txt || "");
  if (!n) return "";
  if (n.indexOf("smart watch") >= 0 || n.indexOf("smartwatch") >= 0 || n.indexOf("reloj") >= 0) return "reloj";
  if (n.indexOf("dvr") >= 0 || n.indexOf("nvr") >= 0 || n.indexOf("grabador") >= 0) return "grabador";
  if (n.indexOf("camara") >= 0 || n.indexOf("domo") >= 0 || n.indexOf("bullet") >= 0 || n.indexOf("babycam") >= 0 || n.indexOf("cam ") >= 0) return "camara";
  if (n.indexOf("auricular") >= 0) return "auricular";
  if (n.indexOf("aro led") >= 0 || n.indexOf("ring led") >= 0) return "aro";
  if (n.indexOf("router") >= 0 || n.indexOf("punto de acceso") >= 0 || n.indexOf("switch") >= 0) return "red";
  if (n.indexOf("control de acceso") >= 0 || n.indexOf("cerradura") >= 0) return "acceso";
  if (n.indexOf("alarma") >= 0 || n.indexOf("sensor") >= 0 || n.indexOf("sirena") >= 0) return "alarma";
  return "";
}

function etiquetaCategoria(cat) {
  if (cat === "reloj") return "relojes";
  if (cat === "camara") return "camaras";
  if (cat === "grabador") return "grabadores";
  if (cat === "auricular") return "auriculares";
  if (cat === "aro") return "aros LED";
  if (cat === "red") return "equipos de red";
  if (cat === "acceso") return "control de acceso";
  if (cat === "alarma") return "alarmas y sensores";
  return "opciones";
}

async function respuestaMasEconomico(from, userText, data) {
  try {
    var catalog = await fetchCatalog();
    if (!catalog) return null;
    var filtrado = filtrarCatalogo(catalog);
    var productos = filtrado.productos || [];
    var linkTienda = "\n\n🛍️ Si queres comparar vos, todo el catalogo esta en: " + TIENDA_URL;

    var cat = categoriaProducto(userText) || categoriaProducto(data.ultimoProducto || "");
    if (!cat) {
      return { msg: "Para buscarte algo mas economico decime que producto tenes en mente: un *reloj*, una *camara* o un *grabador (DVR)* 😊" + linkTienda };
    }

    var nombreActual = normTxt(data.ultimoProducto || "");
    var precioActual = parseInt(String(data.ultimoPrecio || "").replace(/[^0-9]/g, ""), 10) || 0;

    var mismo = productos.filter(function (p) {
      if (!p.precio) return false;
      if (categoriaProducto(p.descripcion) !== cat) return false;
      if (nombreActual && normTxt(p.descripcion) === nombreActual) return false;
      return true;
    });
    mismo.sort(function (a, b) { return a.precio - b.precio; });

    // si sabemos que estaba mirando algo, solo opciones mas baratas que eso
    var masBaratas = mismo;
    if (precioActual > 0) {
      masBaratas = mismo.filter(function (p) { return p.precio < precioActual; });
    }
    var lista = (masBaratas.length ? masBaratas : mismo).slice(0, 3);
    var etiqueta = etiquetaCategoria(cat);

    if (!lista.length) {
      return { msg: "No tengo " + etiqueta + " mas economicos para mostrarte ahora 😊" + linkTienda };
    }

    recordarOpciones(from, lista.map(function (p) { return { tipo: "producto", id: p.id, titulo: p.descripcion }; }));
    var lineas = lista.map(function (p, i) {
      return (i + 1) + ") *" + p.descripcion + "*" + (p.modelo ? " (" + p.modelo + ")" : "") + " - " + money(p.precio);
    }).join("\n");

    var msg = "Estas son las opciones mas economicas en " + etiqueta + " que tengo 😊\n\n" + lineas;
    msg += "\n\nDecime el *numero* de la que te interesa y te paso el detalle completo.";
    msg += linkTienda;
    return { msg: msg };
  } catch (e) {
    console.error("masEconomico:", e.message);
    return null;
  }
}

function esConsultaComboPropio(t) {
  var n = normTxt(t || "");
  var patrones = ["armar el combo yo", "armo el combo", "armar mi combo", "combo a medida", "combo personalizado", "puedo elegir los productos", "elegir yo los productos", "armar un combo", "armo un combo", "hacer un combo", "quiero un combo", "puedo armar un combo", "hacer mi propio combo", "combinar productos", "combo propio"];
  for (var i = 0; i < patrones.length; i++) { if (n.indexOf(patrones[i]) >= 0) return true; }
  return false;
}

// precio de la instalacion: se toma de los servicios de ADM
// ("Instalación y configuración - 01 cámara analógicas y/o IP-WiFi", 02, 03, 04)
var instalacionCache = { at: 0, mapa: null };

async function preciosInstalacion() {
  var ahora = Date.now();
  if (instalacionCache.mapa && (ahora - instalacionCache.at) < 10 * 60000) return instalacionCache.mapa;
  var rows = await restListAll("ItemBase", 200);
  var mapa = {};
  (rows || []).forEach(function (it) {
    if (String(it.tipo || "") !== "servicio") return;
    var d = normTxt(it.descripcion || "");
    if (d.indexOf("instalacion y configuracion") < 0) return;
    var m = d.match(/- *0?([1-9]) /);
    if (!m) return;
    var precio = publicPrice(it);
    if (precio) mapa[parseInt(m[1], 10)] = precio;
  });
  instalacionCache = { at: ahora, mapa: mapa };
  return mapa;
}

function cantidadCamaras(t) {
  var n = normTxt(t || "");
  var m = n.match(/(\d{1,2})\s*(camaras?|equipos?|puntos?|canales?)/);
  if (m) return parseInt(m[1], 10);
  var palabras = { una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
  var mp = n.match(/\b(una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(camaras?)\b/);
  if (mp) return palabras[mp[1]];
  var solo = n.replace(/[^0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (solo.length === 1 && /^\d{1,2}$/.test(solo[0])) return parseInt(solo[0], 10);
  return 0;
}

async function respuestaInstalacion(from, userText, data) {
  var d = data || {};
  var n = normTxt(userText || "");
  var hablaInstalacion = /instalacion|instalaciones|instalar|colocar|colocacion|mano de obra/.test(n);
  var preguntaPrecio = /precio|precios|cuesta|cuanto|valor|vale|sale|costo|presupuesto|tarifa/.test(n);
  var cant = cantidadCamaras(userText);
  var esperando = !!d.esperandoCamaras;

  if (!hablaInstalacion && !esperando) return null;
  if (!esperando && !preguntaPrecio && !(hablaInstalacion && cant > 0)) return null;

  var mapa = await preciosInstalacion();
  d.esperandoCamaras = false;

  if (!cant) {
    d.esperandoCamaras = true;
    d.ultimoProducto = "instalación y configuración (consulta de precio)";
    return { msg: "El valor depende de la cantidad de cámaras, y la locación donde se realice la instalación puede sumar viáticos. ¿Cuántas cámaras pensás instalar? 😊" };
  }

  if (cant >= 1 && cant <= 4 && mapa[cant]) {
    var precio = money(mapa[cant]);
    d.ultimoProducto = "instalación y configuración - " + cant + " cámara" + (cant === 1 ? "" : "s");
    d.ultimoPrecio = precio || "";
    d.cierrePendiente = true;
    d.cierrePorFallback = true;
    return { msg: "La *instalación y configuración de " + cant + " cámara" + (cant === 1 ? "" : "s") + "* analógicas y/o IP-WiFi sale *" + precio + "* 😊\n\nSi la locación queda lejos puede sumar viáticos.\n\n" + CIERRE_PREGUNTA };
  }

  // 5 o mas camaras: lo coordina el equipo
  d.ultimoProducto = "instalación y configuración - " + cant + " cámaras (más de 4)";
  await notificarEquipo(from, 'Pidió precio de instalación para ' + cant + ' cámaras (más de 4)', d.ultimoProducto, false);
  return { msg: "Para instalaciones de " + cant + " cámaras lo coordinamos con el equipo 😊 Ya les pasé tu consulta y te escriben enseguida, en horario de atención de lunes a viernes de 9 a 18 y sábados de 9 a 13." };
}

// piden el catalogo de camaras Ezviz en PDF (el mismo del flujo de cliente particular)
function pideCatalogoEzvizPdf(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  if (/ezviz/.test(n) && /catalogo|pdf|folleto|lista/.test(n)) return true;
  if (/pdf/.test(n) && /catalogo|lista|folleto|camaras?/.test(n)) return true;
  return false;
}

// "quiero ver las camaras que tienen": lista numerada de camaras + tienda
function esConsultaListaCamaras(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  if (!/camaras|camara/.test(n)) return false;
  if (/[0-9]/.test(n)) return false; // si nombra un modelo lo resuelve el flujo de producto
  return /ver|mostrar|mostrame|listado|lista|cuales|que tienen|que manejan|tienen|tenes|opciones|modelos|disponibles/.test(n);
}

function esCamaraDelCatalogo(p) {
  var txt = normTxt((p.descripcion || "") + " " + (p.modelo || ""));
  if (/nvr|dvr|grabador|memoria|micro ?sd|soporte|fuente|cable|adaptador|kit alarma|sirena|sensor|cerradura|portero|mirilla|boton/.test(txt)) return false;
  return /camara|domo|bullet|babycam|ip\/wifi/.test(txt);
}

async function respuestaListaCamaras(from, data) {
  var catalog = await fetchCatalog();
  if (!catalog) return null;
  var filtrado = filtrarCatalogo(catalog);
  var camaras = (filtrado.productos || []).filter(esCamaraDelCatalogo).filter(function (p) { return p.precio; });
  if (!camaras.length) return null;
  camaras.sort(function (a, b) { return (a.precio || 0) - (b.precio || 0); });
  var visibles = camaras.slice(0, 6);
  var d = data || {};
  d.ultimoProducto = "cámaras (listado)";
  userStates.set(from, { state: "CONV", data: d });
  var lineas = visibles.map(function (p, i) {
    var pr = money(p.precio);
    return (i + 1) + ") *" + (p.descripcion || "") + "*" + (pr ? " - " + pr : "");
  }).join("\n");
  recordarOpciones(from, visibles.map(function (p) { return { tipo: "producto", id: p.id, titulo: p.descripcion }; }));
  var msg = "Estas son algunas de nuestras cámaras 📷\n\n" + lineas;
  msg += "\n\nDecime el *número* del que quieras ver el detalle completo.";
  if (camaras.length > visibles.length) msg += "\n\nTenemos " + camaras.length + " modelos en total.";
  msg += "\n\n🛒 Y podés ver todos los modelos y productos acá: " + TIENDA_URL;
  return { msg: msg };
}

function esConsultaInstalacion(t) {
  var n = normTxt(t || "");
  var instala = n.indexOf("instala") >= 0 || n.indexOf("instalacion") >= 0 || n.indexOf("instalan") >= 0 || n.indexOf("montaje") >= 0;
  return instala;
}

function esEfectivoEnLocal(t) {
  var n = normTxt(t || "");
  var efectivo = n.indexOf("efectivo") >= 0 || n.indexOf("billetes") >= 0 || n.indexOf("en mano") >= 0;
  var local = n.indexOf("local") >= 0 || n.indexOf("pasar") >= 0 || n.indexOf("ir") >= 0;
  return efectivo && local;
}

async function respuestaComboPropio(from, userText, data, soloSiArma) {
  try {
    var catalog = await fetchCatalog();
    if (!catalog) return null;
    var filtrado = filtrarCatalogo(catalog);
    var productos = filtrado.productos || [];

    // se quita la frase de "armar combo" para quedarse con los productos nombrados
    var limpio = normTxt(userText)
      .replace(/quiero|quisiera|queria|puedo|podria|me gustaria|armar|armo|armamos|hacer|hacemos|un combo|combo|con|por favor|personalizado|a medida|mi propio|propio/g, " ");
    var partes = limpio.split(/\s+y\s+|\s*\+\s*|\s*,\s+|\s+mas\s+/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length >= 3; });

    var elegidos = [];
    for (var i = 0; i < partes.length; i++) {
      var tArr = toks(partes[i]);
      if (!tArr.length) continue;
      var mejor = null, mejorScore = 0;
      for (var j = 0; j < productos.length; j++) {
        var sc = scoreProduct(productos[j], tArr, partes[i]);
        if (sc > mejorScore) { mejorScore = sc; mejor = productos[j]; }
      }
      var repetido = false;
      for (var q = 0; q < elegidos.length; q++) { if (String(elegidos[q].id) === String(mejor && mejor.id)) repetido = true; }
      if (mejor && mejorScore >= 25 && !repetido) elegidos.push(mejor);
    }

    if (elegidos.length >= 2) {
      var marcaBase = normTxt(elegidos[0].marca || "");
      var mismaMarca = true;
      for (var mi2 = 1; mi2 < elegidos.length; mi2++) {
        if (normTxt(elegidos[mi2].marca || "") !== marcaBase) mismaMarca = false;
      }
      if (elegidos.length === 2 && mismaMarca) {
      // si esos mismos productos ya estan publicados como combo, se muestra ese combo
      var ids = elegidos.map(function (x) { return String(x.id); }).sort().join("|");
      var promos = filtrado.promos || [];
      for (var pi = 0; pi < promos.length; pi++) {
        var par = [String(promos[pi].producto_1_id || ""), String(promos[pi].producto_2_id || "")].sort().join("|");
        if (par === ids) {
          var det = promoReply(promos[pi], productos);
          recordarOpciones(from, [{ tipo: "combo", id: promos[pi].id, titulo: promos[pi].titulo }]);
          return { msg: "Ese combo ya lo tenemos publicado, así no tenés que armarlo 😊\n\n" + det, productosCombo: elegidos, total: promos[pi].precio_promo };
        }
      }

      var suma = 0, lineas = [], completo = true;
      for (var k = 0; k < elegidos.length; k++) {
        var pr = elegidos[k];
        if (!pr.precio) { completo = false; break; }
        suma += pr.precio;
        lineas.push("• *" + pr.descripcion + "*" + (pr.modelo ? " (" + pr.modelo + ")" : "") + " - " + money(pr.precio));
      }
      if (completo && lineas.length) {
        var total = suma * 0.9;
        var msg = "¡Sí! Con esos productos armamos el combo 😊\n\n" + lineas.join("\n");
        msg += "\n\nSuma de lista: " + money(suma);
        msg += "\n🏷️ 10% de descuento, el mismo que tienen los combos publicados";
        msg += "\n💰 Total del combo: *" + money(total) + "*";
        msg += "\n\n¿Querés que lo cerremos? Podés hacerlo en la tienda online o con una persona del equipo 😊";
        recordarOpciones(from, elegidos.map(function (pr) { return { tipo: "producto", id: pr.id, titulo: pr.descripcion }; }));
        return { msg: msg, productosCombo: elegidos, total: total, suma: suma };
      }
      }

      // tres o mas productos, o marcas distintas: se pasa el detalle con precios, sin descuento
      var sumaQ = 0, lineasQ = [], completoQ = true;
      for (var kq = 0; kq < elegidos.length; kq++) {
        var prq = elegidos[kq];
        if (!prq.precio) { completoQ = false; break; }
        sumaQ += prq.precio;
        lineasQ.push("• *" + prq.descripcion + "*" + (prq.modelo ? " (" + prq.modelo + ")" : "") + " - " + money(prq.precio));
      }
      if (completoQ && lineasQ.length) {
        var msgQ = "Te paso el detalle de los productos que nombraste 😊\n\n" + lineasQ.join("\n");
        msgQ += "\n\nTotal de lista: *" + money(sumaQ) + "*";
        msgQ += "\n\nEl *10% de descuento* es el de los combos: aplica a dos productos de la misma marca. Decime cuáles dos querés combinar y te paso ese total.";
        msgQ += "\n\nSi preferís, te contacta alguien del equipo para armarlo 😊";
        recordarOpciones(from, elegidos.map(function (pr) { return { tipo: "producto", id: pr.id, titulo: pr.descripcion }; }));
        return { msg: msgQ, productosCombo: elegidos, total: sumaQ };
      }
    }

    if (soloSiArma) return null;
    return { msg: "¡Sí! Podés armar tu combo con dos o más productos de una misma marca 😊 Se calcula igual que los combos publicados: sumamos el precio de lista de cada producto y aplicamos el *10% de descuento*.\n\nDecime qué productos querés (marca y modelo) y te paso el total.\n\n🛍️ También podés verlos en la tienda: " + TIENDA_URL };
  } catch (e) {
    console.error("comboPropio:", e.message);
    return null;
  }
}

function esConsultaCuotas(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  var patrones = ["cuota", "cuotas", "financiar", "financiacion", "financiado", "tarjeta de credito", "tarjetas de credito", "se puede pagar en partes", "pago en partes"];
  for (var i = 0; i < patrones.length; i++) {
    if (n.indexOf(patrones[i]) >= 0) return true;
  }
  return false;
}

function esConsultaLocal(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  var lugar = n.indexOf("local") >= 0 || n.indexOf("showroom") >= 0 || n.indexOf("tienda fisica") >= 0 || n.indexOf("direccion") >= 0 || n.indexOf("donde estan") >= 0 || n.indexOf("donde quedan") >= 0;
  var ver = n.indexOf("ver") >= 0 || n.indexOf("ir") >= 0 || n.indexOf("pasar") >= 0 || n.indexOf("visitar") >= 0 || n.indexOf("conocer") >= 0 || n.indexOf("retirar") >= 0 || n.indexOf("tienen") >= 0 || n.indexOf("hay") >= 0;
  return lugar && ver;
}

function esConsultaGarantia(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  var patrones = ["garantia", "garantias", "tiene garantia", "dan garantia", "cubre la garantia", "con garantia"];
  for (var i = 0; i < patrones.length; i++) {
    if (n.indexOf(patrones[i]) >= 0) return true;
  }
  return false;
}

function esPideRepresentante(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  var patrones = ["representante", "asesor", "una persona", "hablar con alguien", "hablar con una persona", "me pasas con", "pasame con", "atencion humana", "un humano", "alguien del equipo", "hablar con el equipo", "que me llame", "contactame", "contactenme", "contactarme", "me contactan", "me pueden contactar", "llamenme", "me llaman", "comunicarme con"];
  for (var i = 0; i < patrones.length; i++) {
    if (n.indexOf(patrones[i]) >= 0) return true;
  }
  return false;
}

function esNegociacionPrecio(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  var patrones = ["descuento", "descuentito", "rebaja", "me lo dejas", "me lo dejarias", "negociar", "bajame", "ultimo precio", "precio final", "sin factura", "hacer un precio", "mejor precio", "me haces precio", "me harias precio", "haces precio", "hace precio", "haces un precio", "haceme precio", "hacerme precio", "precio especial", "precio por cantidad", "por cantidad", "bajas el precio", "bajar el precio", "me bajas", "si llevo dos", "si llevo 2", "si compro dos", "si llevo mas"];
  for (var i = 0; i < patrones.length; i++) {
    if (n.indexOf(patrones[i]) >= 0) return true;
  }
  return false;
}

function expandirSinonimos(t) {
  var n = normTxt(t || "");
  if (!n) return "";
  var mapa = {
    "reloj": "smart watch",
    "relojes": "smart watch",
    "relojito": "smart watch",
    "smartwatch": "smart watch",
    "smartwatches": "smart watch",
    "banda": "smart watch",
    "auriculares": "auricular",
    "airpods": "auricular",
    "audifonos": "auricular",
    "cams": "camara",
    "camaras": "camara",
    "celulares": "celular",
    "cargadores": "cargador",
    "routers": "router",
    "cerraduras": "cerradura",
    "alarmas": "alarma",
    "aritos": "aro led",
    "colorvu": "color vu",
    "color vu": "colorvu"
  };
  n = n.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  var partes = n.split(/\s+/);
  var salida = [];
  for (var i = 0; i < partes.length; i++) {
    var w = partes[i];
    salida.push(w);
    if (mapa[w] && mapa[w] !== w) salida.push(mapa[w]);
  }
  return salida.join(" ");
}

function filtrarCatalogo(catalog) {
  var productos = (catalog.productos || []).filter(marcaHabilitada);
  var idsOk = {};
  for (var i = 0; i < productos.length; i++) idsOk[String(productos[i].id)] = true;
  var promos = (catalog.promos || []).filter(function (pr) {
    var refs = [pr.producto_1, pr.producto_2, pr.producto_1_id, pr.producto_2_id];
    var vistos = 0, ok = 0;
    for (var j = 0; j < refs.length; j++) {
      if (refs[j] === undefined || refs[j] === null || refs[j] === "") continue;
      vistos++;
      if (idsOk[String(refs[j])]) ok++;
    }
    if (!vistos) return true;
    return ok > 0 && ok === vistos;
  });
  return { productos: productos, promos: promos };
}

async function handleConversational(from, userText, data) {
  if (!rateAllowed(from)) {
    await avisarLimite(from, userText);
    return { msg: RATE_LIMIT_MSG };
  }
  if (isBlocked(userText)) {
    return { msg: BLOCKED_REPLY };
  }

  // respuesta al ofrecimiento de derivacion
  if (data.handoffOffered) {
    var r = normTxt(userText).trim();
    if (/^(a|si|sí|dale|ok|oka|de una|quiero|por favor|si por favor|si gracias)$/.test(r)) {
      var detalleHandoff = 'Eligio: "Que lo contacte una persona del equipo"';
      if (data.ultimaConsulta) detalleHandoff += ' | Venia consultando: "' + String(data.ultimaConsulta).slice(0, 200) + '"';
      await notificarEquipo(from, detalleHandoff, data.ultimoProducto ? data.ultimoProducto + (data.ultimoPrecio ? ' (' + data.ultimoPrecio + ')' : '') : '', false);
      userStates.set(from, { state: "END_NO_THANKS", data: { avisoConsultaEnviado: true } });
      return { msg: HANDOFF_DONE };
    }
    if (/^(b|no|no gracias|nop|nope)$/.test(r)) {
      userStates.set(from, { state: "END_NO_THANKS", data: {} });
      return { msg: NO_THANKS_CLOSE };
    }
    data.handoffOffered = false;
  }

  // consultas de facturacion: se responden con los tipos de factura
  if (esConsultaFactura(userText)) {
    data.noMatch = 0;
    userStates.set(from, { state: "CONV", data: data });
    return { msg: 'Si, hacemos factura *A* y *B* 😊\n\nSi necesitas un tipo en particular para tu compra, avisame y lo coordinamos con el equipo.' };
  }

  // intencion fuerte de compra: se deriva al equipo con el producto
  if (esIntencionCompra(userText)) {
    await notificarEquipo(from, userText, data.ultimoProducto ? data.ultimoProducto + (data.ultimoPrecio ? ' (' + data.ultimoPrecio + ')' : '') : '', true);
    var cierre = '¡Genial! 🎉 Podes finalizar la compra';
    if (data.ultimoProducto) cierre += ' del *' + data.ultimoProducto + '*' + (data.ultimoPrecio ? ' (' + data.ultimoPrecio + ')' : '');
    cierre += ' de dos formas:\n\n🛒 *Por la tienda online* (la terminás vos en el momento):\n' + TIENDA_COMBOS + '\n\n💬 *Con una persona del equipo* por WhatsApp, y pagás con *Mercado Pago*. Si preferís esta opción, te escribimos a este mismo número en horario de atención (lunes a viernes de 9 a 18 y sábados de 9 a 13).';
    data.handoffOffered = false;
    userStates.set(from, { state: "END_NO_THANKS", data: { avisoConsultaEnviado: true } });
    return { msg: cierre };
  }

  // ubicacion de la empresa (respuesta validada)
  if (esConsultaUbicacion(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "ubicacion (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Estamos en zona norte: Florida, Vicente López 😊" };
  }

  // piden a alguien del equipo por su nombre (respuesta validada)
  if (esPidePersonaPorNombre(userText)) {
    data.noMatch = 0;
    data.cierrePendiente = true;
    data.cierrePorFallback = false;
    data.ultimaConsulta = userText;
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "¿Querés que te derive con alguien del staff?\n\n1) Hablar con alguien del staff\n2) Finalizar la conversación" };
  }

  // plazo de entrega (respuesta validada)
  if (esConsultaPlazoEntrega(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "plazo de entrega (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Despachamos en el día o al siguiente, una vez concretada la compra. Después puede demorar uno o dos días más, eso depende de la empresa que elijas: Andreani o Correo Argentino. En moto privada llega el mismo día 😊" };
  }

  // pago con debito (respuesta validada)
  if (esConsultaDebito(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "medios de pago: debito (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Aceptamos todos los medios de pago 😊 Podés hacerlo por nuestra Tienda Nube con cualquier tarjeta de crédito o débito, o de forma privada con nosotros por Mercado Pago." };
  }

  // productos originales (respuesta validada)
  if (esConsultaOriginales(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "originalidad de los productos (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Todos los productos que ofrecemos y vendemos son de marcas originales: *Soul*, *Ezviz* y *Hikvision* 😊" };
  }

  // catalogo completo (respuesta validada)
  if (esConsultaCatalogo(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "catalogo (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Te paso el link de nuestra Tienda Nube: " + TIENDA_URL + "/productos\n\nAhí filtrás por marca o buscás el modelo y ves todos los productos, con imágenes, descripciones completas y precio 😊" };
  }

  // opcion mas economica: se buscan alternativas mas baratas de la misma familia
  if (esConsultaMasEconomico(userText)) {
    data.noMatch = 0;
    var respEco = await respuestaMasEconomico(from, userText, data);
    if (respEco) {
      userStates.set(from, { state: "CONV", data: data });
      return respEco;
    }
  }

  // pide recomendacion segun su necesidad: se deriva a un tecnico (respuesta validada)
  if (esConsultaRecomendacion(userText)) {
    data.noMatch = 0;
    await notificarEquipo(from, "Pidio asesoramiento para elegir el producto: \"" + String(userText).slice(0, 200) + "\"", "asesoramiento tecnico", false);
    data.cierrePendiente = true;
    data.cierrePorFallback = true;
    data.ultimaConsulta = userText;
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Para este tipo de consulta es mejor que te asesore un técnico especializado, así encontrás el producto que realmente necesitás sin gastar de más 😊\n\n" + CIERRE_PREGUNTA };
  }

  // ver desde el celular / app (respuesta validada)
  if (esConsultaAppCelular(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "acceso desde el celular (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Sí, toda la línea de cámaras WiFi de *Ezviz* se ve desde la app del celular 😊" };
  }

  // mantenimiento y service (respuesta validada)
  if (esConsultaMantenimiento(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "mantenimiento y service (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Sí, realizamos tareas de mantenimiento y servicio técnico de los trabajos que hicimos nosotros 😊" };
  }

  // horario de atencion (respuesta validada)
  if (esConsultaHorario(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "horario de atencion (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Atendemos de *lunes a viernes de 9 a 18* y los *sábados de 9 a 13* 😊" };
  }

  // consulta de stock sin decir que producto (respuesta validada)
  if (esConsultaStockGenerica(userText)) {
    data.noMatch = 0;
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Decime la *marca y el modelo* del producto y te confirmo el stock enseguida 😊 Si es una promo, contame cuál (por ejemplo las promos de Soul o la promo de cámaras Ezviz)." };
  }

  // medios de pago en cuotas (respuesta validada por el equipo)
  if (esConsultaCuotas(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "medios de pago en cuotas (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Sí, aceptamos tarjetas de crédito 😊 Los intereses los manejan las entidades bancarias o de cobro, y en el momento te informamos cuántas cuotas podés hacer y qué porcentaje de interés tiene." };
  }

  // local o showroom (respuesta validada por el equipo)
  if (esConsultaLocal(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "local o showroom (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Por ahora tenemos el local cerrado y trabajamos solo con envíos 😊" };
  }

  // garantia (respuesta validada por el equipo)
  if (esConsultaGarantia(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "garantia (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Sí, tenés garantía de vendedor por *tres meses* con reposición inmediata. Pasados los tres meses rige la garantía del fabricante, que es de *un año*, pero ahí la reposición no es inmediata." };
  }

  // pago en efectivo en el local (respuesta validada)
  if (esEfectivoEnLocal(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "pago en efectivo en el local (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Por ahora tenemos el local cerrado y trabajamos solo con envíos 😊" };
  }

  // armar un combo a medida: se calcula como los combos publicados (suma de lista - 10%)
  if (esConsultaComboPropio(userText)) {
    data.noMatch = 0;
    var respCombo = await respuestaComboPropio(from, userText, data);
    if (respCombo) {
      if (respCombo.productosCombo) {
        data.ultimoProducto = respCombo.productosCombo.map(function (x) { return x.descripcion; }).join(" + ") + " (combo)";
        data.ultimoPrecio = money(respCombo.total) || "";
      } else {
        data.ultimoProducto = "combo a medida (consulta general)";
      }
      userStates.set(from, { state: "CONV", data: data });
      return { msg: respCombo.msg };
    }
  }

  // combo/promo nombrando dos productos: si ya existe publicado se muestra, si no se arma
  if (!esConsultaComboPropio(userText) && /combo|promo|pack|oferta/.test(normTxt(userText))) {
    var respComboDos = await respuestaComboPropio(from, userText, data, true);
    if (respComboDos) {
      data.noMatch = 0;
      if (respComboDos.productosCombo) {
        data.ultimoProducto = respComboDos.productosCombo.map(function (x) { return x.descripcion; }).join(" + ") + " (combo)";
        data.ultimoPrecio = money(respComboDos.total) || "";
      }
      userStates.set(from, { state: "CONV", data: data });
      return { msg: respComboDos.msg };
    }
  }

  // "quiero ver las camaras que tienen"
  if (esConsultaListaCamaras(userText)) {
    var respCamaras = await respuestaListaCamaras(from, data);
    if (respCamaras) {
      data.noMatch = 0;
      userStates.set(from, { state: "CONV", data: data });
      return respCamaras;
    }
  }

  // precio de la instalacion segun la cantidad de camaras (servicios de ADM)
  var respInstalacion = await respuestaInstalacion(from, userText, data);
  if (respInstalacion) {
    data.noMatch = 0;
    userStates.set(from, { state: "CONV", data: data });
    return respInstalacion;
  }

  // respuestas validadas del diccionario de frases (antes de las genericas)
  var respDicc = await respuestaDiccionario(from, userText, data);
  if (respDicc) {
    data.noMatch = 0;
    userStates.set(from, { state: "CONV", data: data });
    return respDicc;
  }

  // instalaciones de camaras y otros servicios (respuesta validada)
  if (esConsultaInstalacion(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "instalaciones y servicios (consulta general)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Sí, además de la venta de equipos ofrecemos instalación y mantenimiento de sistemas de video seguridad, también redes informáticas, control de accesos y cobertura WiFi 😊" };
  }

  // marca que no trabajamos de linea (respuesta validada por el equipo)
  if (esConsultaMarcaDahua(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "Dahua (a pedido)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Sí, trabajamos a pedido 😊 Te puedo pasar con un asesor para que te dé la información al respecto. Escribime *hablar con una persona del staff*." };
  }

  // instalaciones fuera de la zona habitual (respuesta validada por el equipo)
  if (esConsultaZonaInterior(userText)) {
    data.noMatch = 0;
    data.ultimoProducto = "Instalaciones en el interior (no habitual)";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "En el interior no hacemos instalaciones habitualmente 😊 Te puedo pasar con un asesor para que te dé la información al respecto. Escribime *hablar con una persona del staff*." };
  }

  // el cliente pide hablar con una persona: se deriva directo
  if (esPideRepresentante(userText)) {
    var detallePersona = 'Pidio hablar con una persona del equipo';
    if (data.ultimaConsulta && data.ultimaConsulta !== userText) detallePersona += ' | Venia consultando: "' + String(data.ultimaConsulta).slice(0, 200) + '"';
    await notificarEquipo(from, detallePersona, data.ultimoProducto ? data.ultimoProducto + (data.ultimoPrecio ? ' (' + data.ultimoPrecio + ')' : '') : '', false);
    userStates.set(from, { state: "END_NO_THANKS", data: { avisoConsultaEnviado: true } });
    return { msg: "¡Perfecto! Ya le pasé tus datos al equipo y te escriben enseguida, en horario de atención de lunes a viernes de 9 a 18 y sábados de 9 a 13 😊" };
  }

  // intento de negociar precio o pedir descuentos: no se negocia, se deriva
  if (esNegociacionPrecio(userText)) {
    data.noMatch = 0;
    data.cierrePendiente = true;
    data.cierrePorFallback = true;
    data.ultimaConsulta = userText;
    await avisarNoRespondido(from, userText, "pidio descuento o quiso negociar el precio");
    userStates.set(from, { state: "CONV", data: data });
    return { msg: "Los precios que te paso son los publicados, no tengo margen para descuentos 😊 Si querés, te paso con alguien del equipo para que vea tu caso.\n\n" + CIERRE_PREGUNTA };
  }

  var catalog = await fetchCatalog();
  if (!catalog) {
    userStates.set(from, { state: "START", data: {} });
    return { msg: "Estoy teniendo un problema tecnico para consultar el catalogo 😅 Te muestro las opciones mientras tanto.\n\n" + MAIN_MENU };
  }

  var catalogoFiltrado = filtrarCatalogo(catalog);
  var productos = catalogoFiltrado.productos;
  var promos = catalogoFiltrado.promos;
  var textoBusqueda = expandirSinonimos(userText);
  var rawNorm = normTxt(textoBusqueda);
  var toksArr = toks(textoBusqueda);

  // pregunta tecnica sobre el modelo que esta mirando (se responde con la ficha)
  var respTecnica = await respuestaTecnica(from, userText, data);
  if (respTecnica) {
    data.noMatch = 0;
    return respTecnica;
  }

  // el cliente eligio una opcion por numero de la lista anterior
  var selNum = normTxt(userText).replace(/^(opcion|opcion n|numero|num|el|la|los|las)\s+/g, "").replace(/[^0-9]/g, "");
  if (/^[0-9]{1,2}$/.test(selNum)) {
    var opciones = opcionesPorNumero.get(String(from)) || [];
    var idx = parseInt(selNum, 10) - 1;
    if (idx >= 0 && idx < opciones.length) {
      var op = opciones[idx];
      data.noMatch = 0;
      if (op.tipo === "combo") {
        var promoElegida = null;
        for (var pi = 0; pi < promos.length; pi++) {
          if (String(promos[pi].id) === String(op.id)) promoElegida = promos[pi];
        }
        if (promoElegida) {
          data.ultimoProducto = promoElegida.titulo + " (combo)";
          data.ultimoPrecio = money(promoElegida.precio_promo) || "";
          userStates.set(from, { state: "CONV", data: data });
          return { msg: promoReply(promoElegida, productos) };
        }
      } else if (op.tipo === "producto") {
        var prodElegido = null;
        for (var qi = 0; qi < productos.length; qi++) {
          if (String(productos[qi].id) === String(op.id)) prodElegido = productos[qi];
        }
        if (prodElegido) {
          data.ultimoProducto = prodElegido.descripcion;
          data.ultimoPrecio = money(prodElegido.precio) || "";
          var msgElegido = productReply(prodElegido);
          var combosElegido = combosConProducto(promos, prodElegido.id);
          if (combosElegido.length) {
            msgElegido += "\n\n🎁 Tambien lo tenemos en estos combos:\n" + lineasPromos(combosElegido.slice(0, 3), from) + "\n\nDecime el *numero* del que quieras el detalle.";
          }
          userStates.set(from, { state: "CONV", data: data });
          return { msg: msgElegido };
        }
      }
    }
  }

  if (!toksArr.length) {
    if (esConsultaComboGenerica(userText)) {
      data.noMatch = 0;
      userStates.set(from, { state: "CONV", data: data });
      return { msg: respuestaCombos(promos, from) };
    }
    return { msg: "Contame que producto o promo te intereso y te paso precio y stock 😊 Por ejemplo: *EVO400*, *S600* o *combo EVO400 + S600*." };
  }

  var bestPromo = null, bestPromoScore = 0;
  for (var i = 0; i < promos.length; i++) {
    var ps = scorePromo(promos[i], toksArr, rawNorm, productos);
    if (ps > bestPromoScore) { bestPromoScore = ps; bestPromo = promos[i]; }
  }

  var marcaHint = marcaPorPrefijo(userText);
  var scored = [];
  for (var j = 0; j < productos.length; j++) {
    var sc = scoreProduct(productos[j], toksArr, rawNorm, marcaHint);
    if (sc > 0) scored.push({ p: productos[j], s: sc });
  }
  scored.sort(function (a, b) { return b.s - a.s; });

  if (bestPromo && bestPromoScore >= 40 && bestPromoScore >= (scored.length ? scored[0].s : 0)) {
    data.noMatch = 0;
    var modelosBest = modelosMencionados(bestPromo, productos, toksArr);
    var otrosCombos = promos.filter(function (pr) {
      if (pr === bestPromo) return false;
      if (scorePromo(pr, toksArr, rawNorm, productos) < bestPromoScore * 0.8) return false;
      // si el cliente nombro un modelo, el otro combo tiene que contener ese modelo
      if (modelosBest > 0) {
        var toksModelo = toksArr.filter(function (t) { return t.length >= 3 && /[0-9]/.test(t); });
        return modelosMencionadosExacto(pr, toksModelo);
      }
      return true;
    });
    if (otrosCombos.length) {
      var todosCombos = [bestPromo].concat(otrosCombos);
      data.ultimoProducto = todosCombos.map(function (pr) { return pr.titulo; }).join(" / ") + " (combos)";
      data.ultimoPrecio = money(bestPromo.precio_promo) || "";
      userStates.set(from, { state: "CONV", data: data });
      return { msg: 'Tenemos estos combos con lo que me pediste 🎁\n\n' + lineasPromos(todosCombos, from) + '\n\nDecime el *numero* del que te interesa y te paso el detalle completo.' };
    }
    var promoPrecio = money(bestPromo.precio_promo);
    data.ultimoProducto = bestPromo.titulo + " (combo)";
    data.ultimoPrecio = promoPrecio || "";
    userStates.set(from, { state: "CONV", data: data });
    return { msg: promoReply(bestPromo, productos) };
  }

  if (scored.length && scored[0].s >= 12) {
    data.noMatch = 0;
    userStates.set(from, { state: "CONV", data: data });
    if (scored.length > 1 && scored[1].s >= scored[0].s * 0.8) {
      // solo se agrupan productos que se parecen entre si (misma marca o mismo tipo de producto)
      var top = [scored[0]];
      for (var kk = 1; kk < scored.length && top.length < 3; kk++) {
        if (scored[kk].s < scored[0].s * 0.8) break;
        if (esProductoParecido(scored[0].p, scored[kk].p)) top.push(scored[kk]);
      }
      if (top.length > 1) {
        recordarOpciones(from, top.map(function (x) { return { tipo: "producto", id: x.p.id, titulo: x.p.descripcion }; }));
        var list = top.map(function (x, i) {
          var pr = money(x.p.precio);
          var marca = x.p.disponible ? "" : (tieneReposicion(x.p) ? " (reposición inmediata)" : " (sin stock)");
          return (i + 1) + ") *" + x.p.descripcion + "*" + (pr ? " - " + pr : "") + marca;
        }).join("\n");
        return { msg: "Encontre varias opciones parecidas 😊 Decime el *numero* de la que te interesa:\n\n" + list + "\n\nO escribi *menu* si preferis ver las opciones generales." };
      }
    }
    var precioTxt = money(scored[0].p.precio);
    data.ultimoProducto = scored[0].p.descripcion;
    data.ultimoPrecio = precioTxt || "";
    var msgProducto = productReply(scored[0].p);
    var combosDelProducto = combosConProducto(promos, scored[0].p.id);
    if (combosDelProducto.length) {
      msgProducto += "\n\n🎁 Tambien lo tenemos en estos combos:\n" + lineasPromos(combosDelProducto.slice(0, 3), from) + "\n\nDecime el *numero* del que quieras el detalle.";
    }
    userStates.set(from, { state: "CONV", data: data });
    return { msg: msgProducto };
  }

  // pidieron "combos" o "promos" sin especificar cual: se listan los publicados
  if (esConsultaComboGenerica(userText)) {
    data.noMatch = 0;
    userStates.set(from, { state: "CONV", data: data });
    return { msg: respuestaCombos(promos, from) };
  }

  // consultas por la tienda online
  if (esConsultaTienda(userText)) {
    data.noMatch = 0;
    userStates.set(from, { state: "CONV", data: data });
    return { msg: '¡Si! Tenemos tienda online 😊\n\n🛒 Combos publicados:\n' + TIENDA_COMBOS + '\n\n🛍️ Todos los productos:\n' + TIENDA_URL + '\n\nTambien podes comprarnos por WhatsApp y pagar con *Mercado Pago*. Queres que te pase con una persona del equipo?' };
  }

  // consultas de envio: se responden con las opciones de despacho
  if (esConsultaEnvio(userText)) {
    data.handoffOffered = false;
    userStates.set(from, { state: "CONV", data: data });
    return { msg: SHIPPING_MSG };
  }

  if (looksLikeService(userText)) {
    userStates.set(from, { state: "START", data: {} });
    return { msg: "Para eso te muestro las opciones y lo vemos juntos 😊\n\n" + MAIN_MENU };
  }

  data.noMatch = (data.noMatch || 0) + 1;

  // dos consultas sin respuesta: no seguimos adivinando, se ofrece el cierre con opciones
  if (data.noMatch >= 2) {
    data.noMatch = 0;
    data.cierrePendiente = true;
    data.cierrePorFallback = true;
    data.handoffOffered = false;
    data.ultimaConsulta = userText;
    await avisarNoRespondido(from, userText, "no encontre informacion para su consulta");
    userStates.set(from, { state: "CONV", data: data });
    return { msg: FALLBACK_NO_ENTIENDO + "\n\n" + CIERRE_PREGUNTA };
  }

  // consulta que no es de productos/precios/combos, o que pide datos privados: no se informa, se ofrece el cierre
  if (!pareceConsultaProducto(userText)) {
    data.cierrePendiente = true;
    data.cierrePorFallback = true;
    data.handoffOffered = false;
    data.ultimaConsulta = userText;
    await avisarNoRespondido(from, userText, "consulta fuera de lo que puedo responder (o pide datos privados)");
    userStates.set(from, { state: "CONV", data: data });
    return { msg: FALLBACK_NO_ENTIENDO + "\n\n" + CIERRE_PREGUNTA };
  }

  userStates.set(from, { state: "CONV", data: data });
  await avisarNoRespondido(from, userText, "consulto por un producto que no esta en el catalogo (confirmar precio y stock)");
  data.avisoConsultaEnviado = true;
  data.cierrePendiente = true;
  data.cierrePorFallback = true;
  userStates.set(from, { state: "CONV", data: data });
  return { msg: "Ese producto lo manejamos 😊 Dejame confirmarte precio y stock con el equipo, en breve se ponen en contacto con vos.\n\n🛍️ Mientras tanto podés ver el catálogo: " + TIENDA_URL + "\n\n" + CIERRE_PREGUNTA };
}


// ============ LEADS DE INSTAGRAM + SEGUIMIENTO (guardados en ADM) ============
var igPending = new Set();
var KV_API = ADM_REST + "ConfiguracionSistema";
var KV_CLAVE = "seguimientos_ig";
var SEG_MINUTOS = 30;
var SEG_LIMITE = 360;
var CRON_KEY = "cesy-cron-2026";
var MSG_SEGUIMIENTO = "¡Hola de nuevo! 👋 Si querés saber más sobre nuestros *Smart Watches*, *Auriculares* o *accesorios*, no dudes en consultarnos *precio y disponibilidad*. Quedamos a disposición. ¡Saludos!";

function authHeaders() {
  var h = { "Content-Type": "application/json" };
  if (process.env.BASE44_PAT) h["Authorization"] = "Bearer " + process.env.BASE44_PAT;
  return h;
}

async function leerSeguimientos() {
  try {
    var r = await fetch(KV_API + "?limit=200", { headers: authHeaders() });
    var j = await r.json();
    var arr = Array.isArray(j) ? j : (j.items || []);
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].clave === KV_CLAVE) {
        var lista = [];
        try { lista = JSON.parse(arr[i].valor || "[]"); } catch (e) { lista = []; }
        return { id: arr[i].id, lista: lista };
      }
    }
    return { id: null, lista: [] };
  } catch (e) {
    console.error("leerSeguimientos:", e.message);
    return { id: null, lista: [] };
  }
}

async function guardarSeguimientos(id, lista) {
  try {
    var cuerpo = JSON.stringify({ clave: KV_CLAVE, valor: JSON.stringify(lista.slice(-200)) });
    if (id) {
      await fetch(KV_API + "/" + id, { method: "PUT", headers: authHeaders(), body: cuerpo });
    } else {
      await fetch(KV_API, { method: "POST", headers: authHeaders(), body: cuerpo });
    }
  } catch (e) {
    console.error("guardarSeguimientos:", e.message);
  }
}

async function crearSeguimiento(phone, mensaje, origen) {
  try {
    var d = await leerSeguimientos();
    for (var i = 0; i < d.lista.length; i++) {
      if (String(d.lista[i].telefono) === String(phone) && d.lista[i].estado === "pendiente") {
        igPending.add(phone);
        return;
      }
    }
    d.lista.push({
      telefono: String(phone),
      origen: origen || "instagram",
      estado: "pendiente",
      fecha_lead: new Date().toISOString(),
      mensaje_inicial: String(mensaje || "").slice(0, 300)
    });
    await guardarSeguimientos(d.id, d.lista);
    igPending.add(phone);
    console.log("Seguimiento creado para " + phone);
  } catch (err) {
    console.error("crearSeguimiento:", err.message);
  }
}

async function cancelarSeguimiento(phone) {
  try {
    var d = await leerSeguimientos();
    var cambios = 0;
    for (var i = 0; i < d.lista.length; i++) {
      if (String(d.lista[i].telefono) === String(phone) && d.lista[i].estado === "pendiente") {
        d.lista[i].estado = "cancelado";
        d.lista[i].nota = "respondio el cliente";
        cambios++;
      }
    }
    if (cambios) {
      await guardarSeguimientos(d.id, d.lista);
      console.log("Seguimiento cancelado para " + phone);
    }
  } catch (err) {
    console.error("cancelarSeguimiento:", err.message);
  }
}

async function enviarSeguimientoWA(telefono) {
  try {
    var res = await fetch("https://graph.facebook.com/v19.0/" + PHONE_NUMBER_ID + "/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + META_TOKEN },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: telefono,
        type: "text",
        text: { body: MSG_SEGUIMIENTO }
      })
    });
    var data = await res.json();
    var ok = res.ok && !data.error;
    return { ok: ok, error: ok ? null : JSON.stringify(data).slice(0, 200) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function isInstagramLead(t) {
  var n = normTxt(t || "").replace(/^[^a-z0-9]+/, "").trim();
  if (!n) return false;
  if (n.indexOf("productos y combos") >= 0) return true;

  var pide = n.indexOf("quiero") >= 0 || n.indexOf("necesito") >= 0 || n.indexOf("queria") >= 0 || n.indexOf("quisiera") >= 0 || n.indexOf("busco") >= 0;
  var info = n.indexOf("info") >= 0 || n.indexOf("informacion") >= 0 || n.indexOf("asesoramiento") >= 0 || n.indexOf("presupuesto") >= 0;
  var prod = n.indexOf("producto") >= 0 || n.indexOf("combo") >= 0;

  // el mensaje tipico que trae la publicidad: "Hola! Quiero mas informacion"
  if (pide && info) return true;

  // frases cortas pidiendo informacion
  if (info && n.length <= 45) return true;

  return pide && info && prod;
}

// mensajes que solo saludan o piden info en general (esos reciben el saludo de Instagram)
function esConsultaGenerica(t) {
  var n = normTxt(t || "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  if (!n) return true;
  if (n.length > 30) return false;
  var permitidas = ["hola","holaa","buenas","buen","dia","dias","tardes","noches","info","informacion","consulta","consultar","cesy","que","tal","como","estas","hay","algo","mas","precio","precios","lista","catalogo","productos","promos","promociones","combos","hola buenas","buenas tardes","buenas noches","buen dia"];
  var tokens = n.split(" ");
  for (var i = 0; i < tokens.length; i++) {
    if (tokens[i] && permitidas.indexOf(tokens[i]) < 0) return false;
  }
  return true;
}

function saludoInstagram(publicacion) {
  var msg = "¡Hola! Soy *Cesy* de *Systecam* 😊 Gracias por escribirnos desde Instagram.";
  if (publicacion) msg += "\n\nVi que llegaste desde la publicación *" + publicacion + "*.";
  msg += "\n\n¿Viste algún producto o combo en particular que te haya interesado? Contame cuál (por ej. *Smart Watch*, *Cámara WiFi*) y te paso precio y disponibilidad enseguida.";
  return msg;
}

var IG_WELCOME = '¡Hola! Soy *Cesy* de *Systecam* 😊 Gracias por escribirnos desde Instagram.\n\n¿Viste algún producto o combo en particular que te haya interesado? Contame cuál (por ej. *Smart Watch*, *Cámara WiFi*) y te paso precio y disponibilidad enseguida.';

var FAREWELL_MSG = '¡Muchas gracias por contactarnos! 🙌 Estamos para lo que precises: cámaras de seguridad WiFi o cableadas, equipamiento para redes, accesorios para celulares, auriculares, relojes y aro LED. ¡Te esperamos! 😊';

var CIERRE_PREGUNTA = '¿Cómo querés seguir?\n\n1) Que te hable un representante\n2) No, finalizar la conversación';

function esCierreSuave(t) {
  var n = normTxt(t || "").trim();
  if (!n) return false;
  var limpio = n.replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  if (!limpio || limpio.length > 30) return false;
  var tokens = limpio.split(" ");
  var permitidas = ["gracias", "muchas", "mil", "ok", "oka", "dale", "listo", "perfecto", "genial", "buenisimo", "nada", "mas", "eso", "es", "todo", "joya", "de", "diez", "no", "bueno", "barbaro", "excelente", "quedamos", "asi", "solo", "por", "ahora", "ya", "estamos", "entonces", "buenisima"];
  var fuertes = ["gracias", "ok", "oka", "dale", "listo", "perfecto", "genial", "buenisimo", "nada", "joya", "barbaro", "excelente", "quedamos", "buenisima"];
  var todasPermitidas = true;
  var tieneFuerte = false;
  for (var i = 0; i < tokens.length; i++) {
    if (permitidas.indexOf(tokens[i]) < 0) todasPermitidas = false;
    if (fuertes.indexOf(tokens[i]) >= 0) tieneFuerte = true;
  }
  return todasPermitidas && tieneFuerte;
}

function esSaludoCorto(t) {
  var n = normTxt(t || "").replace(/[^a-z]/g, "").trim();
  return n === "ho" || n === "hila" || n === "ola" || n === "holaa" || n === "holis" || n === "ola" || n === "buen" || n === "hol";
}

function esDespedida(t) {
  var n = normTxt(t).trim();
  if (!n) return false;
  // "me voy de vacaciones" o "me voy de viaje" es una consulta, no una despedida
  if (/vacaciones|viaje|viajar|viajo|viajamos/.test(n)) return false;
  var patrones = ["chau", "chao", "adios", "bye", "hasta luego", "hasta pronto", "hasta manana", "nos vemos", "me despido", "me voy", "hasta la proxima"];
  for (var i = 0; i < patrones.length; i++) {
    if (n.indexOf(patrones[i]) >= 0) return true;
  }
  return false;
}

var IG_FOLLOWUP = '¡Hola de nuevo! 👋 Si querés saber más sobre nuestros *Smart Watches*, *Auriculares* o *accesorios*, no dudes en consultarnos *precio y disponibilidad*. Quedamos a disposición. ¡Saludos!';

// ============ STATE DEFINITIONS ============



var STATES = {
  START: {
    msg: MAIN_MENU,
    next: { a: "PARTICULAR", b: "CORPORATIVO" }
  },

  PARTICULAR: {
    msg: PARTICULAR_MENU,
    next: { a: "EQUIPMENT", b: "SERVICE_TECH", c: "SPORT", d: "EZVIZ", e: "TALK_PERSON", f: "START", g: "END_FINALIZAR" }
  },

  CORPORATIVO: {
    msg: 'Perfecto, elegiste la opcion "b." *Cliente corporativo*. Ya es un cliente de *Systecam* o es la primera vez que se contacta?\n\na. ✅ Si, ya soy cliente\n\nb. 🆕 No, soy nuevo\n\nc. ↩️ Volver al menu principal\n\nd. 👋 Finalizar conversacion',
    next: { a: "CORP_EXISTING", b: "CORP_NEW", c: "START", d: "END_FINALIZAR" }
  },

  // NEW: Dynamic lookup state - calls lookupClient API with the phone number
  CORP_EXISTING: {
    isLookup: true
  },

  // NEW: Client found - ask for confirmation
  CORP_FOUND_CONFIRM: {
    msg: "DYNAMIC",
    next: { a: "CORP_IDENTIFIED", b: "CORP_EXISTING_FALLBACK", c: "START", d: "END_FINALIZAR" }
  },

  // NEW: Client not found or said "no, no lo soy" - fall back to manual identification
  CORP_EXISTING_FALLBACK: {
    msg: 'Entendido. Por favor identifiquese con el *nombre de la empresa* o su *CUIT*',
    freeText: true,
    next: "CORP_IDENTIFIED"
  },

  CORP_NEW: {
    msg: 'Entendido, elegiste la opcion "b." *No, soy nuevo*. Por favor me puede brindar el *nombre de la empresa* a la que representa para poder agendarlos?',
    freeText: true,
    next: "CORP_IDENTIFIED"
  },

  CORP_IDENTIFIED: {
    msg: "DYNAMIC",
    next: { a: "CORP_SCHEDULE_TRABAJO", b: "CORP_SCHEDULE_RELEVAMIENTO", c: "CORP_TECNICO", d: "CORP_MONITOREO", e: "CORPORATIVO", f: "END_FINALIZAR" }
  },

  CORP_SCHEDULE_TRABAJO: {
    isDynamic: true,
    eventType: "trabajo"
  },

  CORP_SCHEDULE_RELEVAMIENTO: {
    isDynamic: true,
    eventType: "relevamiento"
  },

  CORP_TECNICO: {
    msg: 'Bien, elegiste la opcion "c." *Comunicarme con el tecnico para hablar sobre un proyecto*. Perfecto!! Te dejo el contacto de nuestro tecnico *Gregorio Agustin* (1167684802). Igualmente le voy a dejar un recordatorio a las 18:00 para que se comunique con usted.\n\na. ↩️ Volver al menu anterior\n\nb. 👋 Finalizar conversacion',
    next: { a: "CORP_IDENTIFIED", b: "END_FINALIZAR" }
  },

  CORP_MONITOREO: {
    msg: 'Bien, elegiste la opcion "d." *Necesito informacion con respecto al servicio de monitoreo de estado*. Te cuento, nuestro servicio de *Monitoreo de Estado* supervisa las 24 horas que tus camaras, DVR/NVR y demas dispositivos funcionen correctamente. Si detectamos una falla (como perdida de video, error de disco o problemas de red), te avisamos de inmediato para que puedas solucionarla antes de que afecte la seguridad. Asi tenes la tranquilidad de que, cuando necesites una grabacion, tu sistema estara funcionando como corresponde. Te gustaria que te envie la propuesta completa?\n\na. 📄 Si, enviame la propuesta completa\n\nb. 👋 No, gracias\n\nc. ↩️ Volver al menu anterior',
    next: { a: "CORP_MONITOREO_PROPOSAL", b: "CORP_MONITOREO_NO_THANKS", c: "CORP_IDENTIFIED" }
  },

  CORP_MONITOREO_PROPOSAL: {
    msg: 'Genial! Te envio ahora mismo la *propuesta completa del servicio de Monitoreo de Estado* 📄. Cualquier consulta adicional, nuestro equipo esta disponible de *lunes a viernes de 9 a 18 y sabados de 9 a 13*. Te puedo ayudar con algo mas?\n\na. 🏠 Si, volver al menu principal\n\nb. 👋 No, gracias',
    sendPDF: true,
    pdfUrl: "https://media.base44.com/files/public/6a62196e2adcb0256123773e/da696fa76_Monitoreodeestado.pdf",
    pdfName: "Systecam-Monitoreo-de-Estado.pdf",
    pdfCaption: "Propuesta - Monitoreo de Estado SYSTECAM",
    next: { a: "START", b: "END_FINALIZAR" }
  },

  CORP_MONITOREO_NO_THANKS: {
    msg: NO_THANKS_CLOSE,
    next: {},
    isEnd: true
  },

  EQUIPMENT: {
    msg: EQUIPMENT_MENU,
    next: { a: "CAMERAS", b: "ALARMA", c: "PORTERO", d: "CONTROL", e: "MULTI", f: "PARTICULAR", g: "END_FINALIZAR" }
  },

  CAMERAS: {
    msg: CAMERAS_MENU,
    next: { a: "CAM1", b: "CAM2", c: "CAM3", d: "CAM4", e: "CAM5", f: "CAM6", g: "CAM7", h: "CAM8", i: "CAM_MORE", j: "EQUIPMENT", k: "END_FINALIZAR" }
  },

  CAM1: { msg: cameraPriceMsg("a", 1, "169.400"), next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "CAMERAS", d: "END_FINALIZAR" } },
  CAM2: { msg: cameraPriceMsg("b", 2, "230.296"), next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "CAMERAS", d: "END_FINALIZAR" } },
  CAM3: { msg: cameraPriceMsg("c", 3, "290.173"), next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "CAMERAS", d: "END_FINALIZAR" } },
  CAM4: { msg: cameraPriceMsg("d", 4, "359.814"), next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "CAMERAS", d: "END_FINALIZAR" } },
  CAM5: { msg: cameraPriceMsg("e", 5, "420.982"), next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "CAMERAS", d: "END_FINALIZAR" } },
  CAM6: { msg: cameraPriceMsg("f", 6, "479.919"), next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "CAMERAS", d: "END_FINALIZAR" } },
  CAM7: { msg: cameraPriceMsg("g", 7, "652.690"), next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "CAMERAS", d: "END_FINALIZAR" } },
  CAM8: { msg: cameraPriceMsg("h", 8, "822.389"), next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "CAMERAS", d: "END_FINALIZAR" } },
  
  CAM_MORE: {
    msg: 'Perfecto! Elegiste *Mas de 8 camaras* 📹. El valor estimativo puede ser de *$1.000.000 en adelante*. La cantidad de camaras exceden a nuestra lista, tu consulta sera derivada a nuestro tecnico para poder dar un mejor asesoramiento.\n\na. ✅ Me interesa, seguir el cierre del presupuesto con una persona\n\nb. ❌ No me interesa' + PRICE_CLOSING,
    next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "CAMERAS", d: "END_FINALIZAR" }
  },

  ALARMA: { msg: equipmentPriceMsg("b", "una central de alarma", "169.400"), next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "EQUIPMENT", d: "END_FINALIZAR" } },
  PORTERO: { msg: equipmentPriceMsg("c", "un portero visor", "169.400"), next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "EQUIPMENT", d: "END_FINALIZAR" } },
  CONTROL: { msg: equipmentPriceMsg("d", "un control de acceso", "169.400"), next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "EQUIPMENT", d: "END_FINALIZAR" } },
  
  MULTI: {
    msg: 'Genial, elegiste la opcion "e." *Presupuesto por mas de una opcion*. En ese caso voy a tener que derivar tu consulta a nuestro personal. Te comento los horarios de atencion: *lunes a viernes de 9 a 18 y sabados de 9 a 13*.\n\na. ✅ Me interesa, seguir el cierre del presupuesto con una persona\n\nb. ❌ No me interesa' + PRICE_CLOSING,
    next: { a: "INTERESTED", b: "NOT_INTERESTED", c: "EQUIPMENT", d: "END_FINALIZAR" }
  },

  SERVICE_TECH: {
    msg: 'Bien, elegiste la opcion "b." *Servicio tecnico* 🔧. Te comento, nuestro servicio tecnico basico tiene un valor de *$169.400,00*. El mismo puede variar segun la complejidad del trabajo a realizar, puede ser mas o menos. Por favor, elija alguna de las siguientes respuestas para avanzar:\n\na. ✅ Me interesa, seguir el cierre del presupuesto con una persona\n\nb. ❌ No me interesa\n\nc. ↩️ Volver al menu anterior\n\nd. 👋 Finalizar conversacion',
    next: { a: "INTERESTED_TECH", b: "NOT_INTERESTED_TECH", c: "PARTICULAR", d: "END_FINALIZAR" }
  },

  SPORT: {
    msg: 'Bien, elegiste la opcion "c." *Systecam Sport* ⚽. Te cuento, con *Systecam Sport* tu club puede ofrecer a los jugadores la posibilidad de ver, descargar y compartir sus partidos desde una *app exclusiva*, brindando una experiencia unica. Nosotros instalamos todo el sistema, aportamos el equipamiento en comodato y nos ocupamos del soporte y mantenimiento. Es una excelente forma de *diferenciarte de la competencia*, fidelizar a tus clientes y sumar un nuevo valor a tus canchas. Te gustaria que te envie la propuesta completa?\n\na. 📄 Si, enviamela completa\n\nb. 👋 No, gracias\n\nc. ↩️ Volver al menu anterior\n\nd. 👋 Finalizar conversacion',
    next: { a: "SPORT_PROPOSAL", b: "SPORT_NO_THANKS", c: "PARTICULAR", d: "END_FINALIZAR" }
  },

  SPORT_PROPOSAL: {
    msg: 'Genial! Te envio ahora mismo la *propuesta completa de Systecam Sport* 📄. Cualquier consulta adicional, nuestro equipo esta disponible de *lunes a viernes de 9 a 18 y sabados de 9 a 13*. Te puedo ayudar con algo mas?\n\na. 🏠 Si, volver al menu principal\n\nb. 👋 No, gracias',
    sendPDF: true,
    pdfUrl: "https://base44.app/api/apps/6a62196e2adcb0256123773e/files/mp/public/6a62196e2adcb0256123773e/f52ed92fd_75821fdc8_SYSTECAM_Sport_Propuesta_Comercial_2026.pdf",
    pdfName: "Systecam-Sport-Propuesta-Comercial.pdf",
    pdfCaption: "Propuesta Comercial - SYSTECAM Sport",
    next: { a: "START", b: "END_NO_THANKS" }
  },

  SPORT_NO_THANKS: {
    msg: NO_THANKS_CLOSE,
    next: {},
    isEnd: true
  },

  EZVIZ: {
    msg: 'Genial, elegiste la opcion "d." *Camaras Ezviz* 🛜. Que necesitas?\n\na. 📖 Ver el catalogo de modelos de camaras Ezviz\n\nb. 🎥 Ver un instructivo de como añadir una camara Ezviz a tu cuenta\n\nc. 📄 Necesito un instructivo general\n\nd. ↩️ Volver al menu principal\n\ne. 👋 Finalizar conversacion',
    next: { a: "EZVIZ_CATALOG", b: "EZVIZ_VIDEO", c: "EZVIZ_GENERAL", d: "START", e: "END_FINALIZAR" }
  },

  EZVIZ_CATALOG: {
    msg: 'Perfecto! Te envio ahora mismo el *catalogo de camaras Ezviz* 📖 con todos los modelos disponibles. Te puedo ayudar con algo mas?\n\na. 🏠 Si, volver al menu principal\n\nb. 👋 No, gracias',
    sendPDF: true,
    pdfUrl: "https://base44.app/api/apps/6a62196e2adcb0256123773e/files/mp/public/6a62196e2adcb0256123773e/d65e0d2e8_8a2f1096c_CatalogoCamarasWiFiEzviz.pdf",
    pdfName: "Catalogo-Camaras-Ezviz-Systecam.pdf",
    pdfCaption: "Catalogo de Camaras WiFi Ezviz - Systecam",
    next: { a: "START", b: "END_NO_THANKS" }
  },

  EZVIZ_VIDEO: {
    msg: 'Genial! Te envio ahora mismo el *video instructivo* 🎥 para agregar tu camara Ezviz a la cuenta. Te puedo ayudar con algo mas?\n\na. 🏠 Si, volver al menu principal\n\nb. 👋 No, gracias',
    sendVideo: true,
    videoUrl: "https://base44.app/api/apps/6a62196e2adcb0256123773e/files/mp/public/6a62196e2adcb0256123773e/c29e38802_91386526c_WhatsAppVideo2026-08-11at20503PM.mp4",
    videoCaption: "Como añadir una camara Ezviz a tu cuenta - Systecam",
    next: { a: "START", b: "END_NO_THANKS" }
  },

  EZVIZ_GENERAL: {
    msg: 'Perfecto! Te envio ahora mismo el *instructivo general* 📄 con como crear un usuario en la app de Ezviz, como invitar a un familiar o amigo a ver tus camaras, y como desvincular una camara de tu cuenta. Te puedo ayudar con algo mas?\n\na. 🏠 Si, volver al menu principal\n\nb. 👋 No, gracias',
    sendPDF: true,
    pdfUrl: "https://base44.app/api/apps/6a62196e2adcb0256123773e/files/mp/public/6a62196e2adcb0256123773e/278d11e0b_6d91dea1c_instrcutivodedesvinculacionezviz.pdf",
    pdfName: "Instructivos-Camaras-Ezviz-Systecam.pdf",
    pdfCaption: "Instructivos de Camaras Ezviz - Systecam",
    next: { a: "START", b: "END_NO_THANKS" }
  },

  TALK_PERSON: {
    msg: 'Bien, elegiste la opcion "d." *Hablar con una persona* 👤. Para poder comunicarte con nuestro personal deberas esperar al horario de atencion, que es de *lunes a viernes de 9 a 18 y sabados de 9 a 13*. Ni bien lea su consulta le daran una respuesta. Te puedo ayudar con otra consulta?\n\na. 🏠 Si, volver al menu principal\n\nb. 👋 No, gracias',
    next: { a: "START", b: "END_NO_THANKS" }
  },

  INTERESTED: {
    msg: INTERESTED_MSG,
    next: { a: "CONFIRM_MAIN", b: "END_NO_THANKS" }
  },
  INTERESTED_TECH: {
    msg: 'Eligio la opcion "a" *Me interesa*, seguir el cierre del presupuesto con una persona. Para el seguimiento con nuestro personal deberas esperar al horario de atencion, que es de *lunes a viernes de 9 a 18*. Ni bien lea su solicitud le daran una respuesta. Te puedo ayudar con otra consulta?\n\na. 🏠 Si, volver al menu principal\n\nb. 👋 No, gracias',
    next: { a: "CONFIRM_MAIN", b: "END_NO_THANKS" }
  },
  NOT_INTERESTED: {
    msg: NOT_INTERESTED_CLOSE,
    next: {},
    isEnd: true
  },
  NOT_INTERESTED_TECH: {
    msg: NOT_INTERESTED_CLOSE,
    next: {},
    isEnd: true
  },

  CONFIRM_MAIN: {
    msg: 'Eligio la opcion "a" *Si, volver al menu principal* 🏠\n\n' + MAIN_MENU,
    next: { a: "PARTICULAR", b: "CORPORATIVO" }
  },

  END_NO_THANKS: {
    msg: NO_THANKS_CLOSE,
    next: {},
    isEnd: true
  },

  END_FINALIZAR: {
    msg: FINALIZAR_MSG,
    next: {},
    isEnd: true
  },

  CORP_WEEKEND: {
    msg: 'Entendido!! En ese caso dejo asentado tu solicitud y la confirmacion para esos dias te la dara nuestro personal que atiende de *lunes a viernes de 9 a 18 y sabados de 9 a 13* 📞. Te puedo ayudar con otra consulta?\n\na. ↩️ Volver al menu anterior\n\nb. 👋 Finalizar conversacion',
    next: { a: "CORP_IDENTIFIED", b: "END_FINALIZAR" }
  },

  CORP_BOOKED: {
    msg: "DYNAMIC",
    next: { a: "CONFIRM_MAIN", b: "END_FINALIZAR" }
  }
};

// ============ SEND WHATSAPP TEXT ============

async function sendWhatsApp(to, text) {
  var url = "https://graph.facebook.com/v19.0/" + PHONE_NUMBER_ID + "/messages";
  try {
    var res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + META_TOKEN
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to,
        type: "text",
        text: { body: text }
      })
    });
    var data = await res.json();
    console.log("WhatsApp send:", JSON.stringify(data));
  } catch (err) {
    console.error("Error sending WhatsApp:", err.message);
  }
}

// ============ SEND PDF DOCUMENT ============

async function sendWhatsAppDocument(to, url, filename, caption) {
  var docUrl = "https://graph.facebook.com/v19.0/" + PHONE_NUMBER_ID + "/messages";
  try {
    var res = await fetch(docUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + META_TOKEN
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to,
        type: "document",
        document: {
          link: url,
          filename: filename,
          caption: caption
        }
      })
    });
    var data = await res.json();
    console.log("WhatsApp PDF send:", JSON.stringify(data));
  } catch (err) {
    console.error("Error sending PDF:", err.message);
  }
}

async function sendWhatsAppVideo(to, url, caption) {
  var vidUrl = "https://graph.facebook.com/v19.0/" + PHONE_NUMBER_ID + "/messages";
  try {
    var res = await fetch(vidUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + META_TOKEN
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to,
        type: "video",
        video: {
          link: url,
          caption: caption
        }
      })
    });
    var data2 = await res.json();
    console.log("WhatsApp video send:", JSON.stringify(data2));
  } catch (err) {
    console.error("Error sending video:", err.message);
  }
}

// ============ MESSAGE PROCESSING ============

// ============ SYSTECAM SPORT (consultas que llegan por publicidad) ============
var SPORT_LINK = "https://systecamsport.com/muestra";
var CATALOGO_EZVIZ_PDF = "https://base44.app/api/apps/6a62196e2adcb0256123773e/files/mp/public/6a62196e2adcb0256123773e/d65e0d2e8_8a2f1096c_CatalogoCamarasWiFiEzviz.pdf";

var SPORT_PDF = "https://base44.app/api/apps/6a62196e2adcb0256123773e/files/mp/public/6a62196e2adcb0256123773e/f52ed92fd_75821fdc8_SYSTECAM_Sport_Propuesta_Comercial_2026.pdf";
var sportAvisado = new Set();

function esTemaSport(t) {
  var n = normTxt(t || "");
  if (!n) return false;
  // palabras que por si solas ya son tema Sport
  var claves = ["sport", "cancha", "canchas", "futbol", "padel", "grabacion", "grabaciones", "torneo", "jugadores", "tu club", "sistema de video"];
  for (var i = 0; i < claves.length; i++) {
    if (n.indexOf(claves[i]) >= 0) return true;
  }
  // "partido" es ambiguo: puede ser un lugar o un envio. Solo cuenta como Sport
  // si el mensaje habla de grabar/ver los partidos del club.
  if (n.indexOf("partido") >= 0) {
    if (/partido de (la costa|vicente|san |tigre|moron|pilar|escobar|general|malvinas|jose|tres|quilmes|avellaneda|lanus|lomas|ituzaingo|hurlingham|merlo|moreno)/.test(n)) return false;
    if (/envio|envian|enviar|mandan|mandas|manda|llega|llegan|domicilio|correo|andreani|moto|despach|retiro|sucursal|direccion|adonde|donde queda|que zona/.test(n)) return false;
    var contexto = ["graba", "grabar", "filma", "filmar", "video", "camara", "app", "equipo", "jugador", "club", "cancha", "futbol", "padel", "torneo", "recorte", "compartir", "predio", "pelota"];
    for (var j = 0; j < contexto.length; j++) {
      if (n.indexOf(contexto[j]) >= 0) return true;
    }
    return false;
  }
  return false;
}

var SPORT_PRECIO = "USD 1.000";
var SPORT_BENEFICIO_HASTA = "2026-12-31";

function beneficioSportVigente() {
  try {
    var hoy = new Date();
    var fin = new Date(SPORT_BENEFICIO_HASTA + "T23:59:59-03:00");
    return hoy.getTime() <= fin.getTime();
  } catch (e) {
    return false;
  }
}

function respuestasSport(texto) {
  var n = normTxt(texto || "");
  var out = [];
  var pidioPrecio = false;
  function tiene(claves) {
    for (var i = 0; i < claves.length; i++) {
      if (n.indexOf(claves[i]) >= 0) return true;
    }
    return false;
  }

  // precio y formas de pago (datos de la propuesta + lo que agrega Agustin)
  if (tiene(["pago", "pagar", "cuota", "cuotas", "tarjeta", "efectivo", "descuento", "precio", "costo", "abono", "financiacion", "cuanto sale", "cuanto cuesta", "cuanto esta", "cuanto es", "cuanto val", "cuanto seria", "cuanto queda", "cuesta", "valor", "mensual", "por mes", "que precio"])) {
    var pago = "El servicio anual es de *" + SPORT_PRECIO + "* y se puede pagar en *12 cuotas con tarjeta sin interés* (precio promocional) o en *efectivo con un 10% de descuento adicional*. La cotización se toma al *dólar oficial Banco Nación* del momento del pago.";
    pago += "\n\nIncluye instalación base de *1 cancha* con 2 cámaras, equipamiento en comodato por 12 meses, app, soporte y mantenimiento.";
    if (beneficioSportVigente()) {
      pago += "\n\n🎁 Beneficio de lanzamiento hasta el 31/12: *1 cámara de seguridad adicional* para el predio, también en comodato.";
    }
    out.push(pago);
    pidioPrecio = true;
  }

  // que incluye el servicio
  if (tiene(["incluye", "que recibe", "que se llevan", "equipamiento", "camaras", "nvr", "comodato", "instalan"])) {
    out.push("Incluye instalación base para *1 cancha* con *2 cámaras deportivas IP/PoE*, NVR profesional con almacenamiento local, soportes y protecciones para uso deportivo, conectividad por cable o radioenlace según el predio, app + acceso web, cartelería QR, y soporte técnico con mantenimiento. El equipamiento va en *comodato* durante los 12 meses del servicio.");
  }

  // tiempos de instalacion + requisitos
  if (tiene(["instalar", "instalacion", "tardan", "tarda", "demora", "cuanto tarda", "cuantos dias"])) {
    out.push("La instalación depende de la cantidad de canchas: con *4 canchas* estamos entre *uno y dos días*. La base es de 1 cancha con 2 cámaras, y el predio necesita conexión a Internet y factibilidad técnica (lo confirmamos en el relevamiento).");
  }

  // app
  if (tiene(["app", "aplicacion", "play store", "app store", "iphone", "android", "descargar", "celular", "web", "navegador"])) {
    out.push("La app está en *Google Play Store*. Para *iPhone* todavía no está en App Store, pero se accede desde el navegador del celular y funciona igual, con todas las funciones. También se puede usar desde la web, sin instalar nada.");
  }

  // visita / relevamiento
  if (tiene(["visita", "relevamiento", "presupuesto", "sin cargo", "sin costo", "predio", "vienen"])) {
    out.push("Sí, vamos a tu predio, te asesoramos y armamos el proyecto *sin costo alguno*. La instalación definitiva se valida justamente con ese relevamiento.");
  }

  // videos en la nube
  if (tiene(["video", "videos", "nube", "7 dias", "siete dias", "guardan", "almacen"])) {
    out.push("Los videos quedan en nuestra nube para ver online y descargar durante *7 días*.");
  }

  // recortes y edicion con IA
  if (tiene(["recorte", "recortes", "editar", "con ia", "inteligencia artificial", "redes", "compartir", "jugada", "jugadas", "qr", "jugador", "jugadores", "ver sus partidos", "ven sus partidos", "ver los partidos"])) {
    out.push("El jugador escanea el *QR del club*, se registra una sola vez y ya ve sus partidos en la cuenta. Desde la app puede hacer *recortes de jugadas*, editarlas con *IA* y compartirlas en redes o grupos de WhatsApp.");
  }

  // ampliaciones
  if (tiene(["ampliar", "mas canchas", "otra cancha", "sumar", "crecer", "varias canchas", "cuantas canchas"])) {
    out.push("Podés empezar con *una cancha* y ampliar cuando quieras: más canchas, cámaras y trabajos adicionales se cotizan aparte, según lo que necesite el club.");
  }

  return { items: out, pidioPrecio: pidioPrecio };
}

async function handleSport(from, userText, data) {
  data = data || {};
  var primero = !data.esSport;
  data.esSport = true;
  userStates.set(from, { state: "CONV", data: data });

  var r = respuestasSport(userText);
  var respuestas = r.items || [];
  var pub = referralPorTelefono.get(String(from)) || "";
  var msg = "";

  if (primero) {
    msg = "¡Hola! Soy *Cesy*, de *Systecam Sport* ⚽\n\nTe paso la página de muestra para que veas cómo se ve el sistema:\n" + SPORT_LINK + "\n\nY enseguida te llega la *propuesta comercial* en PDF 📄\n\nCualquier duda del servicio me la podés preguntar acá, sin compromiso.\n\n";
    if (respuestas.length) msg += respuestas.join("\n\n") + "\n\n";
  } else if (respuestas.length) {
    msg = respuestas.join("\n\n") + "\n\n";
  } else {
    msg = "Te dejo de nuevo la página de muestra: " + SPORT_LINK + "\n\n";
  }

  // primer contacto: aviso al grupo
  if (!sportAvisado.has(String(from))) {
    sportAvisado.add(String(from));
    var aviso = "CONSULTA SYSTECAM SPORT\n";
    aviso += "Telefono: " + from + "\n";
    aviso += "Publicacion: " + (pub || "sin dato") + "\n";
    aviso += "Consulta: \"" + String(userText || "").slice(0, 200) + "\"\n";
    aviso += "Se le enviaron el link de muestra y la propuesta comercial. Ofrecer atencion con personal del staff.";
    await encolarAviso(aviso);
  }

  // pregunto precio: ya no es solo el clic, es interes real
  if (r.pidioPrecio && !data.sportPrecioAvisado) {
    data.sportPrecioAvisado = true;
    var avisoPrecio = "PIDIO PRECIO - SYSTECAM SPORT\n";
    avisoPrecio += "Telefono: " + from + "\n";
    avisoPrecio += "Publicacion: " + (pub || "sin dato") + "\n";
    avisoPrecio += "Consulta: \"" + String(userText || "").slice(0, 200) + "\"\n";
    avisoPrecio += "Interes real: ya no es solo el clic de la publicidad. Abordarlo enseguida.";
    await encolarAviso(avisoPrecio);
  }

  data.ultimoProducto = "Systecam Sport";
  if (primero || r.pidioPrecio) {
    msg += CIERRE_PREGUNTA;
    data.cierrePendiente = true;
  }
  userStates.set(from, { state: "CONV", data: data });

  var salida = { msg: msg };
  if (primero) {
    salida.sendPDF = true;
    salida.pdfUrl = SPORT_PDF;
    salida.pdfName = "Systecam-Sport-Propuesta-Comercial.pdf";
    salida.pdfCaption = "Propuesta Comercial - SYSTECAM Sport";
  }
  return salida;
}

var FALLBACK_NO_ENTIENDO = "Disculpá, no entendí tu pregunta 🙏 Todavía estoy aprendiendo. Enseguida se pone en contacto alguien del staff.";

async function avisarLimite(from, userText) {
  try {
    var st = userStates.get(from) || { data: {} };
    var d = st.data || {};
    if (d.avisoLimite) return;
    d.avisoLimite = true;
    var pub = referralPorTelefono.get(String(from)) || "";
    var aviso = "NO PUDE RESPONDER (necesita atencion del equipo)\n";
    aviso += "Telefono: " + from + "\n";
    aviso += "Publicacion: " + (pub || "sin dato") + "\n";
    aviso += "Motivo: supero el limite de 15 mensajes por hora (cliente muy interesado, el bot lo freno)\n";
    aviso += "Consulta: \"" + String(userText || "").slice(0, 200) + "\"\n";
    aviso += "Se le aviso al cliente que escriba menu o que seguimos en un rato.";
    await encolarAviso(aviso);
  } catch (e) {
    console.error("avisarLimite:", e.message);
  }
}

async function avisarBloqueo(from, userText, veces) {
  try {
    var reg = repetidos.get(from) || {};
    if (reg.avisado) return;
    reg.avisado = true;
    repetidos.set(from, reg);
    var pub = referralPorTelefono.get(String(from)) || "";
    var aviso = "NO PUDE RESPONDER (necesita atencion del equipo)\n";
    aviso += "Telefono: " + from + "\n";
    aviso += "Publicacion: " + (pub || "sin dato") + "\n";
    aviso += "Motivo: mando el mismo mensaje " + veces + " veces seguidas (posible bot o prueba automatica); el bot dejo de responder y lo bloqueo de forma permanente\n";
    aviso += "Consulta: \"" + String(userText || "").slice(0, 200) + "\"\n";
    aviso += "Se le aviso al cliente que escriba menu para hablar con una persona.";
    await encolarAviso(aviso);
  } catch (e) {
    console.error("avisarBloqueo:", e.message);
  }
}

async function avisarNoRespondido(from, userText, motivo) {
  try {
    var st = userStates.get(from) || { data: {} };
    var d = st.data || {};
    if (d.avisoNoRespondido) return;
    d.avisoNoRespondido = true;
    var pub = referralPorTelefono.get(String(from)) || "";
    var aviso = "NO PUDE RESPONDER (necesita atencion del equipo)\n";
    aviso += "Telefono: " + from + "\n";
    aviso += "Publicacion: " + (pub || "sin dato") + "\n";
    aviso += "Motivo: " + (motivo || "no tengo informacion para responder") + "\n";
    aviso += "Consulta: \"" + String(userText || "").slice(0, 200) + "\"\n";
    aviso += "Se le aviso al cliente que un representante se contacta a la brevedad.";
    await encolarAviso(aviso);
  } catch (e) {
    console.error("avisarNoRespondido:", e.message);
  }
}

async function avisarConsulta(from, userText, resultado) {
  try {
    var msg = String((resultado && resultado.msg) || "");
    var bajo = msg.toLowerCase();
    var st = userStates.get(from) || { data: {} };
    var d = st.data || {};
    if (d.avisoConsultaEnviado) return;

    var hayPrecio = bajo.indexOf("precio") >= 0 || msg.indexOf("$") >= 0;
    var hayLista = msg.indexOf("1) *") >= 0;
    var producto = d.ultimoProducto || "";
    // se avisa por CUALQUIER consulta del cliente: solo se saltean los saludos
    // sueltos y el pedido de menu, que no son una consulta
    var charlaSuelta = esConsultaGenerica(userText) || /^\s*(menu|menú|opciones)\s*$/i.test(String(userText || ""));
    var esMenu = msg.indexOf("Selecciona que tipo de cliente") >= 0 || msg.indexOf(MAIN_MENU) >= 0;
    if (!hayPrecio && !hayLista && !producto && (charlaSuelta || esMenu)) return;

    d.avisoConsultaEnviado = true;
    var pub = referralPorTelefono.get(String(from)) || "";
    var titulo = (hayPrecio || hayLista)
      ? "PIDIO PRECIO (posible cliente, vino de publicidad)"
      : (producto ? "CONSULTA DE PRODUCTO (interes inicial)" : "CONSULTA (necesita seguimiento del equipo)");
    var aviso = titulo + "\n";
    aviso += "Telefono: " + from + "\n";
    aviso += "Publicacion: " + (pub || "sin dato") + "\n";
    aviso += "Producto: " + (producto || (hayLista ? "varias opciones (ver la respuesta del bot)" : "sin dato")) + "\n";
    aviso += "Consulta: \"" + String(userText || "").slice(0, 200) + "\"\n";
    aviso += "Respuesta del bot: \"" + String(msg).slice(0, 220) + "\"";
    await encolarAviso(aviso);
  } catch (e) {
    console.error("avisarConsulta:", e.message);
  }
}

// simulador: corre un mensaje por el flujo y devuelve la respuesta sin mandar nada a WhatsApp
app.get("/simular", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  var tel = String(req.query.tel || "5491100000001");
  var texto = String(req.query.texto || "");
  // silencio=1: corre el flujo pero no encola avisos al grupo (para pruebas)
  var silencio = String(req.query.silencio || "") === "1";
  modoSilencioso = silencio;
  var pub = String(req.query.pub || "");
  if (pub) referralPorTelefono.set(String(tel), pub);
  try {
    var r = await processMessage(tel, texto);
    // igual que en el webhook: se guarda el hilo para que el aviso lo incluya
    try {
      var est = userStates.get(tel);
      if (est && est.data) {
        est.data.ultimaConsulta = String(texto || "").slice(0, 300);
        est.data.ultimaRespuesta = String((r && r.msg) || "").slice(0, 300);
        userStates.set(tel, est);
      }
    } catch (e) { console.error("hilo sim:", e.message); }
    res.json({ ok: true, respuesta: (r && r.msg) || "", enviaPdf: !!(r && r.sendPDF), silencio: silencio });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get("/reset-sim", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  userStates.delete(String(req.query.tel || "5491100000001"));
  res.json({ ok: true });
});

async function processMessage(from, userText) {
  var text = normTxt(userText).replace(/^[^a-z0-9]+/, "").trim();
  var stateObj = userStates.get(from) || { state: "START", data: {} };

  // despedida del cliente: cerramos con un mensaje calido
  if (esDespedida(userText)) {
    userStates.set(from, { state: "END_NO_THANKS", data: {} });
    return { msg: FAREWELL_MSG };
  }

  // respuesta a la pregunta de cierre (1 representante / 2 finalizar)
  var datosCierre = stateObj.data || {};
  if (datosCierre.cierrePendiente) {
    var rCierre = normTxt(userText || "").trim();
    var quiereRepresentante = /^(1|uno|si|representante|asesor|persona|que me hable|hablar con alguien|me puede llamar)/.test(rCierre);
    var quiereFinalizar = /^(2|dos|no|nop|nope|finalizar|terminar|nada|nada mas)/.test(rCierre);
    if (quiereRepresentante) {
      datosCierre.cierrePendiente = false;
      var detalleOpcion = 'Eligio la opcion 1: "Que me hable un representante"';
      if (datosCierre.ultimaConsulta) detalleOpcion += ' | Venia consultando: "' + String(datosCierre.ultimaConsulta).slice(0, 200) + '"';
      userStates.set(from, { state: "CONV", data: datosCierre });
      await notificarEquipo(from, detalleOpcion, datosCierre.ultimoProducto || "", !datosCierre.cierrePorFallback);
      return { msg: "¡Perfecto! Ya le pasé tus datos al equipo y te escriben enseguida, en horario de atención de lunes a viernes de 9 a 18 y sábados de 9 a 13 😊" };
    }
    if (quiereFinalizar) {
      datosCierre.cierrePendiente = false;
      userStates.set(from, { state: "END_NO_THANKS", data: {} });
      return { msg: FAREWELL_MSG };
    }
  }

  // cierre suave (gracias, ok, listo...): se pregunta como seguir antes de cerrar
  if (esCierreSuave(userText)) {
    var dSuave = stateObj.data || {};
    dSuave.cierrePendiente = true;
    dSuave.cierrePorFallback = false;
    userStates.set(from, { state: "CONV", data: dSuave });
    return { msg: CIERRE_PREGUNTA };
  }

  // consultas de Systecam Sport (por publicidad): flujo propio, sin catalogo de ADM
  var refSport = referralPorTelefono.get(String(from)) || "";
  var estadoActual = stateObj.state || "START";
  var yaEsSport = !!(stateObj.data && stateObj.data.esSport);
  var enEstadoSport = estadoActual.indexOf("SPORT") === 0;
  var textoPlano = String(userText).trim().toLowerCase();
  var letraDeMenu = /^[a-h]$/.test(textoPlano);
  var pideMenu = /^(menu|menú|opciones|menu principal|menú principal)$/.test(textoPlano);
  if (!letraDeMenu && !pideMenu && (yaEsSport || enEstadoSport || esTemaSport(userText) || esTemaSport(refSport))) {
    if (estadoActual === "CONV" || estadoActual === "START" || enEstadoSport || yaEsSport) {
      return await handleSport(from, userText, stateObj.data || {});
    }
  }

  // lead que llega desde una publicidad de Instagram
  var refPublicidad = referralPorTelefono.get(String(from)) || "";
  var esPrimerMensaje = !stateObj.state || stateObj.state === "START";
  // mensaje precargado de la publicidad con la marca ("combos de SOUL" / "combos de EZVIZ"):
  // se responde directo con la lista de combos de esa marca, sin preguntar cual vio
  var marcaPedida = marcaCombosPedida(userText);
  if (marcaPedida) {
    var respMarca = await respuestaCombosDeMarca(from, marcaPedida, stateObj.data || {});
    if (respMarca) {
      if (esPrimerMensaje) crearSeguimiento(from, userText);
      return respMarca;
    }
  }
  // precio de la instalacion: tiene prioridad sobre la lista de camaras
  var instPrimer = await respuestaInstalacion(from, userText, stateObj.data || {});
  if (instPrimer) {
    var dInst = (userStates.get(from) || {}).data || stateObj.data || {};
    userStates.set(from, { state: "CONV", data: dInst });
    if (esPrimerMensaje) crearSeguimiento(from, userText);
    await avisarConsulta(from, userText, instPrimer);
    return instPrimer;
  }
  // piden el catalogo de camaras Ezviz en PDF: se manda el archivo
  if (pideCatalogoEzvizPdf(userText)) {
    userStates.set(from, { state: "CONV", data: stateObj.data || {} });
    if (esPrimerMensaje) crearSeguimiento(from, userText);
    return {
      msg: "¡Listo! Te envío ahora mismo el *catálogo de cámaras WiFi Ezviz* 📖 con todos los modelos.\n\nSi querés te paso el precio de algún modelo en particular 😊",
      sendPDF: true,
      pdfUrl: CATALOGO_EZVIZ_PDF,
      pdfName: "Catalogo-Camaras-Ezviz-Systecam.pdf",
      pdfCaption: "Catalogo de Camaras WiFi Ezviz - Systecam"
    };
  }
  // publicidad de instalacion de camaras WiFi Ezviz
  if (esConsultaEzvizWifi(userText)) {
    var respEzviz = await respuestaEzvizWifi(from, userText, stateObj.data || {});
    if (respEzviz) {
      if (esPrimerMensaje) crearSeguimiento(from, userText);
      return respEzviz;
    }
  }
  // si el primer mensaje trae referencia de publicidad pero es una consulta concreta
  // (ej. "cuanto cuesta la instalacion"), se sigue el flujo normal en vez del saludo seco
  if (refPublicidad && esPrimerMensaje && !isInstagramLead(userText) && !esConsultaGenerica(userText)) {
    userStates.set(from, { state: "CONV", data: { origen: "instagram", publicacion: refPublicidad } });
    crearSeguimiento(from, userText);
    await notificarEquipo(from, 'Escribio desde la publicidad: "' + String(userText || "").slice(0, 200) + '"', "", false);
    var respConcreta = await handleConversational(from, userText, { origen: "instagram", publicacion: refPublicidad });
    if (respConcreta) {
      await avisarConsulta(from, userText, respConcreta);
      return respConcreta;
    }
  }
  if (isInstagramLead(userText) || (refPublicidad && esPrimerMensaje)) {
    userStates.set(from, { state: "CONV", data: { origen: "instagram", publicacion: refPublicidad } });
    crearSeguimiento(from, userText);
    // un lead que llega por una publicidad se informa siempre al grupo
    await notificarEquipo(from, 'Escribio desde la publicidad: "' + String(userText || "").slice(0, 200) + '"', "", false);
    return { msg: saludoInstagram(refPublicidad) };
  }
  // si estaba pendiente de seguimiento y respondio, se cancela
  if (igPending.has(from)) {
    cancelarSeguimiento(from);
    igPending.delete(from);
  }
  var currentState = stateObj.state;
  var data = stateObj.data || {};
  var state = STATES[currentState];

  // END state - only respond to greetings
  if (state && state.isEnd) {
    if (esSaludoCorto(userText) || text.match(/^(hola|buenas|buen[ao]s|hi|hello|saludos|buenas tardes|buenas noches|buenos dias|buen dia|hola cesy)/)) {
      userStates.set(from, { state: "CONV", data: {} });
      return { msg: WELCOME_MSG };
    }
    if (/^(menu|menú|opciones|menu principal|menú principal)$/.test(String(userText).trim().toLowerCase())) {
      userStates.set(from, { state: "START", data: {} });
      return { msg: MAIN_MENU };
    }
    // si vuelve con una consulta de verdad, se reabre la conversacion y se responde
    if (esConsultaReal(userText)) {
      var datosVuelta = { origen: data.origen || "", publicacion: data.publicacion || "" };
      userStates.set(from, { state: "CONV", data: datosVuelta });
      if (datosVuelta.origen === "instagram" && !igPending.has(from)) {
        crearSeguimiento(from, userText, "instagram");
      }
      var resVuelta = await handleConversational(from, userText, datosVuelta);
      await avisarConsulta(from, userText, resVuelta);
      return resVuelta;
    }
    return { msg: 'Gracias por tu mensaje! Si necesitas ayuda, escribi *"hola Cesy"* para comenzar de nuevo. 😊' };
  }

  // Greeting at START
  if (currentState === "START" && (esSaludoCorto(userText) || text.match(/^(hola|buenas|buen[ao]s|hi|hello|saludos|buenas tardes|buenas noches|buenos dias|buen dia|hola cesy)/))) {
    userStates.set(from, { state: "CONV", data: {} });
    if (!igPending.has(from)) crearSeguimiento(from, userText, "whatsapp");
    return { msg: WELCOME_MSG };
  }

  // atajos: volver al menu desde el modo conversacional
  if (text === "menu" || text === "menú" || text === "opciones" || text === "menu principal" || text === "menú principal") {
    userStates.set(from, { state: "START", data: {} });
    return { msg: MAIN_MENU };
  }

  // en modo conversacional una letra suelta es una opcion del menu
  if (currentState === "CONV" && /^[a-h]$/.test(text)) {
    userStates.set(from, { state: "START", data: {} });
    currentState = "START";
    state = STATES.START;
  }

  // modo conversacional (productos)
  if (currentState === "CONV") {
    var resConv = await handleConversational(from, userText, data);
    await avisarConsulta(from, userText, resConv);
    return resConv;
  }

  // texto libre en el menu principal -> modo conversacional
  if (currentState === "START" && !/^[a-h]$/.test(text)) {
    var datosInicio = {};
    userStates.set(from, { state: "CONV", data: datosInicio });
    var resInicio = await handleConversational(from, userText, datosInicio);
    await avisarConsulta(from, userText, resInicio);
    return resInicio;
  }

  if (!state) {
    userStates.set(from, { state: "START", data: {} });
    return { msg: STATES.START.msg };
  }

  // FREE TEXT states (company name capture)
  if (state.freeText) {
    var companyName = userText.trim();
    if (companyName.length < 2) {
      return { msg: "Por favor, escriba el nombre de la empresa o CUIT para continuar. 😊" };
    }
    data.companyName = companyName;
    var nextStateName = state.next;
    userStates.set(from, { state: nextStateName, data: data });
    return { msg: buildCorpIdentifiedMsg(companyName) };
  }

  // LOOKUP state - calls lookupClient API with the phone number
  if (state.isLookup) {
    var lookupResult = await lookupClient(from);
    if (lookupResult.found) {
      // Client found - store data and go to confirmation
      data.companyName = lookupResult.short_name;
      data.legalName = lookupResult.legal_name;
      data.contact = lookupResult.contact;
      data.clientEmail = lookupResult.email;
      userStates.set(from, { state: "CORP_FOUND_CONFIRM", data: data });
      var confirmMsg = 'Entendido, elegiste la opcion "a." *Si, ya soy cliente*. Te identificamos como *' + lookupResult.contact + '* de la empresa *' + lookupResult.legal_name + '*. Estos datos son correctos?\n\na. ✅ Si, soy yo\n\nb. ❌ No, no lo soy\n\nc. ↩️ Volver al menu principal\n\nd. 👋 Finalizar conversacion';
      return { msg: confirmMsg };
    } else {
      // Client not found - fall back to manual identification
      userStates.set(from, { state: "CORP_EXISTING_FALLBACK", data: data });
      return { msg: 'Entendido, elegiste la opcion "a." *Si, ya soy cliente*. No encontramos tu numero en nuestra base de datos. Por favor identifiquese con el *nombre de la empresa* o su *CUIT*' };
    }
  }

  // DYNAMIC states (availability - needs API call)
  if (state.isDynamic) {
    var eventType = state.eventType;
    
    if (data.slots && data.slots.length > 0) {
      var letters = "abcdefghijklmnopqrstuvwxyz";
      var numSlots = data.slots.length;
      var baseIdx = numSlots < 8 ? numSlots : 8;
      var verSiguientesLetter = letters[baseIdx];
      var weekendLetter = letters[baseIdx + 1];
      var volverLetter = letters[baseIdx + 2];
      var finalizarLetter = letters[baseIdx + 3];
      
      if (text === verSiguientesLetter) {
        var lastSlot = data.slots[data.slots.length - 1];
        var newStartDate = new Date(lastSlot.startISO);
        newStartDate.setDate(newStartDate.getDate() + 1);
        
        var moreSlots = await getAvailability(eventType, newStartDate.toISOString().split("T")[0]);
        if (moreSlots.available && moreSlots.available.length > 0) {
          data.slots = moreSlots.available;
          userStates.set(from, { state: currentState, data: data });
          return { msg: buildAvailabilityMsg(data.slots, eventType) };
        } else {
          return { msg: "No hay mas fechas disponibles en las proximas dos semanas. Por favor comunicate con nuestro personal de *lunes a viernes de 9 a 18 y sabados de 9 a 13*. 📞\n\na. ↩️ Volver al menu anterior\n\nb. 👋 Finalizar conversacion" };
        }
      }
      
      if (text === weekendLetter) {
        userStates.set(from, { state: "CORP_WEEKEND", data: { companyName: data.companyName } });
        return { msg: STATES.CORP_WEEKEND.msg };
      }
      
      if (text === volverLetter) {
        userStates.set(from, { state: "CORP_IDENTIFIED", data: { companyName: data.companyName } });
        return { msg: buildCorpIdentifiedMsg(data.companyName) };
      }
      
      if (text === finalizarLetter) {
        userStates.set(from, { state: "END_FINALIZAR", data: {} });
        return { msg: FINALIZAR_MSG };
      }
      
      var selectedIndices = parseSelection(text, numSlots);
      
      if (selectedIndices.length > 0) {
        var typeWord = eventType === "trabajo" ? "Trabajo" : "Relevamiento";
        var title = typeWord + " - " + (data.companyName || "Cliente corporativo");
        var desc = typeWord + " solicitado por " + (data.companyName || "cliente corporativo") + " desde WhatsApp. Telefono: " + from;
        
        var bookedDates = [];
        var errors = [];
        
        for (var d = 0; d < selectedIndices.length; d++) {
          var slot = data.slots[selectedIndices[d]];
          var result = await createCalendarEvent(slot.startISO, slot.endISO, title, desc);
          if (result.success) {
            bookedDates.push(result.confirmationDate);
          } else {
            errors.push(slot.label);
          }
        }
        
        if (bookedDates.length > 0) {
          userStates.set(from, { state: "CORP_BOOKED", data: {} });
          // Send confirmation email
          var typeWord2 = eventType === "trabajo" ? "Trabajo" : "Relevamiento";
          var emailDates = bookedDates.join(", ");
          var emailTo = data.clientEmail || "agustin.d.gregorio@gmail.com";
          try {
            await sendBookingEmail(emailTo, data.companyName || "Cliente corporativo", typeWord2, emailDates);
          } catch (e) { console.error("Email send failed:", e.message); }
          var dayWord = bookedDates.length === 1 ? "el" : "los";
          var dateList = bookedDates.join(", ");
          var extraInfo = bookedDates.length === 1 ? "" : " (" + bookedDates.length + " dias)";
          var bookedMsg = 'Listo!! Quedo agendado para ' + dayWord + ' *' + dateList + '*' + extraInfo + '. Te enviamos la invitacion al calendario y un email de confirmacion. Si necesitas modificar algo, nuestro personal lo atendera de *lunes a viernes de 9 a 18 y sabados de 9 a 13*. 📅\n\nTe puedo ayudar con otra consulta?\n\na. 🏠 Volver al menu principal\n\nb. 👋 Finalizar conversacion';
          return { msg: bookedMsg };
        } else {
          return { msg: "Hubo un problema al agendar. Por favor comunicate con nuestro personal de *lunes a viernes de 9 a 18 y sabados de 9 a 13*. 📞\n\na. ↩️ Volver al menu anterior\n\nb. 👋 Finalizar conversacion" };
        }
      }
      
      return { msg: "Por favor, elegi una opcion valida. Podes elegir uno o mas dias separados por coma. 😊\n\n" + buildAvailabilityMsg(data.slots, eventType) };
    }
    
    var availResult = await getAvailability(eventType, new Date().toISOString().split("T")[0]);
    data.slots = availResult.available || [];
    data.eventType = eventType;
    userStates.set(from, { state: currentState, data: data });
    
    if (data.slots.length === 0) {
      return { msg: "No tengo fechas disponibles en este momento. Por favor comunicate con nuestro personal de *lunes a viernes de 9 a 18 y sabados de 9 a 13* y te ayudaran a coordinar. 📞\n\na. ↩️ Volver al menu anterior\n\nb. 👋 Finalizar conversacion" };
    }
    
    return { msg: buildAvailabilityMsg(data.slots, eventType) };
  }

  // Normal option handling (A-Z)
  var option = text.match(/^([a-z])/);
  if (option) {
    var letter = option[1];
    var nextState = state.next[letter];
    if (nextState) {
      userStates.set(from, { state: nextState, data: data });

      if (nextState === "CORP_IDENTIFIED") {
        return { msg: buildCorpIdentifiedMsg(data.companyName) };
      }

      if (nextState === "CORP_EXISTING") {
        var lookupResult2 = await lookupClient(from);
        if (lookupResult2.found) {
          data.companyName = lookupResult2.short_name;
          data.legalName = lookupResult2.legal_name;
          data.contact = lookupResult2.contact;
          data.clientEmail = lookupResult2.email;
          userStates.set(from, { state: "CORP_FOUND_CONFIRM", data: data });
          var confirmMsg2 = 'Entendido, elegiste la opcion "a." *Si, ya soy cliente*. Te identificamos como *' + lookupResult2.contact + '* de la empresa *' + lookupResult2.legal_name + '*. Estos datos son correctos?\n\na. ✅ Si, soy yo\n\nb. ❌ No, no lo soy\n\nc. ↩️ Volver al menu principal\n\nd. 👋 Finalizar conversacion';
          return { msg: confirmMsg2 };
        } else {
          userStates.set(from, { state: "CORP_EXISTING_FALLBACK", data: data });
          return { msg: 'Entendido, elegiste la opcion "a." *Si, ya soy cliente*. No encontramos tu numero en nuestra base de datos. Por favor identifiquese con el *nombre de la empresa* o su *CUIT*' };
        }
      }
      var next = STATES[nextState];
      if (next) {
        var resultObj = { msg: next.msg, sendPDF: next.sendPDF || false, pdfUrl: next.pdfUrl, pdfName: next.pdfName, pdfCaption: next.pdfCaption, sendVideo: next.sendVideo || false, videoUrl: next.videoUrl, videoCaption: next.videoCaption };
        
        if (next.isDynamic) {
          var eventType2 = next.eventType;
          var availResult2 = await getAvailability(eventType2, new Date().toISOString().split("T")[0]);
          data.slots = availResult2.available || [];
          data.eventType = eventType2;
          userStates.set(from, { state: nextState, data: data });
          
          if (data.slots.length === 0) {
            return { msg: "No tengo fechas disponibles en este momento. Por favor comunicate con nuestro personal de *lunes a viernes de 9 a 18 y sabados de 9 a 13* y te ayudaran a coordinar. 📞\n\na. ↩️ Volver al menu anterior\n\nb. 👋 Finalizar conversacion" };
          }
          
          return { msg: buildAvailabilityMsg(data.slots, eventType2) };
        }
        
        return resultObj;
      }
    }
  }

  var hintMsg = "Por favor, elegi una opcion valida (a, b, c, etc.) 😊\n\n" + state.msg;
  return { msg: hintMsg };
}

// ============ WEBHOOK ENDPOINTS ============

app.get("/webhook", function(req, res) {
  var mode = req.query["hub.mode"];
  var token = req.query["hub.verify_token"];
  var challenge = req.query["hub.challenge"];
  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("Webhook verificado OK");
    res.status(200).send(challenge);
  } else {
    res.status(403).send("Forbidden");
  }
});

var BUILD_TAG = "prefijo-marca-1";
var mensajesEntrantes = [];

app.get("/recent", function (req, res) {
  res.json({ build: BUILD_TAG, total: mensajesEntrantes.length, mensajes: mensajesEntrantes.slice(-25).reverse() });
});

app.get("/probe", async function (req, res) {
  var out = {};
  var t = process.env.CESY_PAT || "";
  async function test(nombre, url) {
    try {
      var r = await fetch(url, { headers: { "Accept": "application/json", "Authorization": "Bearer " + t } });
      out[nombre] = r.status;
    } catch (e) { out[nombre] = "err"; }
  }
  await test("adm_item", ADM_REST + "ItemBase?limit=1");
  await test("cesy_log", "https://base44.app/api/apps/6a62196e2adcb0256123773e/entities/ConversationLog?limit=1");
  out.largo_token = t.length;
  res.json(out);
});

app.get("/test-lead", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  var tel = String(req.query.tel || "");
  var min = parseInt(req.query.min || "31", 10);
  if (!tel) return res.status(400).json({ error: "falta tel" });
  var d = await leerSeguimientos();
  d.lista.push({
    telefono: tel,
    origen: "prueba",
    estado: "pendiente",
    fecha_lead: new Date(Date.now() - min * 60000).toISOString(),
    mensaje_inicial: "lead de prueba"
  });
  await guardarSeguimientos(d.id, d.lista);
  res.json({ ok: true, total: d.lista.length });
});

app.get("/encolar", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  var texto = String(req.query.texto || "");
  if (!texto) return res.status(400).json({ error: "falta texto" });
  await encolarAviso(texto);
  res.json({ ok: true });
});

app.get("/avisos", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  var d = await leerAvisos();
  if (String(req.query.marcar || "") === "1") {
    for (var i = 0; i < d.lista.length; i++) d.lista[i].enviado = true;
    await guardarAvisos(d.id, d.lista);
    return res.json({ ok: true, marcados: d.lista.length });
  }
  var tel = String(req.query.tel || "");
  if (tel) {
    var encontrados = d.lista.filter(function (a) { return String(a.texto || "").indexOf(tel) >= 0; });
    return res.json({ ok: true, encontrados: encontrados.length, avisos: encontrados });
  }
  var pend = d.lista.filter(function (a) { return !a.enviado; });
  res.json({ ok: true, hay: pend.length > 0, cantidad: pend.length, pendientes: pend });
});

app.get("/diag-aviso", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  var d = await leerAvisos();
  var lista = (d.lista || []).map(recortarAviso).slice(-20);
  lista.push(recortarAviso({ id: "diag", texto: "DIAGNOSTICO (ignorar)", ts: new Date().toISOString(), enviado: true }));
  var cuerpo = JSON.stringify({ clave: AVISOS_CLAVE, valor: JSON.stringify(lista) });
  var out = { id: d.id, items: d.lista.length, tam: cuerpo.length };
  try {
    var r = d.id
      ? await fetch(ADM_REST + "ConfiguracionSistema/" + d.id, { method: "PUT", headers: authHeaders(), body: cuerpo })
      : await fetch(ADM_REST + "ConfiguracionSistema", { method: "POST", headers: authHeaders(), body: cuerpo });
    out.status = r.status;
    out.respuesta = String(await r.text()).slice(0, 300);
  } catch (e) { out.error = e.message; }
  res.json(out);
});

app.get("/cron", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  var dry = String(req.query.dry || "") === "1";
  var d = await leerSeguimientos();
  var ahora = Date.now();
  var hechos = [];
  for (var i = 0; i < d.lista.length; i++) {
    var l = d.lista[i];
    if (l.estado !== "pendiente") continue;
    var min = Math.floor((ahora - new Date(l.fecha_lead).getTime()) / 60000);
    if (min < SEG_MINUTOS) continue;
    if (min > SEG_LIMITE) {
      if (!dry) l.estado = "vencido";
      hechos.push({ telefono: l.telefono, minutos: min, accion: "vencido" });
      continue;
    }
    if (dry) {
      hechos.push({ telefono: l.telefono, minutos: min, accion: "enviaria" });
      continue;
    }
    var envio = await enviarSeguimientoWA(l.telefono);
    if (envio.ok) {
      l.estado = "enviado";
      l.fecha_envio = new Date().toISOString();
      hechos.push({ telefono: l.telefono, minutos: min, accion: "enviado" });
    } else {
      l.nota = "error de envio: " + (envio.error || "desconocido");
      hechos.push({ telefono: l.telefono, minutos: min, accion: "error", error: envio.error });
    }
  }
  if (!dry) await guardarSeguimientos(d.id, d.lista);
  res.json({ ok: true, dry: dry, total: d.lista.length, hechos: hechos });
});

app.get("/bloqueados", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  await cargarBloqueados();
  var lista = [];
  bloqueados.forEach(function (v, tel) { lista.push({ tel: tel, fecha: (v && v.fecha) || "", veces: (v && v.veces) || 0, motivo: (v && v.motivo) || "" }); });
  res.json({ build: BUILD_TAG, total: lista.length, bloqueados: lista });
});

app.get("/bloquear", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  await cargarBloqueados();
  var tel = String(req.query.tel || "").replace(/[^0-9]/g, "");
  if (!tel) return res.status(400).json({ ok: false, error: "falta tel" });
  bloqueados.set(tel, { fecha: new Date().toISOString(), veces: 0, motivo: String(req.query.motivo || "bloqueado a mano por el equipo").slice(0, 120) });
  await guardarBloqueados();
  res.json({ ok: true, tel: tel, total: bloqueados.size });
});

app.get("/desbloquear", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  await cargarBloqueados();
  var tel = String(req.query.tel || "").replace(/[^0-9]/g, "");
  if (!tel) return res.status(400).json({ ok: false, error: "falta tel" });
  var estaba = bloqueados.delete(tel);
  await guardarBloqueados();
  res.json({ ok: true, tel: tel, estabaBloqueado: estaba, total: bloqueados.size });
});

async function leerConfigPorClave(clave) {
  try {
    var r = await fetch(ADM_REST + "ConfiguracionSistema?limit=200", { headers: authHeaders() });
    var j = await r.json();
    var arr = Array.isArray(j) ? j : (j.items || []);
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].clave === clave) {
        var v = [];
        try { v = JSON.parse(arr[i].valor || "[]"); } catch (e) { v = []; }
        return { id: arr[i].id, lista: v };
      }
    }
  } catch (e) {
    console.error("leerConfigPorClave " + clave + ":", e.message);
  }
  return { id: null, lista: [] };
}

// reporte del dia para el equipo: mensajes recibidos, avisos y leads, sin numeros de prueba
app.get("/reporte", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  var desde = String(req.query.desde || "");
  if (!desde) {
    var ahora = new Date();
    var ar = new Date(ahora.getTime() - 3 * 3600000);
    desde = ar.toISOString().slice(0, 10);
  }
  var reg = await leerConfigPorClave("registro_mensajes");
  var avs = await leerConfigPorClave("avisos_grupo");
  var seg = await leerConfigPorClave("seguimientos_ig");

  function esTelDeTest(t) {
    var tel = String(t || "");
    if (esNumeroDeTest(tel)) return true;
    return bloqueados.has(tel);
  }

  var mensajes = (reg.lista || []).filter(function (m) {
    return m && String(m.t || "") >= desde && !esTelDeTest(m.telefono);
  });
  var avisos = (avs.lista || []).filter(function (a) {
    return a && String(a.ts || "") >= desde;
  });
  var leads = (seg.lista || []).filter(function (l) {
    return l && String(l.fecha_lead || "") >= desde;
  });

  var telefonos = {};
  mensajes.forEach(function (m) { telefonos[String(m.telefono)] = (telefonos[String(m.telefono)] || 0) + 1; });

  res.json({
    build: BUILD_TAG,
    desde: desde,
    mensajes_total: mensajes.length,
    telefonos: Object.keys(telefonos).map(function (t) { return { telefono: t, mensajes: telefonos[t] }; }),
    mensajes: mensajes,
    avisos_total: avisos.length,
    avisos: avisos.map(function (a) { return { ts: a.ts, enviado: !!a.enviado, texto: String(a.texto || "").slice(0, 400) }; }),
    leads_total: leads.length,
    leads: leads
  });
});

app.get("/catalogo", async function (req, res) {
  if (String(req.query.clave || "") !== CRON_KEY) return res.status(403).json({ error: "no autorizado" });
  var a = await restList("ItemBase", 300);
  var b = await restList("ItemBase", 1000);
  var c = await restListAll("ItemBase", 200);
  var cat = await fetchCatalog();
  var prods = (cat && cat.productos) || [];
  var ez = prods.filter(function (p) { return normTxt(p.marca || "").indexOf("ezviz") >= 0; });
  var cams = ez.filter(esCamaraWifiEzviz);
  res.json({
    build: BUILD_TAG,
    filas_300: a ? a.length : null,
    filas_1000: b ? b.length : null,
    filas_paginado: c ? c.length : null,
    catalogo_productos: prods.length,
    ezviz: ez.length,
    ezviz_wifi: cams.length,
    camaras: cams.map(function (p) { return p.descripcion; })
  });
});

app.get("/version", function (req, res) {
  var envs = Object.keys(process.env).filter(function (k) {
    return /^(BASE44_PAT|CESY_PAT|CESY_KEY|META_WHATSAPP_TOKEN|BASE44_API_KEY)$/.test(k);
  });
  res.json({ build: BUILD_TAG, envs: envs, cesy: !!process.env.CESY_PAT, pat: !!process.env.BASE44_PAT });
});

app.post("/webhook", async function(req, res) {
  res.status(200).send("OK");
  try {
    var body = req.body;
    if (body.object !== "whatsapp_business_account") return;
    var entry = body.entry && body.entry[0];
    var change = entry && entry.changes && entry.changes[0];
    var value = change && change.value;
    var messages = value && value.messages;
    if (!messages || messages.length === 0) return;
    var message = messages[0];
    var from = message.from;
    // ecos: Meta devuelve como "mensaje" lo que manda el propio negocio. Nunca es un cliente.
    var numeroPropio = (value.metadata && value.metadata.display_phone_number) ? String(value.metadata.display_phone_number).replace(/[^0-9]/g, "") : "";
    if (numeroPropio && String(from).replace(/[^0-9]/g, "") === numeroPropio) {
      console.log("Eco de mensaje propio ignorado: " + from);
      return;
    }
    modoSilencioso = false; // el silencio es solo para pruebas, nunca para clientes reales
    var msgType = message.type;
    var userText = "";
    if (msgType === "text") {
      userText = (message.text && message.text.body) || "";
    }
    // referencia de la publicacion de Instagram/Facebook (cuando el cliente llega desde un anuncio)
    if (message.referral) {
      var ref = message.referral;
      var ctx = ref.ads_context_data || {};
      var etiqueta = ref.headline || ctx.ad_title || ref.source_id || "";
      var detalle = {
        titulo: String(etiqueta || "").slice(0, 160),
        cuerpo: String(ref.body || ctx.ad_body || "").slice(0, 200),
        url: String(ref.source_url || "").slice(0, 300),
        tipo: String(ref.source_type || "").slice(0, 40),
        post: String(ctx.post_id || ref.source_id || "").slice(0, 60),
        clid: String(ref.ctwa_clid || "").slice(0, 80)
      };
      referralDetalle.set(String(from), detalle);
      if (etiqueta) referralPorTelefono.set(String(from), detalle.titulo);
      console.log("Referral de " + from + ": " + JSON.stringify(detalle));
    }
    // se registra todo lo que entra, sea texto o no (sirve para codigos de verificacion)
    var crudo = userText || ("[" + msgType + "] " + JSON.stringify(message).slice(0, 600));
    console.log("Mensaje de " + from + " (" + msgType + "): " + crudo);
    mensajesEntrantes.push({ at: new Date().toISOString(), from: from, tipo: msgType, texto: crudo });
    if (mensajesEntrantes.length > 50) mensajesEntrantes.shift();
    guardarMensajeCrudo(from, crudo);
    if (msgType === "image") {
      // manda la foto de un producto: se le ofrece la tienda, donde lo ve con imagenes y detalles
      try {
        var estFoto = userStates.get(from) || { state: "CONV", data: {} };
        var dFoto = estFoto.data || {};
        if (!dFoto.fotoTiendaOfrecida) {
          dFoto.fotoTiendaOfrecida = true;
          userStates.set(from, { state: estFoto.state || "CONV", data: dFoto });
          await sendWhatsApp(from, "Te paso el link de nuestra Tienda Nube: https://systecam.mitiendanube.com/productos\n\nAhí ves cada producto con sus imágenes, características y precio 😊");
        }
      } catch (e) {
        console.error("foto:", e.message);
      }
      console.log("Imagen respondida con la tienda");
      return;
    }
    if (msgType !== "text") {
      // audios, videos, documentos o stickers: se pide que lo escriban y se avisa al grupo
      var tiposConRespuesta = ["audio", "video", "document", "sticker", "unsupported"];
      if (tiposConRespuesta.indexOf(msgType) >= 0) {
        try {
          var estNoTexto = userStates.get(from) || { state: "CONV", data: {} };
          var dNoTexto = estNoTexto.data || {};
          if (!dNoTexto.noTextoAvisado) {
            dNoTexto.noTextoAvisado = true;
            // la pregunta que se le hace ofrece 1) staff 2) finalizar: se deja armada la respuesta
            dNoTexto.cierrePendiente = true;
            dNoTexto.cierrePorFallback = true;
            userStates.set(from, { state: estNoTexto.state || "CONV", data: dNoTexto });
            await sendWhatsApp(from, "Solo puedo responder preguntas escritas 😊 ¿Querés que te derive con alguien del staff?\n\n1) Hablar con alguien del staff\n2) Finalizar la conversación");
            await avisarNoRespondido(from, "[" + msgType + "]", "mando un mensaje que no es texto (" + msgType + ")");
          }
        } catch (e) {
          console.error("no texto:", e.message);
        }
      }
      console.log("Tipo ignorado: " + msgType);
      return;
    }
    if (!userText) return;

    // barrera anti-bot: mismo mensaje repetido mas de 5 veces seguidas -> bloqueo permanente
    await cargarBloqueados();
    var rep = revisarRepeticion(from, userText);
    if (rep.accion === "bloqueado") {
      // "menu" siempre funciona, aunque el numero este bloqueado (por si es una persona real)
      if (!/^(menu|men\u00fa)$/.test(String(userText).trim().toLowerCase())) {
        console.log("Ignorado (numero bloqueado): " + from);
        return;
      }
      bloqueados.delete(String(from));
      await guardarBloqueados();
      console.log("Bloqueo levantado por escribir menu: " + from);
    }
    if (rep.accion === "bloquear") {
      await bloquearNumero(from, rep.veces);
      console.log("Bloqueado para siempre por repetir el mismo mensaje " + rep.veces + " veces: " + from);
      try { await sendWhatsApp(from, MENSAJE_BLOQUEO); } catch (e) { console.error("msg bloqueo:", e.message); }
      await avisarBloqueo(from, userText, rep.veces);
      return;
    }

    // Staff members get a report of recent client interactions
    if (STAFF_PHONES.indexOf(from) !== -1) {
      console.log("Staff message detected from " + from + " - sending report");
      var report = buildStaffReport();
      sendWhatsApp(from, report).catch(function(err) {
        console.error("Error sending staff report:", err.message);
      });
      return;
    }

    var result = await processMessage(from, userText);
    // se guarda el hilo (consulta del cliente + respuesta del bot) para que el aviso al grupo lo incluya
    try {
      var estHilo = userStates.get(from);
      if (estHilo && estHilo.data) {
        estHilo.data.ultimaConsulta = String(userText || "").slice(0, 300);
        estHilo.data.ultimaRespuesta = String((result && result.msg) || "").slice(0, 300);
        userStates.set(from, estHilo);
      }
    } catch (e) { console.error("guardar hilo:", e.message); }
    if (result && result.msg) {
      console.log("RESP a " + from + ": " + String(result.msg).slice(0, 600));
      await sendWhatsApp(from, result.msg);
    }
    if (result && result.sendPDF) {
      await sendWhatsAppDocument(from, result.pdfUrl, result.pdfName, result.pdfCaption);
    }
    if (result && result.sendVideo) {
      await sendWhatsAppVideo(from, result.videoUrl, result.videoCaption);
    }
    // Log the conversation for Karen notifications
    var currentState = userStates.get(from);
    var stateName = currentState ? currentState.state : '';
    var clientName = currentState && currentState.data ? (currentState.data.companyName || currentState.data.contact || '') : '';
    logConversation(from, userText, result.msg || '', stateName, clientName);
    sendKarenNotification(from, userText, result.msg || '', stateName, clientName);
    addInteraction(from, userText, result.msg || '', stateName);
    console.log("Respuesta enviada a " + from);
  } catch (err) {
    console.error("Error: " + err.message);
  }
});

var PORT = process.env.PORT || 3000;
app.listen(PORT, function() {
  console.log("Systecam webhook corriendo en puerto " + PORT);
});
