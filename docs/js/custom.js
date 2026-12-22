// Run fn on each page: the theme sends document$ on the first load and
// after each instant navigation. Without it, run fn once when the page is
// ready. Each fn must do nothing if its element is missing or done.
function onEachPage(fn) {
  if (window.document$ && typeof window.document$.subscribe === "function") window.document$.subscribe(fn);
  else if (document.readyState !== "loading") fn();
  else document.addEventListener("DOMContentLoaded", fn);
}

// How-it-works animated pipeline: auto-advance the steps, clickable.
(function () {
  // per-step accent in muted graphite tones: postgres, pgsync, pgsync,
  // pgsync-pro, elasticsearch.
  var COLORS = ["#8fa3bf", "#a3b4c8", "#b4c3d6", "#9db8ac", "#c9d3e0"];
  // per-step hold; the two code-dense steps (SQL, JSON) get longer to read.
  var DURATIONS = ["4.6s", "6.6s", "6.6s", "5.2s", "5.2s"];
  function initPipeline() {
    var pl = document.getElementById("pl");
    if (!pl || pl.dataset.init) return;
    pl.dataset.init = "1";
    var steps = [].slice.call(pl.querySelectorAll(".pl-step"));
    var panels = [].slice.call(pl.querySelectorAll(".pl-panel"));
    var packet = pl.querySelector("#pl-packet");
    var fill = pl.querySelector("#pl-fill");
    var i = 0;
    var packetTimer;
    function movePacket() {
      var s = steps[i];
      if (packet && s) packet.style.left = (s.offsetLeft + s.offsetWidth / 2) + "px";
    }
    // show the pulse, glide it to the active step, then fade it out on arrival
    // so the dot never rests on top of the pill label.
    function pulsePacket() {
      if (!packet) return;
      packet.style.opacity = "1";
      movePacket();
      clearTimeout(packetTimer);
      packetTimer = setTimeout(function () { packet.style.opacity = "0"; }, 650);
    }
    function show(n) {
      i = (n + panels.length) % panels.length;
      pl.style.setProperty("--pl-accent", COLORS[i] || "#8fa3bf");
      pl.style.setProperty("--pl-dur", DURATIONS[i] || "4.6s");
      steps.forEach(function (s, k) { s.classList.toggle("is-active", k === i); });
      panels.forEach(function (p, k) { p.classList.toggle("is-active", k === i); });
      pulsePacket();
      // restart the progress bar; its animationend drives the next step, so
      // pausing it on hover (CSS) pauses advancement too.
      if (fill) { fill.style.animation = "none"; void fill.offsetWidth; fill.style.animation = ""; }
    }
    if (fill) fill.addEventListener("animationend", function () { show(i + 1); });
    steps.forEach(function (s) {
      s.addEventListener("click", function () { show(+s.dataset.i); });
    });
    window.addEventListener("resize", movePacket);
    show(0);
  }
  onEachPage(initPipeline);
})();

