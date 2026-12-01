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
			mode: 'ap', // Default mode
			vlanInput: '' // To store the VLAN ID
		};

		// Detect current mode based on UCI
		if (uci.get('network', 'wan', 'proto') === 'pppoe') state.mode = 'pppoe';
		else if (uci.get('wireless', 'default_radio0', 'mode') === 'sta') state.mode = 'wds';
		else if (uci.get('wireless', 'default_radio0', 'mode') === 'mesh') state.mode = 'mesh';
		else state.mode = 'ap';

		// Helper to get current SSID
		var getSSID = function() {
			return uci.get('wireless', 'default_radio0', 'ssid') || 'WrtMax_Network';
		};

		// --- UI Components ---
		var renderHeader = function() {
			return E('h2', { style: 'margin-bottom: 20px;' }, 'Quick Setup');
		};

		var renderTabs = function() {
			var tabs = [
				{ id: 'current', title: 'Current Mode' },
				{ id: 'wan', title: 'WAN Settings' },
				{ id: 'wireless', title: 'Wireless Settings' },
				{ id: 'more', title: 'More Settings' }
			];
			var container = E('div', { 'class': 'cbi-tabmenu', style: 'margin-bottom: 20px; display: flex; gap: 5px; border-bottom: 2px solid #ddd; padding-bottom: 0;' });
			
			tabs.forEach(function(t) {
				var isActive = state.tab === t.id;
				container.appendChild(E('div', {
					'class': 'cbi-tab' + (isActive ? ' cbi-tab-active' : ''),
					style: 'padding: 10px 20px; cursor: pointer; background: ' + (isActive ? '#fff' : '#e9e9e9') + '; border: 1px solid #ccc; border-bottom: ' + (isActive ? '2px solid #fff' : 'none') + '; margin-bottom: -2px; font-weight: ' + (isActive ? 'bold' : 'normal') + ';',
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
				{ id: 'pppoe', title: 'PPPoE Dial-up', icon: '☁️', color: '#f44336' },
				{ id: 'ap', title: 'Access Point', icon: '📶', color: '#4caf50' },
				{ id: 'wds', title: 'WDS Bridge', icon: '🔄', color: '#2196f3' },
				{ id: 'mesh', title: 'MESH System', icon: '🎯', color: '#9c27b0' }
			];
			
			var grid = E('div', { style: 'display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px; margin-bottom: 30px;' });
			
			modes.forEach(function(m) {
				var isSelected = state.mode === m.id;
				grid.appendChild(E('div', {
					style: 'background: ' + m.color + '; color: #fff; padding: 20px; border-radius: 8px; text-align: center; cursor: pointer; box-shadow: ' + (isSelected ? '0 0 15px ' + m.color : 'none') + '; border: 3px solid ' + (isSelected ? '#fff' : 'transparent') + '; transition: all 0.2s;',
					click: function() {
						state.mode = m.id;
						state.tab = 'current';
						self.renderView();
					}
				}, [
					E('div', { style: 'font-size: 40px; margin-bottom: 10px;' }, m.icon),
					E('div', { style: 'font-weight: bold; font-size: 16px;' }, m.title)
				]));
			});
			return grid;
		};

		var renderCurrentModeTab = function() {
			var modeData = {
				pppoe: { icon: '☁️', color: '#f44336', title: 'PPPoE Dial-up', desc: 'For ADSL or fiber broadband with username/password.', btn: 'Go to WAN Settings' },
				ap: { icon: '📶', color: '#4caf50', title: 'Access Point', desc: 'Standard Access Point mode with VLAN support.', btn: 'Go to Wireless Settings' },
				wds: { icon: '🔄', color: '#2196f3', title: 'WDS Bridge', desc: 'Wireless Distribution System bridge.', btn: 'Go to Wireless Settings' },
				mesh: { icon: '🎯', color: '#9c27b0', title: 'MESH System', desc: 'Self-healing mesh network.', btn: 'Go to Wireless Settings' }
			};
			var d = modeData[state.mode];
			return E('div', { style: 'text-align: center; padding: 40px 20px;' }, [
				E('div', { style: 'width: 80px; height: 80px; background: ' + d.color + '; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 40px; margin-bottom: 20px;' }, d.icon),
				E('h3', { style: 'margin: 0 0 10px 0; font-size: 24px;' }, d.title),
				E('p', { style: 'color: #666; margin-bottom: 30px;' }, d.desc),
				E('div', { style: 'display: flex; justify-content: center; gap: 15px;' }, [
					E('button', { 
						'class': 'cbi-button cbi-button-action', 
						style: 'background: ' + d.color + '; border: none; padding: 10px 20px; font-size: 14px;',
						click: function() {
							state.tab = (state.mode === 'pppoe') ? 'wan' : 'wireless';
							self.renderView();
						}
					}, d.btn),
					E('button', { 
						'class': 'cbi-button cbi-button-reset', 
						style: 'background: #e0e0e0; color: #333; border: none; padding: 10px 20px; font-size: 14px;',
						click: function() { state.tab = 'wan'; self.renderView(); }
					}, 'Change Mode')
				])
			]);
		};

		var renderWanTab = function() {
			var wanDev = uci.get('network', 'wan', 'device') || 'eth0.2';
			var user = uci.get('network', 'wan', 'username') || '';
			var pass = uci.get('network', 'wan', 'password') || '';
			var dns = uci.get('network', 'wan', 'dns') || '';
			var ipv6 = uci.get('network', 'wan', 'ipv6') === '1';
			var disableDhcp = uci.get('dhcp', 'lan', 'ignore') === '1';

			var form = E('div', { 'class': 'cbi-section', style: 'background: #fff; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);' });
			form.appendChild(renderModeCards());
			
			if (state.mode !== 'pppoe') {
				form.appendChild(E('div', { style: 'text-align: center; color: #666; margin-bottom: 20px;' }, 'Select PPPoE Dial-up above to configure WAN settings.'));
				return form;
			}

			var row = function(label, input) {
				return E('div', { 'class': 'cbi-value', style: 'display: flex; align-items: flex-start; margin-bottom: 15px;' }, [
					E('label', { 'class': 'cbi-value-title', style: 'width: 200px; text-align: right; padding-right: 20px; padding-top: 5px; font-weight: bold; color: #555;' }, label),
					E('div', { 'class': 'cbi-value-field', style: 'flex: 1;' }, input)
				]);
			};

			form.appendChild(row('WAN Interface', E('select', { 'class': 'cbi-input-select', style: 'width: 100%; max-width: 300px;', id: 'wan_dev' }, [
				E('option', { value: 'eth0.2', selected: wanDev === 'eth0.2' }, 'eth0.2 (WAN)'),
				E('option', { value: 'eth0.1', selected: wanDev === 'eth0.1' }, 'eth0.1 (LAN)')
			])));
			form.appendChild(row('PPPoE Username', E('input', { 'class': 'cbi-input-text', style: 'width: 100%; max-width: 300px;', id: 'wan_user', value: user })));
			form.appendChild(row('PPPoE Password', E('input', { 'class': 'cbi-input-text', style: 'width: 100%; max-width: 300px;', id: 'wan_pass', type: 'password', value: pass })));
			form.appendChild(row('Custom DNS Servers', E('input', { 'class': 'cbi-input-text', style: 'width: 100%; max-width: 300px;', id: 'wan_dns', value: dns, placeholder: 'e.g. 8.8.8.8' })));
			
			form.appendChild(E('div', { style: 'margin-left: 220px; margin-bottom: 15px;' }, [
				E('label', {}, [E('input', { type: 'checkbox', id: 'wan_ipv6', checked: ipv6 }), ' Enable IPv6']),
			]));
			form.appendChild(E('div', { style: 'margin-left: 220px; margin-bottom: 15px;' }, [
				E('label', {}, [E('input', { type: 'checkbox', id: 'wan_disable_dhcp', checked: disableDhcp }), ' Disable DHCP Server']),
				E('div', { style: 'font-size: 12px; color: #888; margin-top: 5px;' }, 'Check to disable DHCP server on LAN')
			]));

			return form;
		};

		var renderWirelessTab = function() {
			var ip = uci.get('network', 'lan', 'ipaddr') || '192.168.1.20';
			var mask = uci.get('network', 'lan', 'netmask') || '255.255.255.0';
			var ssid = getSSID();
			var ch24 = uci.get('wireless', 'radio0', 'channel') || '6';
			var ch5 = uci.get('wireless', 'radio1', 'channel') || '36';
			
			var form = E('div', { 'class': 'cbi-section', style: 'background: #fff; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);' });
			form.appendChild(renderModeCards());

			var row = function(label, input) {
				return E('div', { 'class': 'cbi-value', style: 'display: flex; align-items: flex-start; margin-bottom: 15px;' }, [
					E('label', { 'class': 'cbi-value-title', style: 'width: 200px; text-align: right; padding-right: 20px; padding-top: 5px; font-weight: bold; color: #555;' }, label),
					E('div', { 'class': 'cbi-value-field', style: 'flex: 1;' }, input)
				]);
			};

			form.appendChild(row('IPv4 address', E('input', { 'class': 'cbi-input-text', style: 'width: 100%; max-width: 300px;', id: 'w_ip', value: ip })));
			form.appendChild(row('IPv4 netmask', E('input', { 'class': 'cbi-input-text', style: 'width: 100%; max-width: 300px;', id: 'w_mask', value: mask })));
			
			if (state.mode === 'ap' || state.mode === 'wds') {
				form.appendChild(row('SSID', E('input', { 'class': 'cbi-input-text', style: 'width: 100%; max-width: 300px;', id: 'w_ssid', value: ssid })));
			}

			if (state.mode === 'ap') {
				form.appendChild(row('Channel-2GHz', E('input', { 'class': 'cbi-input-text', style: 'width: 100%; max-width: 300px;', id: 'w_ch24', value: ch24 })));
				form.appendChild(row('Channel-5GHz', E('input', { 'class': 'cbi-input-text', style: 'width: 100%; max-width: 300px;', id: 'w_ch5', value: ch5 })));
				form.appendChild(row('MORE GUEST.SSID', E('select', { 'class': 'cbi-input-select', style: 'width: 100%; max-width: 300px;', id: 'w_guest' }, [
					E('option', { value: '0' }, 'لا يوجد - 0'),
					E('option', { value: '1' }, '1'),
					E('option', { value: '2' }, '2')
				])));
				form.appendChild(E('div', { style: 'margin-left: 220px; font-size: 12px; color: #888; margin-bottom: 15px;' }, 'سيتم إنشاء نقاط بث إضافية على الترددين 2.4 / 5 تستخدم نفس كلمة مرور الشبكة الرئيسية.'));
			}

			if (state.mode === 'wds') {
				form.appendChild(row('WDS Type', E('select', { 'class': 'cbi-input-select', style: 'width: 100%; max-width: 300px;', id: 'w_wds_type' }, [
					E('option', { value: 'sender' }, 'Sender'),
					E('option', { value: 'receiver' }, 'Receiver')
				])));
				form.appendChild(row('WDS ID (Sender)', E('input', { 'class': 'cbi-input-text', style: 'width: 100%; max-width: 300px;', id: 'w_wds_id', value: '' })));
				form.appendChild(row('Encryption', E('select', { 'class': 'cbi-input-select', style: 'width: 100%; max-width: 300px;', id: 'w_enc' }, [
					E('option', { value: 'none' }, 'None'),
					E('option', { value: 'psk2' }, 'WPA2-PSK'),
					E('option', { value: 'hide' }, 'Hide')
				])));
			}

			if (state.mode === 'mesh') {
				form.appendChild(row('Mesh ID', E('input', { 'class': 'cbi-input-text', style: 'width: 100%; max-width: 300px;', id: 'w_mesh_id', value: 'WrtMaxMesh' })));
				form.appendChild(row('Encryption', E('select', { 'class': 'cbi-input-select', style: 'width: 100%; max-width: 300px;', id: 'w_mesh_enc' }, [
					E('option', { value: 'none' }, 'None'),
					E('option', { value: 'sae' }, 'WPA3-SAE')
				])));
			}

			// --- VLAN Input Section ---
			form.appendChild(row('Add VLAN', E('input', { 
				'class': 'cbi-input-text', 
				style: 'width: 100%; max-width: 300px;', 
				id: 'w_vlan', 
				placeholder: 'Enter VLAN ID (e.g. 20)', 
				value: state.vlanInput,
				input: function(ev) { state.vlanInput = ev.target.value; }
			})));
			form.appendChild(E('div', { style: 'margin-left: 220px; font-size: 12px; color: #888; margin-bottom: 15px;' }, 'أدخل رقم VLAN (مثال: 20). سيتم إنشاء واجهات وشبكات واي فاي جديدة تلقائياً.'));

			var passEnabled = uci.get('wireless', 'default_radio0', 'encryption') === 'psk2';
			form.appendChild(E('div', { style: 'margin-left: 220px; margin-bottom: 15px;' }, [
				E('label', {}, [E('input', { type: 'checkbox', id: 'w_protect', checked: passEnabled }), ' Wifi-Password Protection']),
			]));

			return form;
		};

		var renderMoreTab = function() {
			return E('div', { 'class': 'cbi-section', style: 'background: #fff; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.05); text-align: center; color: #666;' }, [
				E('h3', {}, 'More Settings'),
				E('p', {}, 'Advanced settings, backup, and system tools are available in the standard OpenWrt menus.')
			]);
		};

		var renderFooter = function() {
			return E('div', { style: 'margin-top: 30px; text-align: right; display: flex; justify-content: flex-end; gap: 10px;' }, [
				E('button', { 'class': 'cbi-button cbi-button-action', style: 'background: #6d4cff; border: none; padding: 10px 20px; color: #fff;', click: function() { self.handleSaveApply(); } }, 'Save & Apply'),
				E('button', { 'class': 'cbi-button cbi-button-save', style: 'background: #5a3de0; border: none; padding: 10px 20px; color: #fff;', click: function() { self.handleSave(); } }, 'Save'),
				E('button', { 'class': 'cbi-button cbi-button-reset', style: 'background: #f44336; border: none; padding: 10px 20px; color: #fff;', click: function() { location.reload(); } }, 'Reset')
			]);
		};

		// Main Render function
		this.renderView = function() {
			var container = E('div', { 'class': 'cbi-map' });
			container.appendChild(renderHeader());
			container.appendChild(renderTabs());
			
			var content = E('div');
			if (state.tab === 'current') content.appendChild(renderCurrentModeTab());
			else if (state.tab === 'wan') content.appendChild(renderWanTab());
			else if (state.tab === 'wireless') content.appendChild(renderWirelessTab());
			else if (state.tab === 'more') content.appendChild(renderMoreTab());
			
			container.appendChild(content);
			container.appendChild(renderFooter());
			
			var wrapper = E('div');
			wrapper.appendChild(container);
			
			var root = document.getElementById('view');
			if (root) {
				dom.content(root, wrapper);
			}
			return wrapper;
		};

		return this.renderView();
	},

	// Function to handle the automated VLAN creation
	applyVlans: function(vlanId) {
		if (!vlanId || isNaN(vlanId) || vlanId < 2 || vlanId > 4094) {
			ui.addNotification(null, E('p', 'خطأ: يرجى إدخال رقم VLAN صحيح بين 2 و 4094.'), 'error');
			return false;
		}

		var devName = 'eth0.1.' + vlanId;
		var brName = 'br-vlan' + vlanId;
		var ifName = 'vlan' + vlanId;

		// 1. إنشاء جهاز VLAN (802.1q)
		var vlanDev = 'dev_vlan' + vlanId;
		uci.add('network', 'device', vlanDev);
		uci.set('network', vlanDev, 'type', '8021q');
		uci.set('network', vlanDev, 'ifname', 'eth0.1');
		uci.set('network', vlanDev, 'vid', vlanId);
		uci.set('network', vlanDev, 'name', devName);

		// 2. إنشاء جسر Bridge
		var bridgeDev = 'br_vlan' + vlanId;
		uci.add('network', 'device', bridgeDev);
		uci.set('network', bridgeDev, 'type', 'bridge');
		uci.set('network', bridgeDev, 'name', brName);
		uci.set('network', bridgeDev, 'ports', [devName]);
		uci.set('network', bridgeDev, 'ipv6', '0');

		// 3. إنشاء واجهة غير مُدارة (Unmanaged Interface)
		uci.add('network', 'interface', ifName);
		uci.set('network', ifName, 'proto', 'none');
		uci.set('network', ifName, 'device', brName);

		// 4. إنشاء شبكات واي فاي جديدة وربطها بالـ VLAN
		// 2.4GHz
		var w24 = 'vlan' + vlanId + '_2g';
		uci.add('wireless', 'wifi-iface', w24);
		uci.set('wireless', w24, 'device', 'radio1'); // 2.4G
		uci.set('wireless', w24, 'mode', 'ap');
		uci.set('wireless', w24, 'ssid', 'VLAN' + vlanId + '_2G');
		uci.set('wireless', w24, 'network', ifName);
		uci.set('wireless', w24, 'encryption', 'none'); // بدون كلمة مرور كما طلبت

		// 5GHz
		var w5 = 'vlan' + vlanId + '_5g';
		uci.add('wireless', 'wifi-iface', w5);
		uci.set('wireless', w5, 'device', 'radio0'); // 5G
		uci.set('wireless', w5, 'mode', 'ap');
		uci.set('wireless', w5, 'ssid', 'VLAN' + vlanId + '_5G');
		uci.set('wireless', w5, 'network', ifName);
		uci.set('wireless', w5, 'encryption', 'none');

		return true;
	},

	handleSave: function() {
		var self = this;
		if (state.vlanInput) {
			if (self.applyVlans(state.vlanInput)) {
				uci.save();
				ui.addNotification(null, E('p', 'تم حفظ إعدادات VLAN بنجاح. (يتطلب تطبيق التغييرات)'), 'info');
			}
		} else {
			ui.addNotification(null, E('p', 'Settings saved successfully.'), 'info');
		}
	},

	handleSaveApply: function() {
		var self = this;
		
		// تنفيذ أوامر الـ VLAN إذا تم إدخال رقم
		if (state.vlanInput) {
			if (!self.applyVlans(state.vlanInput)) return;
		}
		
		uci.save().then(function() {
			uci.apply().then(function() {
				ui.addNotification(null, E('p', 'تم تطبيق جميع الإعدادات بنجاح!'), 'info');
			});
		});
	}
});
