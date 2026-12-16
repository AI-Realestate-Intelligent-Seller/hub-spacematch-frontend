/* SpaceMatch "Trusted Local Pros" widget for spacematchinc.com.
 *
 *   <div id="sm-trusted-pros"></div>
 *   <script src="https://<hub address>/embed/trusted-pros.js" data-target="#sm-trusted-pros" async></script>
 *
 * Lists the pros an admin marked "Show on website" (GET /api/v1/public/pros). A pro's phone, email and
 * website stay hidden until the visitor leaves a name and an email or phone (POST /api/v1/public/pro-contact);
 * each request is a lead in the Hub inbox. Optional: data-api="https://<api origin>" (default: where this
 * script is served from), data-category="Lenders" (show one category only).
 * Drawn inside a shadow root, so the website's styles and this widget's never mix.
 */
(function () {
  "use strict";
  var script = document.currentScript;
  var attr = function (k) { return (script && script.getAttribute("data-" + k)) || ""; };
  var origin = (attr("api") || (script && script.src ? new URL(script.src).origin : location.origin)).replace(/\/$/, "");
  var API = origin + "/api/v1/public";
  var only = attr("category");
  var KEY = "sm-pros-visitor";

  var host = (attr("target") && document.querySelector(attr("target"))) || (function () {
    var d = document.createElement("div");
    script && script.parentNode ? script.parentNode.insertBefore(d, script) : document.body.appendChild(d);
    return d;
  })();
  var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;

  var CSS = [
    ":host{all:initial;display:block}",
    ".w{font:15px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#1c1917}",
    ".bar{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}",
    ".bar input{flex:1 1 220px;min-width:0;padding:10px 12px;border:1px solid #d6d3d1;border-radius:10px;font:inherit}",
    ".chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 18px}",
    ".chip{padding:6px 12px;border:1px solid #d6d3d1;border-radius:999px;background:#fff;font:inherit;font-size:13px;cursor:pointer}",
    ".chip[aria-pressed=true]{background:#0A0A0A;border-color:#0A0A0A;color:#fff}",
    "h3{font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#78716c;margin:22px 0 10px}",
    ".grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}",
    ".card{border:1px solid #e7e5e4;border-radius:14px;padding:16px;background:#fff;display:flex;flex-direction:column;gap:6px}",
    ".name{font-weight:650;font-size:16px}.co{color:#57534e}.meta{color:#78716c;font-size:13px}",
    ".pref{align-self:flex-start;font-size:11px;font-weight:650;color:#7a5a25;background:#f5ecdc;border-radius:999px;padding:2px 8px}",
    "button.go{margin-top:auto;align-self:flex-start;padding:9px 14px;border:0;border-radius:10px;background:#9C7434;color:#fff;font:inherit;font-weight:600;cursor:pointer}",
    "button.go[disabled]{opacity:.6;cursor:default}",
    "form{display:grid;gap:8px;margin-top:6px}",
    "form input,form textarea{padding:9px 11px;border:1px solid #d6d3d1;border-radius:9px;font:inherit;width:100%;box-sizing:border-box}",
    "form textarea{min-height:60px;resize:vertical}",
    ".hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}",
    ".err{color:#b91c1c;font-size:13px}.note{color:#78716c;font-size:12px}",
    ".contact{display:grid;gap:4px;margin-top:6px;padding:10px 12px;border-radius:10px;background:#f5f5f4}",
    ".contact a{color:#0A0A0A;font-weight:600;overflow-wrap:anywhere}",
    ".empty{color:#78716c}",
  ].join("");

  var el = function (tag, props, kids) {
    var n = document.createElement(tag);
    for (var k in props || {}) {
      if (k === "text") n.textContent = props[k];
      else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), props[k]);
      else n.setAttribute(k, props[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  };
  var saved = function () { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; } };

  var state = { pros: [], q: "", cat: only || "" };
  var wrap = el("div", { class: "w" });
  root.appendChild(el("style", { text: CSS }));
  root.appendChild(wrap);
  wrap.appendChild(el("p", { class: "empty", text: "Loading pros…" }));

  fetch(API + "/pros").then(function (r) {
    if (!r.ok) throw new Error();
    return r.json();
  }).then(function (d) {
    state.pros = (d.items || []).filter(function (p) { return !only || p.category === only; });
    draw();
  }).catch(function () {
    wrap.replaceChildren(el("p", { class: "empty", text: "Our pros list isn't available right now. Please try again later." }));
  });

  function draw() {
    var cats = [];
    state.pros.forEach(function (p) { if (cats.indexOf(p.category) < 0) cats.push(p.category); });
    var search = el("input", { type: "search", placeholder: "Search by name, service, area or language", "aria-label": "Search pros",
      oninput: function (e) { state.q = e.target.value; drawList(); } });
    search.value = state.q;
    var chips = only ? null : el("div", { class: "chips", role: "group", "aria-label": "Categories" },
      [""].concat(cats).map(function (c) {
        return el("button", { type: "button", class: "chip", "aria-pressed": String(state.cat === c), text: c || "All",
          onclick: function () { state.cat = c; draw(); } });
      }));
    var list = el("div");
    wrap.replaceChildren(el("div", { class: "bar" }, [search]), chips || el("span"), list);
    function drawList() {
      var ql = state.q.toLowerCase();
      var rows = state.pros.filter(function (p) {
        return (!state.cat || p.category === state.cat) &&
          (!ql || [p.name, p.company, p.category, p.subcategory, p.areas, p.languages].join(" ").toLowerCase().indexOf(ql) >= 0);
      });
      if (!rows.length) { list.replaceChildren(el("p", { class: "empty", text: "No pros match that search." })); return; }
      var kids = [];
      cats.forEach(function (c) {
        var inCat = rows.filter(function (p) { return p.category === c; });
        if (!inCat.length) return;
        kids.push(el("h3", { text: c }));
        kids.push(el("div", { class: "grid" }, inCat.map(card)));
      });
      list.replaceChildren.apply(list, kids);
    }
    drawList();
  }

  function card(p) {
    var box = el("div", { class: "card" }, [
      p.preferred ? el("span", { class: "pref", text: "Preferred" }) : null,
      el("div", { class: "name", text: p.name }),
      p.company && p.company !== p.name ? el("div", { class: "co", text: p.company }) : null,
      p.subcategory ? el("div", { class: "meta", text: p.subcategory }) : null,
      p.areas ? el("div", { class: "meta", text: "Areas: " + p.areas }) : null,
      p.languages ? el("div", { class: "meta", text: "Languages: " + p.languages }) : null,
    ]);
    if (p.hasContact) {
      var go = el("button", { type: "button", class: "go", text: "Get contact info", onclick: function () { go.remove(); box.appendChild(form(p)); } });
      box.appendChild(go);
    }
    return box;
  }

  function form(p) {
    var me = saved();
    var f = el("form", { novalidate: "" });
    var input = function (name, type, label, value, auto) {
      var i = el("input", { name: name, type: type, placeholder: label, "aria-label": label, autocomplete: auto });
      i.value = value || "";
      return i;
    };
    var name = input("fullName", "text", "Your name", me.fullName, "name");
    var email = input("email", "email", "Email", me.email, "email");
    var phone = input("phone", "tel", "Phone", me.phone, "tel");
    var need = el("textarea", { name: "need", placeholder: "What do you need help with? (optional)", "aria-label": "What do you need help with?" });
    var hp = el("div", { class: "hp", "aria-hidden": "true" }, [el("input", { name: "website", tabindex: "-1", autocomplete: "off" })]);
    var err = el("div", { class: "err", role: "alert" });
    var send = el("button", { type: "submit", class: "go", text: "Show contact info" });
    f.append(name, email, phone, need, hp, err, send,
      el("div", { class: "note", text: "We'll share this pro's details right away. A SpaceMatch agent may follow up to help." }));
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      err.textContent = "";
      if (name.value.trim().length < 2) { err.textContent = "Please add your name."; return; }
      if (!email.value.trim() && !phone.value.trim()) { err.textContent = "Please add an email or a phone number."; return; }
      send.disabled = true;
      send.textContent = "One moment…";
      var body = { id: p.id, fullName: name.value, email: email.value, phone: phone.value, need: need.value,
        website: f.querySelector("[name=website]").value, page: location.href.slice(0, 300) };
      fetch(API + "/pro-contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (r) {
          if (!r.ok) throw new Error((r.d.error && r.d.error.message) || "Something went wrong. Please try again.");
          try { localStorage.setItem(KEY, JSON.stringify({ fullName: name.value.trim(), email: email.value.trim(), phone: phone.value.trim() })); } catch (x) { /* private mode */ }
          f.replaceWith(contact(r.d.contact || {}));
        })
        .catch(function (x) {
          err.textContent = x.message || "Something went wrong. Please try again.";
          send.disabled = false;
          send.textContent = "Show contact info";
        });
    });
    setTimeout(function () { (me.fullName ? send : name).focus(); }, 0);
    return f;
  }

  function contact(c) {
    var rows = [];
    if (c.phone) rows.push(el("a", { href: "tel:" + c.phone.replace(/[^\d+]/g, ""), text: c.phone }));
    if (c.email) rows.push(el("a", { href: "mailto:" + c.email, text: c.email }));
    if (c.website) {
      var href = /^https?:\/\//i.test(c.website) ? c.website : "https://" + c.website;
      rows.push(el("a", { href: href, target: "_blank", rel: "noopener", text: c.website.replace(/^https?:\/\//i, "") }));
    }
    if (!rows.length) rows.push(el("span", { text: "Thanks! A SpaceMatch agent will connect you." }));
    return el("div", { class: "contact" }, rows);
  }
})();