// Home page live playground: a small book table, the PGSync pipe, the
// search document, the monitor and a search box share one state. A write in
// the table moves a packet through the pipe, updates the document, adds an
// event to the monitor and changes the search results. Nothing leaves the
// page: this is a simulation. If the visitor turns off motion, the monitor
// does not tick, but each write still updates every panel.
(function () {
  var POOL = [
    { title: "Fahrenheit 451", author: "Ray Bradbury", tags: ["censorship", "fire", "books", "state", "dystopia", "future"] },
    { title: "Frankenstein", author: "Mary Shelley", tags: ["monster", "science", "creation", "creator", "grief"] },
    { title: "The Old Man and the Sea", author: "Ernest Hemingway", tags: ["sea", "fish", "fisherman", "struggle", "old"] },
    { title: "Dune", author: "Frank Herbert", tags: ["desert", "planet", "empire", "prophecy", "war", "future"] }
  ];
  var START = [
    { id: 1, title: "Nineteen Eighty Four", author: "George Orwell", v: 3, tags: ["rebellion", "surveillance", "state", "control", "dystopia", "freedom"] },
    { id: 2, title: "The Odyssey", author: "Homer", v: 1, tags: ["journey", "home", "war", "sea", "hero", "return"] },
    { id: 3, title: "Moby Dick", author: "Herman Melville", v: 2, tags: ["whale", "sea", "obsession", "captain", "revenge", "monster"] },
    { id: 4, title: "Brave New World", author: "Aldous Huxley", v: 1, tags: ["dystopia", "control", "state", "pleasure", "future", "society"] }
  ];
  // Words that point to a topic. The real product uses embeddings; this
  // list only makes the demo behave like a search by meaning.
  var SYN = {
    watchful: "surveillance", watch: "surveillance", watched: "surveillance", spy: "surveillance", spying: "surveillance",
    government: "state", regime: "state", revolt: "rebellion", uprising: "rebellion", voyage: "journey", trip: "journey",
    travel: "journey", ocean: "sea", sail: "sea", sailor: "sea", creature: "monster", beast: "monster", burned: "fire",
    burn: "fire", burning: "fire", banned: "censorship", censored: "censorship", sand: "desert", soldier: "war",
    battle: "war", scientist: "science", obsessed: "obsession", fishing: "fish", fisherman: "fish", galaxy: "planet",
    space: "planet", utopia: "dystopia", happiness: "pleasure"
  };
  var PRESETS = ["a rebellion against a watchful state", "a voyage home after war", "an obsession with a sea creature", "books burned by the government"];
  var NOISE = ["public.review", "public.book_author", "public.author", "public.rating"];
  var BARS = 60;
  var ICON_TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
  var ICON_BOLT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
  var ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function sqlStr(s) { return "'" + String(s).replace(/'/g, "''") + "'"; }
  function stamp(ageMs) {
    var d = new Date(Date.now() - (ageMs || 0));
    function p(n, w) { return String(n).padStart(w || 2, "0"); }
    return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()) + "." + p(d.getMilliseconds(), 3);
  }
  function restart(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function initPlayground() {
    var root = document.getElementById("pgl");
    if (!root || root.dataset.init) return;
    root.dataset.init = "1";
    var searchRoot = document.getElementById("pgs");
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

    var books = START.map(function (b) { return Object.assign({}, b); });
    var sel = 1, lsn = 0x1A2B3C, sent = 98412, secs = 754, burstUntil = 0, timer = null;
    var bars = [], you = [];
    for (var k = 0; k < BARS; k++) bars.push(25 + Math.round(Math.random() * 30));

    root.innerHTML =
      '<div class="pgl__bar">' +
        '<span class="pgl__title"><span class="pgl__live" aria-hidden="true"></span>Live playground</span>' +
        '<span class="pgl__sql" data-p="sql">SELECT id, title, author FROM book;</span>' +
        '<button type="button" class="pgl__btn" data-p="insert">+ Insert row</button>' +
        '<button type="button" class="pgl__btn" data-p="burst">' + ICON_BOLT + '<span>Burst 500 writes</span></button>' +
      '</div>' +
      '<div class="pgl__grid">' +
        '<div class="pgl__pane">' +
          '<div class="pgl__head"><b>PostgreSQL <span>· public.book</span></b><span>Click a cell to edit. Press Enter.</span></div>' +
          '<div class="pgl__row pgl__row--head" aria-hidden="true"><span>ID</span><span>TITLE</span><span>AUTHOR</span><span></span></div>' +
          '<div data-p="rows"></div>' +
        '</div>' +
        '<div class="pgl__pipe" aria-hidden="true">' +
          '<div class="pgl__wire"></div>' +
          '<span class="pgl__pkt" data-p="pkt"></span>' +
          '<span class="pgl__pkt pgl__pkt--stream"></span><span class="pgl__pkt pgl__pkt--stream"></span><span class="pgl__pkt pgl__pkt--stream"></span>' +
          '<div class="pgl__node"><b>PGSync</b><span data-p="lat">38 ms</span></div>' +
          '<div class="pgl__lsn" data-p="lsn"></div>' +
        '</div>' +
        '<div class="pgl__pane pgl__doc">' +
          '<div class="pgl__head"><b>Elasticsearch <span>· books</span></b><code data-p="get"></code></div>' +
          '<div class="pgl__json" data-p="json"></div>' +
        '</div>' +
      '</div>' +
      '<p class="pgl__sr" data-p="status" role="status"></p>' +
      '<div class="pgl__mon">' +
        '<div><span><b>pgsync 8.0.0</b> <span class="pgl__ok">● healthy</span></span>' +
          '<div class="pgl__rate"><span data-p="rate">0</span><small> events/s</small></div>' +
          '<div class="pgl__stats">sent <b data-p="sent"></b><br>slot lag <b data-p="lag">1.2 MB</b> · up <span data-p="up"></span></div></div>' +
        '<div><div class="pgl__sec">THROUGHPUT · LAST 30s</div><div class="pgl__bars" data-p="bars"></div></div>' +
        '<div><div class="pgl__sec">LIVE EVENTS</div><div class="pgl__events" data-p="events"></div></div>' +
      '</div>';

    function part(name, scope) { return (scope || root).querySelector('[data-p="' + name + '"]'); }
    var el = {
      sql: part("sql"), rows: part("rows"), pkt: part("pkt"), lat: part("lat"), lsn: part("lsn"), get: part("get"),
      json: part("json"), rate: part("rate"), sent: part("sent"), lag: part("lag"), up: part("up"), bars: part("bars"),
      events: part("events"), status: part("status"), insert: part("insert"),
      burstLabel: part("burst").querySelector("span")
    };
    var barEls = [];
    for (k = 0; k < BARS; k++) barEls.push(el.bars.appendChild(document.createElement("i")));

    // ---------- Table ----------
    function find(id) { return books.filter(function (b) { return b.id === id; })[0]; }
    function nextBook() {
      var have = books.map(function (b) { return b.title; });
      return POOL.filter(function (p) { return have.indexOf(p.title) < 0; })[0];
    }
    function renderRows() {
      var next = nextBook();
      el.insert.disabled = !next;
      el.insert.title = next ? "Insert " + next.title : "All demo books are in the table";
      el.rows.innerHTML = books.map(function (b) {
        return '<div class="pgl__row' + (b.id === sel ? " is-selected" : "") + '" data-id="' + b.id + '">' +
          '<button type="button" class="pgl__id" data-act="select" aria-label="Show document ' + b.id + '">' + b.id + '</button>' +
          '<input class="pgl__cell" data-field="title" aria-label="Title of book ' + b.id + '" value="' + esc(b.title) + '">' +
          '<input class="pgl__cell" data-field="author" aria-label="Author of book ' + b.id + '" value="' + esc(b.author) + '">' +
          '<button type="button" class="pgl__del" data-act="remove" aria-label="Delete book ' + b.id + '">' + ICON_TRASH + '</button>' +
          '</div>';
      }).join("") + (next ? '<button type="button" class="pgl__ghost" data-act="insert">+ Insert row ' +
        '<span>' + esc(next.title) + '</span></button>' : "");
    }
    function markSelected() {
      [].forEach.call(el.rows.children, function (r) { r.classList.toggle("is-selected", +r.dataset.id === sel); });
    }
    function select(id) {
      if (sel === id) return;
      sel = id;
      markSelected();
      renderDoc(id, false, null);
    }

    // ---------- Document ----------
    function line(ind, key, val, cls, end, flash) {
      return '<div' + (flash ? ' class="is-flash"' : "") + ">" + ind +
        (key ? '<span class="k">"' + key + '"</span>: ' : "") +
        (cls ? '<span class="' + cls + '">' + val + "</span>" : val) + (end || "") + "</div>";
    }
    // old: the values before an update. The old value shows struck
    // through beside the new one, then CSS fades it out.
    function renderDoc(id, deleted, changed, old) {
      var b = find(id), lsnTxt = "0/" + lsn.toString(16).toUpperCase();
      function f(name) { return !!(changed && changed.indexOf(name) >= 0); }
      function val(name) {
        var now = '"' + esc(b[name]) + '"';
        if (!old || old[name] === undefined || still) return now;
        return '<del class="pgl__old">"' + esc(old[name]) + '"</del><span class="pgl__new">' + now + "</span>";
      }
      el.get.textContent = "GET books/_doc/" + id;
      if (deleted || !b) {
        el.json.innerHTML = line("", "", "{") + line("  ", "_index", '"books"', "s", ",") +
          line("  ", "_id", '"' + id + '"', "s", ",") + line("  ", "result", '"deleted"', "d", ",", f("result")) +
          line("  ", "found", "false", "n") + line("", "", "}");
        return;
      }
      var any = !!(changed && changed.length);
      el.json.innerHTML = line("", "", "{") +
        line("  ", "_id", '"' + b.id + '"', "s", ",") +
        line("  ", "_version", String(b.v), "n", ",", any) +
        line("  ", "_source", "{") +
        line("    ", "title", val("title"), "s", ",", f("title")) +
        line("    ", "author", "{") +
        line("      ", "name", val("author"), "s", "", f("author")) +
        line("    ", "", "},") +
        line("    ", "topics", '["' + b.tags.slice(0, 3).join('", "') + '"]', "s", ",") +
        line("    ", "_meta", '{ <span class="k">"lsn"</span>: <span class="s">"' + lsnTxt + '"</span> }', "", "", any) +
        line("  ", "", "}") + line("", "", "}");
    }

    // ---------- Monitor ----------
    // Roll a number to its new value in about 0.4 s
    function roll(node, to, suffix) {
      suffix = suffix || "";
      var from = node._v === undefined ? to : node._v;
      node._v = to;
      cancelAnimationFrame(node._raf);
      if (still || from === to) { node.textContent = to.toLocaleString("en-US") + suffix; return; }
      var t0 = performance.now();
      (function step(t) {
        var k = Math.min(1, (t - t0) / 400), e = 1 - Math.pow(1 - k, 3);
        node.textContent = Math.round(from + (to - from) * e).toLocaleString("en-US") + suffix;
        if (k < 1) node._raf = requestAnimationFrame(step);
      })(t0);
    }
    function addEvent(op, detail, mine, ageMs) {
      var row = document.createElement("div");
      row.className = "is-new" + (mine ? " is-you" : "");
      row.innerHTML = "<span>" + stamp(ageMs) + '</span><span class="op-' + op.toLowerCase() + '">' + op + "</span><span>" +
        esc(detail) + "</span>" + (mine ? '<span class="pgl__you">you</span>' : "");
      el.events.insertBefore(row, el.events.firstChild);
      while (el.events.children.length > 5) el.events.removeChild(el.events.lastChild);
    }
    function noise(ageMs) {
      var r = Math.random(), op = r < 0.6 ? "UPDATE" : r < 0.88 ? "INSERT" : "DELETE";
      addEvent(op, NOISE[Math.floor(Math.random() * NOISE.length)] + " id=" + (1000 + Math.floor(Math.random() * 12000)), false, ageMs);
    }
    function renderMonitor() {
      var hot = burstUntil > Date.now();
      root.classList.toggle("is-hot", hot);
      el.burstLabel.textContent = hot ? "Syncing 500 writes" : "Burst 500 writes";
      roll(el.rate, Math.round(bars[BARS - 1] * (hot ? 210 : 14)));
      roll(el.sent, sent);
      el.lag.textContent = hot ? "6.8 MB" : "1.2 MB";
      el.up.textContent = Math.floor(secs / 60) + "m";
      el.lsn.textContent = "LSN 0/" + lsn.toString(16).toUpperCase();
      barEls.forEach(function (b, i) {
        b.style.height = bars[i] + "%";
        b.className = you.indexOf(i) >= 0 ? "is-you" : hot && i > BARS - 8 ? "is-hot" : "";
      });
    }
    function tick() {
      if (!document.body.contains(root)) return stop();
      var hot = burstUntil > Date.now(), last = bars[BARS - 1];
      var next = hot ? 82 + Math.round(Math.random() * 18)
        : Math.max(15, Math.min(60, (last > 60 ? 45 : last) + Math.round((Math.random() - 0.5) * 18)));
      bars.shift(); bars.push(next);
      you = you.map(function (i) { return i - 1; }).filter(function (i) { return i >= 0; });
      var n = hot ? 2 : Math.random() < 0.5 ? 1 : 0;
      for (var i = 0; i < n; i++) noise();
      if (Math.random() < 0.5) secs++;
      sent += hot ? 160 + Math.floor(Math.random() * 30) : 4 + Math.floor(Math.random() * 6);
      lsn += hot ? 9000 : 120;
      renderMonitor();
    }
    function start() { if (!timer && !still) timer = setInterval(tick, 500); }
    function stop() { clearInterval(timer); timer = null; }

    // ---------- Writes ----------
    function say(text) { el.status.textContent = text; }
    function emit(op, detail, sql) {
      lsn += 40 + Math.floor(Math.random() * 400);
      sent += 1;
      you.push(BARS - 1);
      el.sql.textContent = sql;
      el.sql.title = sql;
      roll(el.lat, 14 + Math.floor(Math.random() * 40), " ms");
      if (!still) {
        restart(el.pkt, "is-go");
        var hl = document.querySelector(".home-hl");
        if (hl) restart(hl, "is-go");
      }
      addEvent(op, detail, true);
      renderMonitor();
      renderSearch();
    }
    function commit(input) {
      var row = input.closest(".pgl__row"), id = +row.dataset.id, b = find(id), field = input.dataset.field;
      var v = input.value.trim();
      if (!b) return;
      if (!v || v === b[field]) { input.value = b[field]; return; }
      var old = {};
      old[field] = b[field];
      b[field] = v;
      b.v++;
      sel = id;
      markSelected();
      emit("UPDATE", "public.book id=" + id + " " + field,
        "UPDATE book SET " + field + " = " + sqlStr(v) + " WHERE id = " + id + ";");
      renderDoc(id, false, [field], old);
      say("Book " + id + " " + field + " is now " + v + ". The search document is at version " + b.v + ".");
    }
    function insert() {
      var pick = nextBook();
      if (!pick) return;
      var id = books.reduce(function (m, b) { return Math.max(m, b.id); }, 0) + 1;
      books.push(Object.assign({ id: id, v: 1 }, pick));
      sel = id;
      renderRows();
      emit("INSERT", "public.book id=" + id,
        "INSERT INTO book (title, author) VALUES (" + sqlStr(pick.title) + ", " + sqlStr(pick.author) + ");");
      renderDoc(id, false, ["title", "author"]);
      say("Inserted " + pick.title + " as book " + id + ". The search document is new.");
    }
    function remove(id) {
      books = books.filter(function (b) { return b.id !== id; });
      sel = id;
      renderRows();
      emit("DELETE", "public.book id=" + id, "DELETE FROM book WHERE id = " + id + ";");
      renderDoc(id, true, ["result"]);
      say("Deleted book " + id + ". The search document is deleted.");
    }
    function burst() {
      if (burstUntil > Date.now()) return;
      burstUntil = Date.now() + 3500;
      el.sql.textContent = "UPDATE review SET stars = stars WHERE id <= 500;  -- 500 rows";
      sent += 500;
      say("500 writes sent through PGSync.");
      renderMonitor();
      setTimeout(renderMonitor, 3600);
    }

    root.addEventListener("click", function (e) {
      var t = e.target.closest("[data-act], [data-p='insert'], [data-p='burst']");
      if (!t) return;
      if (t.dataset.p === "insert") return insert();
      if (t.dataset.p === "burst") return burst();
      if (t.dataset.act === "insert") return insert();
      var id = +t.closest(".pgl__row").dataset.id;
      if (t.dataset.act === "remove") remove(id);
      else select(id);
    });
    root.addEventListener("focusin", function (e) {
      if (e.target.classList.contains("pgl__cell")) select(+e.target.closest(".pgl__row").dataset.id);
    });
    root.addEventListener("focusout", function (e) {
      if (e.target.classList.contains("pgl__cell")) commit(e.target);
    });
    root.addEventListener("keydown", function (e) {
      if (!e.target.classList.contains("pgl__cell")) return;
      if (e.key === "Enter") e.target.blur();
      if (e.key === "Escape") { e.target.value = find(+e.target.closest(".pgl__row").dataset.id)[e.target.dataset.field]; e.target.blur(); }
    });

    // ---------- Search ----------
    var query = PRESETS[0], sEl = null;
    function rank(q) {
      var toks = q.toLowerCase().split(/[^a-z]+/).filter(function (t) { return t.length > 2; })
        .map(function (t) { return SYN[t] || t; });
      if (!toks.length) return [];
      return books.map(function (b) {
        var hit = b.tags.filter(function (g) {
          return toks.some(function (t) { return g === t || (t.length > 3 && (g.indexOf(t) === 0 || t.indexOf(g) === 0)); });
        });
        return { b: b, hit: hit, score: hit.length ? Math.min(0.97, 0.58 + 0.13 * hit.length) - b.id * 0.003 : 0 };
      }).filter(function (r) { return r.hit.length; })
        .sort(function (a, c) { return c.score - a.score; }).slice(0, 3);
    }
    // Each typed word and the topic it points to, if a book has that topic
    function mapping(q) {
      var seen = {}, out = [];
      q.toLowerCase().split(/[^a-z]+/).forEach(function (w) {
        if (w.length < 3 || seen[w]) return;
        seen[w] = 1;
        var c = SYN[w] || w;
        var hit = books.some(function (b) {
          return b.tags.some(function (g) { return g === c || (c.length > 3 && (g.indexOf(c) === 0 || c.indexOf(g) === 0)); });
        });
        if (hit) out.push(c === w ? '<span><b>' + esc(w) + "</b></span>"
          : "<span>" + esc(w) + ' <i aria-hidden="true">→</i><span class="sr-only"> means </span> <b>' + esc(c) + "</b></span>");
      });
      return out.join("");
    }
    function renderSearch() {
      if (!sEl) return;
      var res = rank(query);
      sEl.map.innerHTML = mapping(query);
      [].forEach.call(sEl.chips.children, function (c) { c.classList.toggle("is-on", c.textContent === query); });
      sEl.results.innerHTML = res.map(function (r) {
        return '<div class="pgs__hit"><header><b>' + esc(r.b.title) + "</b><code>" + r.score.toFixed(2) + "</code></header>" +
          '<span class="pgs__by">' + esc(r.b.author) + "</span>" +
          '<div class="pgs__meter"><i style="width:' + Math.round(r.score * 100) + '%"></i></div>' +
          '<span class="pgs__why">near: ' + r.hit.join(", ") + "</span></div>";
      }).join("");
      sEl.none.hidden = !(query.trim() && !res.length);
    }
    if (searchRoot && !searchRoot.dataset.init) {
      searchRoot.dataset.init = "1";
      searchRoot.innerHTML =
        '<div class="pgs__top"><h2 id="search-by-meaning">Now search that index by meaning</h2><span>PGSync Semantic · your edits above show here at once</span></div>' +
        '<label class="pgs__box">' + ICON_SEARCH +
          '<input type="search" aria-label="Search books by meaning" placeholder="Describe a book in your own words" value="' + esc(query) + '"></label>' +
        '<div class="pgs__map" aria-label="How the words in your search matched"></div>' +
        '<div class="pgs__chips">' + PRESETS.map(function (p) { return '<button type="button">' + esc(p) + "</button>"; }).join("") + "</div>" +
        '<div class="pgs__results" aria-live="polite"></div>' +
        '<p class="pgs__none" hidden>No close match in this index. Try "a voyage home after war", or insert a row above and search for it.</p>';
      sEl = {
        input: searchRoot.querySelector("input"), map: searchRoot.querySelector(".pgs__map"), chips: searchRoot.querySelector(".pgs__chips"),
        results: searchRoot.querySelector(".pgs__results"), none: searchRoot.querySelector(".pgs__none")
      };
      sEl.input.addEventListener("input", function () { query = sEl.input.value; renderSearch(); });
      sEl.chips.addEventListener("click", function (e) {
        if (e.target.tagName !== "BUTTON") return;
        query = sEl.input.value = e.target.textContent;
        renderSearch();
      });
    }

    renderRows();
    renderDoc(sel, false, null);
    // Oldest first, so the newest event is at the top
    [3900, 2800, 1950, 1100, 380].forEach(function (age) { noise(age + Math.floor(Math.random() * 300)); });
    [].forEach.call(el.events.children, function (r) { r.classList.remove("is-new"); });
    renderMonitor();
    renderSearch();

    // Auto-demo: if the visitor does nothing for 4 seconds after the
    // playground shows, type a new title into row 2 and commit it. It does
    // not focus the cell, so a phone does not open its keyboard. A real
    // click, tap or key press stops it, and it runs one time only.
    var demo = { done: still, wait: null, type: null, input: null };
    function demoEnd() {
      demo.done = true;
      document.removeEventListener("pointerdown", demoStop, true);
      document.removeEventListener("keydown", demoStop, true);
    }
    function demoCancel() {
      if (demo.done) return;
      demoEnd();
      clearTimeout(demo.wait);
      clearInterval(demo.type);
      if (demo.input) {
        var b = find(+demo.input.closest(".pgl__row").dataset.id);
        if (b) demo.input.value = b.title;
        demo.input.classList.remove("is-typing");
      }
    }
    function demoRun() {
      if (demo.done) return;
      if (!document.body.contains(root)) return demoEnd();
      var input = el.rows.querySelector('.pgl__row[data-id="2"] .pgl__cell[data-field="title"]');
      var b = find(2);
      if (!input || !b) return demoEnd();
      var extra = ", retold", k = 0;
      demo.input = input;
      select(2);
      input.classList.add("is-typing");
      demo.type = setInterval(function () {
        if (++k <= extra.length) { input.value = b.title + extra.slice(0, k); return; }
        clearInterval(demo.type);
        setTimeout(function () {
          if (demo.done) return;
          demoEnd();
          input.classList.remove("is-typing");
          commit(input);
        }, 450);
      }, 90);
    }
    function demoArm() {
      if (!demo.done && !demo.wait) demo.wait = setTimeout(demoRun, 4000);
    }
    // A key press anywhere stops it. A tap only stops it inside the
    // playground or the search, so a phone visitor can scroll to it.
    function demoStop(e) {
      if (!e.isTrusted || demo.done) return;
      if (e.type === "keydown" || root.contains(e.target) || (searchRoot && searchRoot.contains(e.target))) demoCancel();
    }
    document.addEventListener("pointerdown", demoStop, true);
    document.addEventListener("keydown", demoStop, true);
    if (demo.done) demoEnd();

    // Tick only while the playground is on screen and the browser tab shows
    var onScreen = true;
    function run() { if (onScreen && !document.hidden) start(); else stop(); }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting;
        if (onScreen) demoArm();
        run();
      }).observe(root);
    } else demoArm();
    document.addEventListener("visibilitychange", run);
    if (window.matchMedia) {
      matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", function (e) {
        still = e.matches;
        if (still) demoCancel();
        run();
      });
    }
    run();
  }

  // Product cards: a soft light follows the cursor (CSS reads --mx and --my)
  function initSpotlight() {
    var grid = document.querySelector(".home-products");
    if (!grid || grid.dataset.init) return;
    grid.dataset.init = "1";
    grid.addEventListener("pointermove", function (e) {
      var card = e.target.closest("li");
      if (!card || !grid.contains(card)) return;
      var r = card.getBoundingClientRect();
      card.style.setProperty("--mx", Math.round(e.clientX - r.left) + "px");
      card.style.setProperty("--my", Math.round(e.clientY - r.top) + "px");
    });
  }

  // Install box: a Copy button that says "Copied" for a moment
  function initCopy() {
    var box = document.querySelector(".home-install");
    if (!box || box.dataset.init) return;
    box.dataset.init = "1";
    var text = box.textContent.replace(/^\s*\$\s*/, "").trim();
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "home-copy";
    btn.textContent = "Copy";
    btn.setAttribute("aria-label", "Copy the command: " + text);
    box.appendChild(btn);
    var reset;
    btn.addEventListener("click", function () {
      function done(ok) {
        btn.textContent = ok ? "Copied" : "Copy failed";
        btn.classList.toggle("is-done", ok);
        clearTimeout(reset);
        reset = setTimeout(function () { btn.textContent = "Copy"; btn.classList.remove("is-done"); }, 1600);
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else done(false);
    });
  }

  // Home sections rise in the first time they come into view. Only the
  // sections below the first screen get the effect, and never with
  // Reduce Motion.
  function initReveal() {
    var main = document.querySelector(".pgs");
    if (!main || main.dataset.reveal || !("IntersectionObserver" in window)) return;
    main.dataset.reveal = "1";
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var items = [].slice.call(document.querySelectorAll(
      ".pgs, .md-typeset > h2, .md-typeset > p, .home-products, .home-features, .home-steps"))
      .filter(function (n) { return n.getBoundingClientRect().top > innerHeight; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-in");
        io.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (n) { n.classList.add("home-reveal"); io.observe(n); });
  }

  function init() { initPlayground(); initSpotlight(); initCopy(); initReveal(); }
  onEachPage(init);
})();

