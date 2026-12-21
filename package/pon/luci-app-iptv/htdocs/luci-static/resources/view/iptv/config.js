// SPDX-License-Identifier: Apache-2.0

'use strict';
'require form';
'require network';
'require uci';
'require view';

function validateIfname(sectionId, value) {
	if (!/^[A-Za-z0-9_.:-]{1,15}$/.test(value || ''))
		return _('Use a Linux network device name containing at most 15 characters.');

	return true;
}

function validateEgressQos(sectionId, value) {
	var tokens, i;

	if (!value)
		return true;

	value = value.trim();
	if (/^[0-7]$/.test(value))
		return true;

	tokens = value.split(/\s+/);
	for (i = 0; i < tokens.length; i++) {
		if (!/^[0-9]+:[0-7]$/.test(tokens[i]))
			return _('Enter a single 802.1p priority (0-7) or space-separated mappings such as "0:4" or "0:4 1:4".');
	}

	return true;
}

return view.extend({
	load: function() {
		return network.getDevices();
	},

	render: function(devices) {
		var m, s, o, currentPort, lanPorts;

		m = new form.Map('iptv', _('IPTV'),
			_('Bind one LAN port to the operator IPTV VLAN. Applying the configuration removes the selected port from br-lan.'));

		s = m.section(form.NamedSection, 'config', 'iptv');
		s.anonymous = true;
		s.addremove = false;

		o = s.option(form.Flag, 'enabled', _('Enable'));
		o.default = '0';
		o.rmempty = false;

		o = s.option(form.Flag, 'preserve_config', _('Preserve manual network/firewall config'),
			_('Do not overwrite /etc/config/network or /etc/config/firewall (useful when using omcproxy or custom VLAN/bridge rules). Note: reboots never rebuild existing IPTV configs automatically.'));
		o.default = '0';
		o.rmempty = false;
		o.depends('enabled', '1');

		currentPort = uci.get('iptv', 'config', 'lan_port');
		lanPorts = devices.map(function(device) {
			return device.getName();
		}).filter(function(name) {
			return /^lan[0-9]+$/.test(name);
		}).sort();

		o = s.option(form.ListValue, 'lan_port', _('IPTV LAN port'),
			_('The selected port is dedicated to the set-top box.'));
		o.rmempty = false;
		lanPorts.forEach(function(name) {
			o.value(name);
		});
		if (currentPort && lanPorts.indexOf(currentPort) < 0)
			o.value(currentPort);
		o.depends('enabled', '1');

		o = s.option(form.Value, 'uplink', _('Uplink device'),
			_('Network device carrying the operator VLANs, normally pon0.'));
		o.default = 'pon0';
		o.rmempty = false;
		o.validate = validateIfname;
		o.depends('enabled', '1');

		o = s.option(form.Value, 'service_vlan', _('Service VLAN'),
			_('Carries DHCP, authentication, video on demand and, when no separate multicast VLAN is set, multicast traffic.'));
		o.placeholder = '43';
		o.datatype = 'range(1,4094)';
		o.rmempty = false;
		o.depends('enabled', '1');

		o = s.option(form.Value, 'service_egress_qos', _('Service VLAN Egress QoS (802.1p)'),
			_('Optional. Required by some China Unicom / Telecom IPTV lines for authentication. Enter a single priority (0-7, maps all egress frames) or explicit netifd mappings (e.g. "0:4").'));
		o.placeholder = '4';
		o.rmempty = true;
		o.validate = validateEgressQos;
		o.depends('enabled', '1');

		o = s.option(form.Value, 'multicast_vlan', _('Multicast VLAN'),
			_('Optional. In separate multicast VLAN mode, IPv4 multicast flows downstream and IGMP is allowed upstream.'));
		o.placeholder = '40';
		o.datatype = 'range(1,4094)';
		o.rmempty = true;
		o.depends('enabled', '1');
		o.validate = function(sectionId, value) {
			var serviceVlan = this.section.formvalue(sectionId, 'service_vlan');

			if (value && value === serviceVlan)
				return _('Leave the multicast VLAN empty when both services use the same VLAN.');

			return true;
		};

		o = s.option(form.Value, 'multicast_egress_qos', _('Multicast VLAN Egress QoS (802.1p)'),
			_('Optional. Egress 802.1p priority mapping for the multicast VLAN device (e.g. "4" or "0:4").'));
		o.placeholder = '';
		o.rmempty = true;
		o.validate = validateEgressQos;
		o.depends('enabled', '1');

		o = s.option(form.Value, 'igmp_vlan', _('IGMP upstream VLAN'),
			_('Optional. Leave empty to use the multicast VLAN, or the service VLAN when no separate multicast VLAN is configured.'));
		o.placeholder = _('Same as multicast traffic');
		o.datatype = 'range(1,4094)';
		o.rmempty = true;
		o.depends('enabled', '1');

		o = s.option(form.Value, 'igmp_egress_qos', _('IGMP VLAN Egress QoS (802.1p)'),
			_('Optional. Egress 802.1p priority mapping for the dedicated IGMP upstream VLAN device (e.g. "4" or "0:4").'));
		o.placeholder = '';
		o.rmempty = true;
		o.validate = validateEgressQos;
		o.depends('enabled', '1');

		return m.render();
	}
});
