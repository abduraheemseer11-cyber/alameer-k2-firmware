(function () {
	'use strict';
	
	// 1. Check if we are on the login page
	function isLoginPage() {
		return !!document.querySelector('input[name="luci_username"]') || 
		       window.location.pathname === '/cgi-bin/luci' || 
		       window.location.pathname === '/cgi-bin/luci/';
	}

	// 2. Apply login page styling and STOP
	if (isLoginPage()) {
		if (document.body) {
			document.body.classList.add('sysauth');
		} else {
			document.addEventListener('DOMContentLoaded', function() {
				document.body.classList.add('sysauth');
			});
		}
		return; 
	}

	// 3. Build the Sidebar Menu
	function collect() {
		var root = document.querySelector('#mainmenu') || document.querySelector('ul.nav');
		var groups = [];
		if (!root) return groups;
		root.querySelectorAll(':scope > li').forEach(function (li) {
			var top = li.querySelector(':scope > a');
			var subs = [];
			li.querySelectorAll(':scope > ul a').forEach(function (a) { 
				subs.push({ t: a.textContent.trim(), h: a.getAttribute('href') }); 
			});
			if (top) groups.push({ t: top.textContent.trim(), h: top.getAttribute('href'), s: subs });
		});
		return groups;
	}
	
	function close() { document.body.classList.remove('al-open'); }
	
	function render() {
		var groups = collect();
		if (!groups.length) return false;
		var old = document.getElementById('al-top');
		if (old) { old.remove(); document.getElementById('al-drawer').remove(); document.getElementById('al-ov').remove(); }
		var ind = document.getElementById('indicators');
		var top = document.createElement('div'); top.id = 'al-top';
		top.innerHTML = '<button class="al-burger" aria-label="menu">&#9776;</button>' +
			'<a class="al-brand" href="/cgi-bin/luci/admin/status/overview"><img src="/luci-static/alameer/logo.png" alt=""><span class="al-title">Alameer / WrtMax</span></a><span class="al-sp"></span>';
		if (ind) top.appendChild(ind); 
		
		var ov = document.createElement('div'); ov.id = 'al-ov'; ov.onclick = close;
		var dr = document.createElement('nav'); dr.id = 'al-drawer';
		var html = '<div class="al-head"><img src="/luci-static/alameer/logo.png" alt=""><div>WrtMax Firmware</div></div>';
		var here = location.pathname + location.search;
		
		groups.forEach(function (g) {
			if (!g.s.length && g.h) {
				// Direct link (e.g. Quick Setup or Log out)
				html += '<a href="' + g.h + '" class="al-menu-single">' + g.t.replace(/</g, '&lt;') + '</a>';
			} else if (g.s.length) {
				// Group with sub-items (e.g. Status, Network)
				var activeGroup = false;
				var sublinks = '';
				g.s.forEach(function (s) {
					var isActive = here.indexOf(s.h) >= 0;
					if (isActive) activeGroup = true;
					sublinks += '<a href="' + s.h + '"' + (isActive ? ' class="active"' : '') + '>' + s.t.replace(/</g, '&lt;') + '</a>';
				});
				
				html += '<div class="al-menu-group' + (activeGroup ? ' open active-group' : '') + '">';
				html += '<div class="al-menu-title">' + g.t.replace(/</g, '&lt;') + ' <span class="al-caret">▼</span></div>';
				html += '<div class="al-menu-items">' + sublinks + '</div>';
				html += '</div>';
			}
		});
		
		dr.innerHTML = html;

		// Accordion toggle logic
		dr.querySelectorAll('.al-menu-title').forEach(function (el) {
			el.addEventListener('click', function () {
				this.parentElement.classList.toggle('open');
			});
		});

		dr.addEventListener('click', function (e) { if (e.target.tagName === 'A') close(); });
		document.body.appendChild(top); document.body.appendChild(ov); document.body.appendChild(dr);
		top.querySelector('.al-burger').onclick = function () { document.body.classList.toggle('al-open'); };
		return true;
	}
	
	function init() {
		if (render()) return;
		var tries = 0, mo = new MutationObserver(function () {
			if (render() || ++tries > 50) mo.disconnect();
		});
		mo.observe(document.body, { childList: true, subtree: true });
	}
	
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