// Monitor page preview: color the operations, then move the throughput bars
// and add live events while the preview is on screen.
(function () {
  var BARS = "▁▂▃▄▅▆▇█";
  var EVENTS = [
    ["UPDATE", "public.book", "id=1949", "description"],
    ["INSERT", "public.book_author", "book_id=3151 author_id=12", ""],
    ["UPDATE", "public.author", "id=553", "name"],
    ["INSERT", "public.book", "id=48991", ""],
    ["DELETE", "public.book_author", "book_id=2210 author_id=41", ""],
    ["UPDATE", "public.book", "id=48121", "title"],
    ["UPDATE", "public.publisher", "id=12", "name"],
    ["INSERT", "public.book", "id=48992", ""]
  ];
  // The preview starts at 14:32:08, after 12m34s of uptime
  function clock(s) {
    s += 8;
    return "14:" + (32 + Math.floor(s / 60)) + ":" + String(s % 60 + 100).slice(1);
  }
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  // The code font has no box or bar symbols, so the browser draws them with
  // a fallback font that is a little wider. Find these symbols, then put each
  // one in a box that is exactly one cell wide.
  var wide = null;
  function measure(code, chars) {
    var probe = document.createElement("span");
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre";
    code.appendChild(probe);
    function cell(c) { probe.textContent = c.repeat(20); return probe.getBoundingClientRect().width / 20; }
    var zero = cell("0"), found = "";
    Array.from(new Set(chars.replace(/[\x00-\x7f]/g, ""))).forEach(function (c) {
      if (Math.abs(cell(c) - zero) > 0.001) found += c;
    });
    probe.remove();
    wide = found ? new RegExp("[" + found + "]", "g") : null;
  }
  function fmt(t) {
    t = esc(t);
    return wide ? t.replace(wide, '<span class="mono-cell">$&</span>') : t;
  }
  function skip(t) {
    var k = t.indexOf("skip…");
    if (k < 0) return fmt(t);
    return fmt(t.slice(0, k)) + '<span class="op-skip">' + fmt("skip…") + "</span>" + fmt(t.slice(k + 5));
  }
  // Write a line again and keep the anchor that Zensical puts in each line
  function write(span, text) {
    var a = span.querySelector("a");
    var m = text.match(/^(│ \S{12}  )(INSERT|UPDATE|DELETE|TRUNCATE)\b/);
    var html = m ? fmt(m[1]) + '<span class="op-' + m[2].toLowerCase() + '">' + m[2] + "</span>" +
      skip(text.slice(m[0].length)) : skip(text);
    span.innerHTML = (a ? a.outerHTML : "") + html + "\n";
  }
  function initScreen() {
    var code = document.querySelector(".monitor-screen code");
    if (!code || code.dataset.init) return;
    code.dataset.init = "1";
    var lines = [].slice.call(code.querySelectorAll(":scope > span[id]"));
    var text = lines.map(function (l) { return l.textContent.replace(/\n$/, ""); });
    var first = text.findIndex(function (t) { return /LIVE EVENTS/.test(t); }) + 1;
    var last = text.findIndex(function (t, k) { return k >= first && t.charAt(0) === "╰"; });
    if (first < 1 || last < first) return;
    // Measure after the web font loads, then write every line one time
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () {
      measure(code, text.join("") + BARS + "…");
      lines.forEach(function (l, k) { write(l, text[k]); });
      if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      animate(code, lines, text, first, last);
    });
  }
  function animate(code, lines, text, first, last) {

    var width = text[first].length, n = 0, ms = 0, xmin = 884212, secs = 754, timer;
    function spark(k, base, step) {
      var m = text[k].match(/^(│ \S+\s+)(\S{30})(\s+)(\d+)\/s/);
      if (!m) return;
      var v = Math.floor(Math.random() * 6) + 2;
      var rate = String(base + v * step);
      text[k] = m[1] + m[2].slice(1) + BARS[v] + m[3] + rate + text[k].slice(m[0].length - 2);
      write(lines[k], text[k]);
    }
    var ev = text.findIndex(function (t) { return /^│ events /.test(t); });
    var dc = text.findIndex(function (t) { return /^│ docs /.test(t); });
    function tick() {
      if (!document.body.contains(code)) return clearInterval(timer);
      if (ev > 0) spark(ev, 700, 25);
      if (dc > 0) spark(dc, 500, 18);
      // Clock and uptime in the header, one step each second
      ms += 600;
      if (ms >= 1000) {
        ms -= 1000; secs++;
        text[0] = text[0]
          .replace(/up \d+m\d\ds/, "up " + Math.floor(secs / 60) + "m" + String(secs % 60 + 100).slice(1) + "s")
          .replace(/14:\d\d:\d\d/, clock(secs - 754));
        write(lines[0], text[0]);
      }
      var e = EVENTS[n++ % EVENTS.length];
      var jitter = Math.floor(Math.random() * Math.min(99, 999 - ms));
      xmin += 1 + Math.floor(Math.random() * 3);
      var row = "│ " + clock(secs - 754) + "." + String(ms + jitter + 1000).slice(1) + "  " +
        e[0].padEnd(10) + e[1].padEnd(20) + e[2].padEnd(28) + ("xmin=" + xmin).padEnd(13) + e[3];
      // Cut a long row with an ellipsis, as the real monitor does
      if (row.length > width - 2) row = row.slice(0, width - 3) + "…";
      row = row.padEnd(width - 1) + "│";
      text.splice(first, 0, row);
      text.splice(last, 1);
      for (var k = first; k < last; k++) write(lines[k], text[k]);
    }
    function run(on) {
      clearInterval(timer);
      if (on && !document.hidden) timer = setInterval(tick, 600);
    }
    var onScreen = false;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting;
        run(onScreen);
      }).observe(code);
    }
    document.addEventListener("visibilitychange", function () { run(onScreen); });
  }
  onEachPage(initScreen);
})();

