import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, MAC_RE, parseDevices, parseInfo, parseShow } from './bluetooth.js'

test('parseDevices: named devices only', () => {
  const out = 'Device 22:22:11:DF:F8:E4 VNPT SmartBox 2x\nDevice 7A:0A:10:98:62:02 7A-0A-10-98-62-02\nDevice AA:BB:CC:DD:EE:FF Stanmore IV\nDevice C3:86:DF:12:45:B7 STANMORE IV [LE]\n'
  assert.deepEqual(parseDevices(out), [
    { mac: '22:22:11:DF:F8:E4', name: 'VNPT SmartBox 2x' },
    { mac: 'AA:BB:CC:DD:EE:FF', name: 'Stanmore IV' },
  ])
})

test('parseInfo: flags, rssi, battery', () => {
  const out = `Device AA:BB:CC:DD:EE:FF (public)
	Name: Stanmore IV
	Alias: Stanmore IV
	Class: 0x00240414 (2360340)
	Icon: audio-card
	Paired: yes
	Bonded: yes
	Trusted: no
	Connected: yes
	RSSI: 0xffffffc4 (-60)
	Battery Percentage: 0x50 (80)`
  assert.deepEqual(parseInfo(out), { name: 'Stanmore IV', icon: 'audio-card', paired: true, trusted: false, connected: true, rssi: -60, battery: 80 })
  assert.deepEqual(parseInfo(''), { name: null, icon: null, paired: false, trusted: false, connected: false, rssi: null, battery: null })
})

test('parseShow', () => {
  assert.deepEqual(parseShow('\tPowered: yes\n\tDiscovering: no'), { powered: true, discovering: false })
})

test('act: rejects a bad address before running anything', async () => {
  assert.ok(MAC_RE.test('AA:BB:CC:DD:EE:FF'))
  for (const mac of [undefined, '', 'aa:bb', 'AA:BB:CC:DD:EE:FF; reboot', '--help']) {
    assert.match(await act({ action: 'connect', mac }), /device address/)
  }
})
