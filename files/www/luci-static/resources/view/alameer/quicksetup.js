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
			var ul = E('ul', { 'class': 'cbi-tabmenu' });
			tabs.forEach(function(t) {
				ul.appendChild(E('li', {
					'class': 'cbi-tab' + (state.tab === t.id ? ' cbi-tab-active' : ''),
					click: function() {
						state.tab = t.id;
						self.renderView();
					}
				}, t.title));
			});
			return ul;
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
				E('div', { style: 'display: flex; justify-content: center; gap: 15px;' }, [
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

			var content = [
				renderModeCards(),
				row('IPv4 address', E('input', { 'class': 'cbi-input-text', id: 'w_ip', value: uci.get('network', 'lan', 'ipaddr') || '192.168.1.20' })),
				row('IPv4 netmask', E('input', { 'class': 'cbi-input-text', id: 'w_mask', value: uci.get('network', 'lan', 'netmask') || '255.255.255.0' }))
			];

			if (state.mode === 'ap' || state.mode === 'wds') {
				content.push(row('SSID', E('input', { 'class': 'cbi-input-text', id: 'w_ssid', value: getSSID() })));
			}
			if (state.mode === 'ap') {
				content.push(row('Channel-2GHz', E('input', { 'class': 'cbi-input-text', id: 'w_ch24', value: uci.get('wireless', 'radio0', 'channel') || '6' })));
				content.push(row('Channel-5GHz', E('input', { 'class': 'cbi-input-text', id: 'w_ch5', value: uci.get('wireless', 'radio1', 'channel') || '36' })));
				content.push(row('MORE GUEST.SSID', E('select', { 'class': 'cbi-input-select', id: 'w_guest' }, [
					E('option', { value: '0' }, 'لا يوجد - 0'),
					E('option', { value: '1' }, '1'),
					E('option', { value: '2' }, '2')
				])));
				content.push(E('div', { 'class': 'cbi-value' }, E('div', { 'class': 'cbi-value-field', style: 'margin-left: 35%; color: #8b93b5; font-size: 12px;' }, 'سيتم إنشاء نقاط بث إضافية على الترددين 2.4 / 5 تستخدم نفس كلمة مرور الشبكة الرئيسية.')));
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
			content.push(E('div', { 'class': 'cbi-value' }, E('div', { 'class': 'cbi-value-field', style: 'margin-left: 35%; color: #8b93b5; font-size: 12px;' }, 'أدخل رقم VLAN. سيتم إنشاء واجهات وشبكات واي فاي جديدة تلقائياً.')));

			content.push(row('Wifi-Password Protection', E('input', { type: 'checkbox', id: 'w_protect', checked: uci.get('wireless', 'default_radio0', 'encryption') === 'psk2' })));

			return E('div', { 'class': 'cbi-section' }, content);
		};

		var renderMoreTab = function() {
			return E('div', { 'class': 'cbi-section', style: 'text-align: center; padding: 40px; color: #8b93b5;' }, [
				E('h3', { style: 'color: #fff;' }, 'More Settings'),
				E('p', {}, 'Advanced settings, backup, and system tools are available in the standard OpenWrt menus.')
			]);
		};

		// Main Render logic
		this.renderView = function() {
			var content = E('div');
			if (state.tab === 'current') content.appendChild(renderCurrentModeTab());
			else if (state.tab === 'wan') content.appendChild(renderWanTab());
			else if (state.tab === 'wireless') content.appendChild(renderWirelessTab());
			else if (state.tab === 'more') content.appendChild(renderMoreTab());

			var container = E('div', { 'class': 'cbi-map' }, [
				E('h2', {}, 'Quick Setup'),
				renderTabs(),
				content
			]);

			var root = document.getElementById('view');
			if (root) {
				dom.content(root, container);
			}
			return container;
		};

		return this.renderView();
	},

	applyVlans: function(vlanId) {
		if (!vlanId || isNaN(vlanId) || vlanId < 2 || vlanId > 4094) {
			ui.addNotification(null, E('p', 'خطأ: يرجى إدخال رقم VLAN صحيح بين 2 و 4094.'), 'error');
			return false;
		}
		var devName = 'eth0.1.' + vlanId, brName = 'br-vlan' + vlanId, ifName = 'vlan' + vlanId;

		// 1. Device (802.1q)
		uci.add('network', 'device', 'dev_vlan' + vlanId);
		uci.set('network', 'dev_vlan' + vlanId, 'type', '8021q');
		uci.set('network', 'dev_vlan' + vlanId, 'ifname', 'eth0.1');
		uci.set('network', 'dev_vlan' + vlanId, 'vid', vlanId);
		uci.set('network', 'dev_vlan' + vlanId, 'name', devName);

		// 2. Bridge
		uci.add('network', 'device', 'br_vlan' + vlanId);
		uci.set('network', 'br_vlan' + vlanId, 'type', 'bridge');
		uci.set('network', 'br_vlan' + vlanId, 'name', brName);
		uci.set('network', 'br_vlan' + vlanId, 'ports', [devName]);
		uci.set('network', 'br_vlan' + vlanId, 'ipv6', '0');

		// 3. Interface (Unmanaged)
		uci.add('network', 'interface', ifName);
		uci.set('network', ifName, 'proto', 'none');
		uci.set('network', ifName, 'device', brName);

		// 4. Wireless (2.4G & 5G)
		uci.add('wireless', 'wifi-iface', 'vlan' + vlanId + '_2g');
		uci.set('wireless', 'vlan' + vlanId + '_2g', 'device', 'radio1');
		uci.set('wireless', 'vlan' + vlanId + '_2g', 'mode', 'ap');
		uci.set('wireless', 'vlan' + vlanId + '_2g', 'ssid', 'VLAN' + vlanId + '_2G');
		uci.set('wireless', 'vlan' + vlanId + '_2g', 'network', ifName);
		uci.set('wireless', 'vlan' + vlanId + '_2g', 'encryption', 'none');

		uci.add('wireless', 'wifi-iface', 'vlan' + vlanId + '_5g');
		uci.set('wireless', 'vlan' + vlanId + '_5g', 'device', 'radio0');
		uci.set('wireless', 'vlan' + vlanId + '_5g', 'mode', 'ap');
		uci.set('wireless', 'vlan' + vlanId + '_5g', 'ssid', 'VLAN' + vlanId + '_5G');
		uci.set('wireless', 'vlan' + vlanId + '_5g', 'network', ifName);
		uci.set('wireless', 'vlan' + vlanId + '_5g', 'encryption', 'none');
		
		return true;
	},

	handleSave: function() {
		if (state.vlanInput && !this.applyVlans(state.vlanInput)) return;
		uci.save();
	},

	handleSaveApply: function() {
		if (state.vlanInput && !this.applyVlans(state.vlanInput)) return;
		uci.save().then(function() {
			uci.apply().then(function() {
				ui.addNotification(null, E('p', 'تم تطبيق الإعدادات بنجاح!'), 'info');
			});
		});
	}
});
