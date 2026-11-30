// Launch Radar dashboard: renders window.RADAR (written by main.ts from the same board the gate
// scores, so the page and board.json can never disagree). No network, no framework: search, filter,
// sort, a detail view per protocol, and a separate live view for protocols whose token already
// trades. Initial state can be deep-linked with a hash: #detail=<slug>, #cat=<category>, #view=live.
(function () {
  var R = window.RADAR;
  var main = document.getElementById('board');
  if (!R || !main) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n == null) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K';
    return '$' + n;
  }
  function pct(n) {
    if (n == null) return '<span class="flat">n/a</span>';
    var cls = n > 0.05 ? 'up' : n < -0.05 ? 'down' : 'flat';
    return '<span class="' + cls + '">' + (n > 0 ? '+' : '') + n.toFixed(1) + '%</span>';
  }
  function age(a) {
    if (a == null) return 'unknown';
    if (a >= 730) return (a / 365).toFixed(1) + ' yrs';
    return a + ' days';
  }

  var hash = {};
  location.hash.replace(/^#/, '').split('&').forEach(function (kv) {
    var i = kv.indexOf('=');
    if (i > 0) hash[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
  });
  var state = {
    view: hash.view === 'live' ? 'live' : 'board',
    q: '',
    cat: hash.cat || '',
    chain: '',
    wl: false,
    sort: 'rank',
    dir: 1,
    detail: hash.detail || null,
  };

  var cats = [];
  var chains = [];
  R.rows.forEach(function (r) {
    if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category);
    r.chains.forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
  });
  cats.sort(); chains.sort();

  function hero() {
    return '<header class="hero"><p class="eyebrow">Token launch radar · model ' + esc(R.model_version) + '</p>' +
      '<h1>Pre-token protocols, priced by their traded peers</h1>' +
      '<p class="sub">Every protocol in the snapshot that records no token yet, ranked by the value a launch could plausibly carry: its TVL priced at the market-cap-to-TVL multiple the market already pays for traded protocols in the same category, adjusted for seven-day momentum and for how long it has run tokenless. Each row carries a concrete farm plan.</p>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + R.board_size + '</b><span>protocols ranked</span></div>' +
      '<div class="stat"><b>' + R.watchlist_size + '</b><span>on the watchlist (all covered)</span></div>' +
      '<div class="stat"><b>' + R.early_size + '</b><span>early finds below the $50M floor</span></div>' +
      '<div class="stat"><b>' + R.global_multiple.toFixed(2) + '&times;</b><span>market-wide mcap / TVL median</span></div>' +
      '<div class="stat"><b>' + esc(R.as_of) + '</b><span>snapshot date (DefiLlama)</span></div>' +
      '</div></header>';
  }

  function modelBox() {
    var rows = R.categories.map(function (c) {
      return '<tr><td>' + esc(c.category) + '</td><td class="num">' + c.peers + '</td><td class="num">' + c.multiple.toFixed(2) + '&times;</td></tr>';
    }).join('');
    return '<section class="model"><h2>How the implied value is priced</h2>' +
      '<p><code>implied = TVL &times; category multiple &times; growth &times; maturity</code>. The category multiple is the median market-cap/TVL of the protocols in that category whose tokens already trade in this same snapshot, shrunk toward the market-wide median (' + R.global_multiple.toFixed(2) + '&times;) in log space with the peer count as its weight, so one richly priced peer cannot carry a thin category, and clamped between 0.03&times; and 1.50&times;. Growth is the seven-day TVL change clamped to -60%..+120% at half weight; maturity rises from 0.55 to 1.00 over three years tokenless. No name is special-cased: one function prices every row, and the detail view shows each row\'s own inputs.</p>' +
      '<details><summary>Category pricing table (from the snapshot\'s traded protocols)</summary>' +
      '<table><tr><th>Category</th><th class="num">Traded peers</th><th class="num">Multiple used</th></tr>' + rows + '</table></details></section>';
  }

  function controls() {
    var catOpts = '<option value="">All categories</option>' + cats.map(function (c) {
      return '<option' + (state.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    var chainOpts = '<option value="">All chains</option>' + chains.map(function (c) {
      return '<option' + (state.chain === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    return '<div class="controls">' +
      '<input type="search" id="q" placeholder="Search protocols..." value="' + esc(state.q) + '" aria-label="Search protocols">' +
      '<select id="cat" aria-label="Filter by category">' + catOpts + '</select>' +
      '<select id="chain" aria-label="Filter by chain">' + chainOpts + '</select>' +
      '<label class="check"><input type="checkbox" id="wl"' + (state.wl ? ' checked' : '') + '> Watchlist only</label>' +
      '<div class="views"><button id="v-board" class="' + (state.view === 'board' ? 'on' : '') + '">Launch board</button>' +
      '<button id="v-live" class="' + (state.view === 'live' ? 'on' : '') + '">Already trading</button></div></div>';
  }

  function visible() {
    return R.rows.filter(function (r) {
      if (state.wl && !r.watchlist) return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (state.q && r.name.toLowerCase().indexOf(state.q.toLowerCase()) < 0 && r.slug.indexOf(state.q.toLowerCase()) < 0) return false;
      return true;
    }).sort(function (a, b) {
      var k = state.sort;
      var av = a[k], bv = b[k];
      if (av == null) av = -Infinity;
      if (bv == null) bv = -Infinity;
      return (av < bv ? -1 : av > bv ? 1 : 0) * state.dir;
    });
  }

  function th(label, key, num) {
    var arrow = state.sort === key ? (state.dir === 1 ? ' ↑' : ' ↓') : '';
    return '<th data-k="' + key + '"' + (num ? ' class="num"' : '') + '>' + label + arrow + '</th>';
  }

  function boardTable(rows) {
    if (rows.length === 0) return '<div class="empty">No protocol matches this filter. Loosen the search or clear a filter to see the board again.</div>';
    var body = rows.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '"' + (state.detail === r.slug ? ' class="sel"' : '') + '>' +
        '<td class="rank">' + r.rank + '</td>' +
        '<td><span class="name">' + esc(r.name) + (r.watchlist ? '<span class="wl">WATCHLIST</span>' : '') + '</span><br><span class="chains">' + esc(r.slug) + '</span></td>' +
        '<td class="cat">' + esc(r.category || 'Uncategorised') + '</td>' +
        '<td class="chains">' + esc(r.chains.slice(0, 3).join(', ')) + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + age(r.age_days) + '</td>' +
        '<td class="num mult">' + r.category_multiple.toFixed(2) + '&times;</td>' +
        '<td class="num implied">' + money(r.implied_value_usd) + '</td></tr>';
    }).join('');
    return '<table class="board"><thead><tr>' + th('#', 'rank', true) + th('Protocol', 'name') + th('Category', 'category') +
      '<th>Chains</th>' + th('TVL', 'tvl_usd', true) + th('7d', 'change_7d', true) + th('Tokenless for', 'age_days', true) +
      th('Multiple', 'category_multiple', true) + th('Implied value', 'implied_value_usd', true) + '</tr></thead><tbody>' + body + '</tbody></table>';
  }

  function liveTable() {
    var body = R.live.map(function (r) {
      return '<tr><td><span class="name">' + esc(r.name) + '</span><br><span class="chains">' + esc(r.slug) + '</span></td>' +
        '<td class="cat">' + esc(r.category || 'Uncategorised') + '</td>' +
        '<td class="chains">' + esc(r.chains.slice(0, 3).join(', ')) + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + money(r.mcap_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num mult">' + (r.multiple == null ? '—' : r.multiple.toFixed(2) + '&times;') + '</td></tr>';
    }).join('');
    return '<p class="count">These protocols already have a trading token, so the radar never ranks them: it shows the market\'s own value. Their market-cap/TVL ratios are the peers the launch board is priced from.</p>' +
      '<table class="board"><thead><tr><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">7d</th><th class="num">Mcap / TVL</th></tr></thead><tbody>' + body + '</tbody></table>';
  }

  function detail() {
    if (!state.detail) return '';
    var r = null;
    R.rows.forEach(function (x) { if (x.slug === state.detail) r = x; });
    if (!r) return '';
    var steps = r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    return '<section class="detail"><h2>' + esc(r.name) + ' <span class="rank">#' + r.rank + ' on the board</span></h2>' +
      '<p class="meta">' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.join(', ') || 'chain not recorded') +
      ' · records no token in the snapshot · tracked by DefiLlama since ' + esc(r.listed_at || 'an unrecorded date') + '</p>' +
      '<div class="breakdown">' +
      '<div class="cell"><b>' + money(r.tvl_usd) + '</b><span>TVL in the snapshot</span></div>' +
      '<div class="cell"><b>' + r.category_multiple.toFixed(2) + '&times;</b><span>category multiple (' + r.category_peers + ' traded peers)</span></div>' +
      '<div class="cell"><b>' + r.growth_multiplier.toFixed(2) + '&times;</b><span>growth, 7d ' + (r.change_7d == null ? 'unreported' : r.change_7d.toFixed(1) + '%') + '</span></div>' +
      '<div class="cell"><b>' + r.maturity_multiplier.toFixed(2) + '&times;</b><span>maturity, tokenless ' + age(r.age_days) + '</span></div>' +
      '<div class="cell"><b>' + money(r.implied_value_usd) + '</b><span>implied value if it launches</span></div>' +
      '</div>' +
      '<h3>How to farm ' + esc(r.name) + '</h3><ol class="steps">' + steps + '</ol>' +
      '<p class="meta">The implied value is this board\'s own claim from the snapshot\'s figures, not a prediction that a token will be issued or when.</p></section>';
  }

  function render() {
    var html = hero() + modelBox() + controls();
    if (state.view === 'live') {
      html += liveTable();
    } else {
      var rows = visible();
      html += '<p class="count">Showing ' + rows.length + ' of ' + R.board_size + ' ranked protocols. Click a column to sort, a row for its farm plan.</p>' + boardTable(rows) + detail();
    }
    html += '<footer>Data: ' + esc(R.source) + '. The watchlist is the floor, never the ceiling: ' + R.early_size + ' rows sit below its $50M line because the radar exists to find launches early. A protocol here records no token in DefiLlama\'s record; that is not proof it has none.</footer>';
    main.innerHTML = html;
    main.setAttribute('aria-busy', 'false');
    bind();
  }

  function bind() {
    var q = document.getElementById('q');
    if (q) q.addEventListener('input', function () { state.q = q.value; refresh(false); });
    var cat = document.getElementById('cat');
    if (cat) cat.addEventListener('change', function () { state.cat = cat.value; refresh(true); });
    var chain = document.getElementById('chain');
    if (chain) chain.addEventListener('change', function () { state.chain = chain.value; refresh(true); });
    var wl = document.getElementById('wl');
    if (wl) wl.addEventListener('change', function () { state.wl = wl.checked; refresh(true); });
    var vb = document.getElementById('v-board');
    if (vb) vb.addEventListener('click', function () { state.view = 'board'; render(); });
    var vl = document.getElementById('v-live');
    if (vl) vl.addEventListener('click', function () { state.view = 'live'; render(); });
    Array.prototype.forEach.call(main.querySelectorAll('th[data-k]'), function (el) {
      el.addEventListener('click', function () {
        var k = el.getAttribute('data-k');
        if (state.sort === k) state.dir = -state.dir;
        else { state.sort = k; state.dir = k === 'name' || k === 'category' ? 1 : -1; }
        refresh(true);
      });
    });
    Array.prototype.forEach.call(main.querySelectorAll('tr[data-slug]'), function (el) {
      el.addEventListener('click', function () {
        state.detail = el.getAttribute('data-slug');
        render();
        var d = main.querySelector('.detail');
        if (d) d.scrollIntoView();
      });
    });
  }

  // Re-render without stealing the search box's focus or caret.
  function refresh(full) {
    if (!full) {
      var rows = visible();
      var table = main.querySelector('table.board');
      var count = main.querySelector('.count');
      if (table && count) {
        var wrap = document.createElement('div');
        wrap.innerHTML = boardTable(rows);
        table.replaceWith(wrap.firstChild);
        count.textContent = 'Showing ' + rows.length + ' of ' + R.board_size + ' ranked protocols. Click a column to sort, a row for its farm plan.';
        bind();
        return;
      }
    }
    render();
  }

  render();
})();
