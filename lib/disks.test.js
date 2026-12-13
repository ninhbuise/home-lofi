import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diskRates, parseDiskstats, parseLsblk } from './disks.js'

const LSBLK = JSON.stringify({
  blockdevices: [
    { name: 'loop0', size: 1000, type: 'loop', mountpoints: ['/snap/x'] },
    {
      name: 'sda', size: 128035676160, type: 'disk', fstype: null, mountpoints: [null], model: 'HFS128G39TND-N21 ', rota: false, tran: 'sata',
      children: [
        { name: 'sda1', size: 1, type: 'part', fstype: 'vfat', mountpoints: ['/boot/efi'] },
        { name: 'sda2', size: 2, type: 'part', fstype: 'swap', mountpoints: ['[SWAP]'] },
        { name: 'sda3', size: 3, type: 'part', fstype: 'ext4', mountpoints: ['/'] },
      ],
    },
    { name: 'sdb', size: 500107862016, type: 'disk', model: 'WDC WD5000LPCX-0', rota: true, tran: 'sata', mountpoints: [null], children: [{ name: 'sdb1', size: 9, type: 'part', fstype: 'ntfs', mountpoints: ['/mnt/data'] }] },
    { name: 'sdc', size: 5, type: 'disk', rota: '1', mountpoints: [null] },
    { name: 'sr0', size: 5, type: 'rom', mountpoints: [null] },
    { name: 'bad name', size: 5, type: 'disk' },
  ],
})

test('parseLsblk: physical disks only, with their mounted partitions', () => {
  const d = parseLsblk(LSBLK)
  assert.deepEqual(d.map((x) => x.name), ['sda', 'sdb', 'sdc'])
  assert.equal(d[0].model, 'HFS128G39TND-N21')
  assert.equal(d[0].rota, false)
  assert.equal(d[1].rota, true)
  assert.equal(d[2].rota, true, '"1" from older lsblk')
  assert.deepEqual(d[0].parts.map((p) => p.mounts[0]), ['/boot/efi', '/'], 'swap is not a mount')
  assert.deepEqual(d[1].parts, [{ name: 'sdb1', fstype: 'ntfs', size: 9, mounts: ['/mnt/data'] }])
  assert.deepEqual(d[2].parts, [])
})

test('parseLsblk: junk in, nothing out', () => {
  assert.deepEqual(parseLsblk('not json'), [])
  assert.deepEqual(parseLsblk('{}'), [])
})

test('parseDiskstats + diskRates: bytes per second and busy %', () => {
  const a = parseDiskstats('   8       0 sda 189168 37615 1000 178040 343594 780389 2000 1130231 0 376848 1436542 0 0 0 0\n')
  const b = parseDiskstats('   8       0 sda 189168 37615 3000 178040 343594 780389 2000 1130231 0 377848 1436542 0 0 0 0\n   8 16 sdb 1 2 3 4 5 6 7 8 0 9 10\n')
  assert.deepEqual(a.sda, { read: 512000, written: 1024000, busyMs: 376848 })
  assert.deepEqual(diskRates(a, b, 2000), { sda: { readBps: 512000, writeBps: 0, busy: 50 } }, 'sdb has no earlier sample')
  assert.deepEqual(diskRates(a, b, 0), {})
})
