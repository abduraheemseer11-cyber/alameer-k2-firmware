'use strict';
'require view';
'require uci';
'require ui';
'require dom';

return view.extend({
	load: function() {
		return uci.load(['network', 'wireless', 'dhcp', 'firewall', 'alameer']);
	},

	render: function() {
		var self = this;
		var state = {
			tab: 'current',
			mode: 'ap',
			vlanInput: ''
		};

		// Detect current mode
		if (uci.get('network', 'wan', 'proto') === 'pppoe') state.mode = 'pppoe';
		else if (uci.get('wireless', 'default_radio0', 'mode') === 'sta') state.mode = 'wds';
		else if (uci.get('wireless', 'default_radio0', 'mode') === 'mesh') state.mode = 'mesh';
		else state.mode = 'ap';

		var getSSID = function() {
			return uci.get('wireless', 'default_radio0', 'ssid') || 'WrtMax_Network';
		};

		var renderTabs = function() {
			var tabs = [
				{ id: 'current', title: 'Current Mode' },
				{ id: 'wan', title: 'WAN Settings' },
				{ id: 'wireless', title: 'Wireless Settings' },
				{ id: 'more', title: 'More Settings' }
			];
			var container = E('div', { 'class': 'al-tabs-container' });
			tabs.forEach(function(t) {
				container.appendChild(E('div', {
					'class': 'al-tab-btn' + (state.tab === t.id ? ' al-tab-active' : ''),
					click: function() {
						state.tab = t.id;
						self.renderView();
					}
				}, t.title));
			});
			return container;
		};

		var renderModeCards = function() {
			var modes = [
				{ id: 'pppoe', title: 'PPPoE Dial-up', icon: '☁️', class: 'al-card-pppoe' },
				{ id: 'ap', title: 'Access Point', icon: '📶', class: 'al-card-ap' },
				{ id: 'wds', title: 'WDS Bridge', icon: '🔄', class: 'al-card-wds' },
				{ id: 'mesh', title: 'MESH System', icon: '🎯', class: 'al-card-mesh' }
			];
			var grid = E('div', { 'class': 'al-mode-grid' });
			modes.forEach(function(m) {
				grid.appendChild(E('div', {
					'class': 'al-mode-card ' + m.class + (state.mode === m.id ? ' selected' : ''),
					click: function() {
						state.mode = m.id;
						state.tab = 'current';
						self.renderView();
					}
				}, [
					E('div', { 'class': 'al-mode-icon' }, m.icon),
					E('div', { 'class': 'al-mode-title' }, m.title)
				]));
			});
			return grid;
		};

		var renderCurrentModeTab = function() {
			var modeData = {
				pppoe: { title: 'PPPoE Dial-up', desc: 'For ADSL or fiber broadband with username/password.' },
				ap: { title: 'Access Point', desc: 'Standard Access Point mode with VLAN support.' },
				wds: { title: 'WDS Bridge', desc: 'Wireless Distribution System bridge.' },
				mesh: { title: 'MESH System', desc: 'Self-healing mesh network.' }
			};
			var d = modeData[state.mode];
			return E('div', { 'class': 'cbi-section', style: 'text-align: center; padding: 40px 20px;' }, [
				E('h3', { style: 'font-size: 24px; margin-bottom: 10px;' }, d.title),
				E('p', { style: 'color: #8b93b5; margin-bottom: 30px;' }, d.desc),
				E('div', { style: 'display: flex; justify-content: center; gap: 15px; flex-wrap: wrap;' }, [
					E('button', { 
						'class': 'cbi-button cbi-button-action',
						click: function() {
							state.tab = (state.mode === 'pppoe') ? 'wan' : 'wireless';
							self.renderView();
						}
					}, (state.mode === 'pppoe') ? 'Go to WAN Settings' : 'Go to Wireless Settings'),
					E('button', { 
						'class': 'cbi-button cbi-button-reset',
						click: function() { state.tab = 'wan'; self.renderView(); }
					}, 'Change Mode')
				])
			]);
		};

		var renderWanTab = function() {
			if (state.mode !== 'pppoe') {
				return E('div', { 'class': 'cbi-section' }, [
					renderModeCards(),
					E('p', { style: 'text-align: center; color: #8b93b5; margin-top: 20px;' }, 'Select PPPoE Dial-up above to configure WAN settings.')
				]);
			}
			
			var row = function(label, input) {
				return E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, label),
					E('div', { 'class': 'cbi-value-field' }, input)
				]);
			};

			return E('div', { 'class': 'cbi-section' }, [
				renderModeCards(),
				row('WAN Interface', E('select', { 'class': 'cbi-input-select', id: 'wan_dev' }, [
					E('option', { value: 'eth0.2', selected: uci.get('network', 'wan', 'device') === 'eth0.2' }, 'eth0.2 (WAN)'),
					E('option', { value: 'eth0.1', selected: uci.get('network', 'wan', 'device') === 'eth0.1' }, 'eth0.1 (LAN)')
				])),
				row('PPPoE Username', E('input', { 'class': 'cbi-input-text', id: 'wan_user', value: uci.get('network', 'wan', 'username') || '' })),
				row('PPPoE Password', E('input', { 'class': 'cbi-input-text', id: 'wan_pass', type: 'password', value: uci.get('network', 'wan', 'password') || '' })),
				row('Custom DNS Servers', E('input', { 'class': 'cbi-input-text', id: 'wan_dns', value: uci.get('network', 'wan', 'dns') || '', placeholder: 'e.g. 8.8.8.8' })),
				E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, 'Enable IPv6'),
					E('div', { 'class': 'cbi-value-field' }, E('input', { type: 'checkbox', id: 'wan_ipv6', checked: uci.get('network', 'wan', 'ipv6') === '1' }))
				]),
				E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, 'Disable DHCP Server'),
					E('div', { 'class': 'cbi-value-field' }, E('input', { type: 'checkbox', id: 'wan_disable_dhcp', checked: uci.get('dhcp', 'lan', 'ignore') === '1' }))
				])
			]);
		};

		var renderWirelessTab = function() {
			var row = function(label, input) {
				return E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, label),
					E('div', { 'class': 'cbi-value-field' }, input)
				]);
			};

			// Channels list
			var ch2g = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'];
			var ch5g = ['36', '40', '44', '48', '52', '56', '60', '64', '100', '104', '108', '112', '116', '120', '124', '128', '132', '136', '140', '149', '153', '157', '161', '165'];

			// In Phicomm K2: radio0 = 5GHz, radio1 = 2.4GHz
			var currentCh2g = uci.get('wireless', 'radio1', 'channel') || '6';
			var currentCh5g = uci.get('wireless', 'radio0', 'channel') || '36';

			var content = [
				renderModeCards(),
				row('IPv4 address', E('input', { 'class': 'cbi-input-text', id: 'w_ip', value: uci.get('network', 'lan', 'ipaddr') || '192.168.1.20' })),
				row('IPv4 netmask', E('input', { 'class': 'cbi-input-text', id: 'w_mask', value: uci.get('network', 'lan', 'netmask') || '255.255.255.0' }))
			];

			if (state.mode === 'ap' || state.mode === 'wds') {
				content.push(row('SSID', E('input', { 'class': 'cbi-input-text', id: 'w_ssid', value: getSSID() })));
			}
			if (state.mode === 'ap') {
				content.push(row('Channel-2GHz', E('select', { 'class': 'cbi-input-select', id: 'w_ch24' }, 
					ch2g.map(function(ch) { return E('option', { value: ch, selected: ch === currentCh2g }, ch + ' (' + (2407 + parseInt(ch)*5) + ' MHz)'); })
				)));
				content.push(row('Channel-5GHz', E('select', { 'class': 'cbi-input-select', id: 'w_ch5' }, 
					ch5g.map(function(ch) { return E('option', { value: ch, selected: ch === currentCh5g }, ch + ' (' + (5000 + parseInt(ch)*5) + ' MHz)'); })
				)));
				content.push(row('MORE GUEST.SSID', E('select', { 'class': 'cbi-input-select', id: 'w_guest' }, [
					E('option', { value: '0' }, 'لا يوجد - 0'),
					E('option', { value: '1' }, '1'),
					E('option', { value: '2' }, '2')
				])));
				content.push(E('div', { 'class': 'cbi-value' }, E('div', { 'class': 'cbi-value-field', style: 'color: #8b93b5; font-size: 12px; padding-top: 5px;' }, 'سيتم إنشاء نقاط بث إضافية على الترددين 2.4 / 5 تستخدم نفس كلمة مرور الشبكة الرئيسية.')));
			}

			if (state.mode === 'wds') {
				content.push(row('WDS Type', E('select', { 'class': 'cbi-input-select', id: 'w_wds_type' }, [
					E('option', { value: 'sender' }, 'Sender'), E('option', { value: 'receiver' }, 'Receiver')
				])));
				content.push(row('WDS ID (Sender)', E('input', { 'class': 'cbi-input-text', id: 'w_wds_id', value: '' })));
				content.push(row('Encryption', E('select', { 'class': 'cbi-input-select', id: 'w_enc' }, [
					E('option', { value: 'none' }, 'None'), E('option', { value: 'psk2' }, 'WPA2-PSK'), E('option', { value: 'hide' }, 'Hide')
				])));
			}

			if (state.mode === 'mesh') {
				content.push(row('Mesh ID', E('input', { 'class': 'cbi-input-text', id: 'w_mesh_id', value: 'WrtMaxMesh' })));
				content.push(row('Encryption', E('select', { 'class': 'cbi-input-select', id: 'w_mesh_enc' }, [
					E('option', { value: 'none' }, 'None'), E('option', { value: 'sae' }, 'WPA3-SAE')
				])));
			}

			content.push(row('Add VLAN', E('input', { 
				'class': 'cbi-input-text', id: 'w_vlan', placeholder: 'Enter VLAN ID (e.g. 20)', value: state.vlanInput,
				input: function(ev) { state.vlanInput = ev.target.value; }
			})));
			content.push(E('div', { 'class': 'cbi-value' }, E('div', { 'class': 'cbi-value-field', style: 'color: #8b93b5; font-size: 12px; padding-top: 5px;' }, 'أدخل رقم VLAN. سيتم إنشاء واجهات وشبكات واي فاي جديدة تلقائياً.')));

			content.push(row('Wifi-Password Protection', E('input', { type: 'checkbox', id: 'w_protect', checked: uci.get('wireless', 'default_radio0', 'encryption') === 'psk2' })));

			return E('div', { 'class': 'cbi-section' }, content);
		};

		var renderMoreTab = function() {
			return E('div', { 'class': 'cbi-section', style: 'text-align: center; padding: 40px; color: #8b93b5;' }, [
				E('h3', { style: 'color: #fff;' }, 'More Settings'),
				E('p', {}, 'Advanced settings, backup, and system tools are available in the standard OpenWrt menus.')
			]);
		};

		// Custom Footer with Buttons
		var renderFooter = function() {
			return E('div', { 'class': 'cbi-page-actions', style: 'margin-top:20px; text-align:right; display:flex; justify-content:flex-end; gap:10px;' }, [
				E('button', { 'class': 'cbi-button cbi-button-action', style: 'background:#6d4cff; color:#fff; padding:10px 20px;', click: function() { self.handleSaveApply(); } }, 'Save & Apply'),
				E('button', { 'class': 'cbi-button cbi-button-save', style: 'background:#5a3de0; color:#fff; padding:10px 20px;', click: function() { self.handleSave(); } }, 'Save'),
				E('button', { 'class': 'cbi-button cbi-button-reset', style: 'background:#f44336; color:#fff; padding:10px 20px;', click: function() { location.reload(); } }, 'Reset')
			]);
		};

		// Main Render
		this.renderView = function() {
			var content = E('div');
			if (state.tab === 'current') content.appendChild(renderCurrentModeTab());
			else if (state.tab === 'wan') content.appendChild(renderWanTab());
			else if (state.tab === 'wireless') content.appendChild(renderWirelessTab());
			else if (state.tab === 'more') content.appendChild(renderMoreTab());

			var container = E('div', { 'class': 'cbi-map' }, [
				E('h2', {}, 'Quick Setup'),
				renderTabs(),
				content,
				renderFooter()
			]);

			var root = document.getElementById('view');
			if (root) {
				dom.content(root, container);
			}
			return container;
		};

		return this.renderView();
	},

	// Save the values from inputs to UCI
	applyChanges: function() {
		var self = this;
		// Network
		var ip = document.getElementById('w_ip');
		var mask = document.getElementById('w_mask');
		if (ip) uci.set('network', 'lan', 'ipaddr', ip.value);
		if (mask) uci.set('network', 'lan', 'netmask', mask.value);

		// Wireless
		var ssid = document.getElementById('w_ssid');
		var ch24 = document.getElementById('w_ch24');
		var ch5 = document.getElementById('w_ch5');

		if (ssid) uci.set('wireless', 'default_radio0', 'ssid', ssid.value);
		if (ch24) uci.set('wireless', 'radio1', 'channel', ch24.value); // 2.4G
		if (ch5) uci.set('wireless', 'radio0', 'channel', ch5.value); // 5G

		// VLAN Logic
		if (state.vlanInput) {
			if (!self.applyVlans(state.vlanInput)) return false;
		}
		return true;
	},

	applyVlans: function(vlanId) {
		if (!vlanId || isNaN(vlanId) || vlanId < 2 || vlanId > 4094) {
			ui.addNotification(null, E('p', 'خطأ: يرجى إدخال رقم VLAN صحيح بين 2 و 4094.'), 'error');
			return false;
		}
		var devName = 'eth0.1.' + vlanId, brName = 'br-vlan' + vlanId, ifName = 'vlan' + vlanId;

		uci.add('network', 'device', 'dev_vlan' + vlanId);
		uci.set('network', 'dev_vlan' + vlanId, 'type', '8021q');
		uci.set('network', 'dev_vlan' + vlanId, 'ifname', 'eth0.1');
		uci.set('network', 'dev_vlan' + vlanId, 'vid', vlanId);
		uci.set('network', 'dev_vlan' + vlanId, 'name', devName);

		uci.add('network', 'device', 'br_vlan' + vlanId);
		uci.set('network', 'br_vlan' + vlanId, 'type', 'bridge');
		uci.set('network', 'br_vlan' + vlanId, 'name', brName);
		uci.set('network', 'br_vlan' + vlanId, 'ports', [devName]);
		uci.set('network', 'br_vlan' + vlanId, 'ipv6', '0');

		uci.add('network', 'interface', ifName);
		uci.set('network', ifName, 'proto', 'none');
		uci.set('network', ifName, 'device', brName);

		uci.add('wireless', 'wifi-iface', 'vlan' + vlanId + '_2g');
		uci.set('wireless', 'vlan' + vlanId + '_2g', 'device', 'radio1'); // 2.4G
		uci.set('wireless', 'vlan' + vlanId + '_2g', 'mode', 'ap');
		uci.set('wireless', 'vlan' + vlanId + '_2g', 'ssid', 'VLAN' + vlanId + '_2G');
		uci.set('wireless', 'vlan' + vlanId + '_2g', 'network', ifName);
		uci.set('wireless', 'vlan' + vlanId + '_2g', 'encryption', 'none');

		uci.add('wireless', 'wifi-iface', 'vlan' + vlanId + '_5g');
		uci.set('wireless', 'vlan' + vlanId + '_5g', 'device', 'radio0'); // 5G
		uci.set('wireless', 'vlan' + vlanId + '_5g', 'mode', 'ap');
		uci.set('wireless', 'vlan' + vlanId + '_5g', 'ssid', 'VLAN' + vlanId + '_5G');
		uci.set('wireless', 'vlan' + vlanId + '_5g', 'network', ifName);
		uci.set('wireless', 'vlan' + vlanId + '_5g', 'encryption', 'none');
		
		return true;
	},

	handleSave: function() {
		if (this.applyChanges()) {
			uci.save();
			ui.addNotification(null, E('p', 'تم حفظ الإعدادات.'), 'info');
		}
	},

	handleSaveApply: function() {
		var self = this;
		if (this.applyChanges()) {
			uci.save().then(function() {
				uci.apply().then(function() {
					ui.addNotification(null, E('p', 'تم تطبيق الإعدادات بنجاح!'), 'info');
					setTimeout(function() { location.reload(); }, 2000);
				});
			});
		}
	}
});