// Theme switch: the new theme spreads out in a circle from the button. It
// uses the View Transitions API. Without it, or with Reduce Motion, the
// theme switches at once, as before.
(function () {
  if (!document.startViewTransition) return;
  var busy = false;
  document.addEventListener("click", function (e) {
    var label = e.target.closest('[data-md-component="palette"] label');
    if (!label || busy || !e.isTrusted) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var input = document.getElementById(label.htmlFor);
    if (!input || input.checked) return;
    e.preventDefault();
    busy = true;
    var r = label.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    var before = document.body.getAttribute("data-md-color-scheme");
    var vt = document.startViewTransition(function () {
      // Let the theme apply the change, then wait until the body shows it
      return new Promise(function (resolve) {
        var done = false;
        function finish() { if (!done) { done = true; mo.disconnect(); resolve(); } }
        var mo = new MutationObserver(function () {
          if (document.body.getAttribute("data-md-color-scheme") !== before) finish();
        });
        mo.observe(document.body, { attributes: true, attributeFilter: ["data-md-color-scheme"] });
        input.click();
        setTimeout(finish, 300);
      });
    });
    vt.ready.then(function () {
      document.documentElement.animate(
        { clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + radius + "px at " + x + "px " + y + "px)"] },
        { duration: 550, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" });
    }).catch(function () {});
    vt.finished.then(function () { busy = false; }, function () { busy = false; });
  }, true);
})();
