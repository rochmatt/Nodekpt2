import test from 'node:test';
import assert from 'node:assert/strict';
import { groupOsOptions, pickVersion, isWindowsOs, normalizeHostname, hostnameError, parseSshKeys, passwordError, generatePassword, buildReinstallBody, PASSWORD_ALPHABET } from '../src/app/lib/reinstallForm.mjs';

// The 11 live images on 2026-12-02 (GET /api/buyer/vps/:id/reinstall/options), in server order.
const LIVE = [
  ['ubuntu-22.04', 'Ubuntu 22.04 LTS', 'ubuntu', 'root'], ['ubuntu-24.04', 'Ubuntu 24.04 LTS', 'ubuntu', 'root'],
  ['debian-12', 'Debian 12 Bookworm', 'debian', 'root'], ['almalinux-9', 'AlmaLinux 9', 'alma', 'root'],
  ['centos-stream-9', 'CentOS Stream 9', 'centos', 'root'], ['rocky-9', 'Rocky Linux 9', 'rocky', 'root'],
  ['win-server-2019', 'Windows Server 2019', 'windows', 'Administrator'], ['win-server-2022', 'Windows Server 2022', 'windows', 'Administrator'],
  ['win-server-2012-r2', 'Windows Server 2012 R2', 'windows', 'Administrator'], ['win-10-desktop', 'Windows 10 Desktop', 'windows', 'Administrator'],
  ['win-10-spectre', 'Windows 10 Spectre', 'windows', 'Administrator'],
].map(([slug, name, family, defaultUsername]) => ({ slug, name, family, defaultUsername, isCurrent: false, isDefault: false }));
const KEY = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOq9 qa';
const ubuntu = LIVE[1], win = LIVE[7];

test('groupOsOptions groups the live catalog', () => {
  const groups = groupOsOptions(LIVE);
  assert.deepEqual(groups.map((g) => g.label), ['Ubuntu', 'Debian', 'AlmaLinux', 'CentOS Stream', 'Rocky Linux', 'Windows']);
  assert.deepEqual(groups.map((g) => g.options.length), [2, 1, 1, 1, 1, 5]);
  assert.deepEqual(groups.map((g) => g.isWindows), [false, false, false, false, false, true]);
});

test('pickVersion prefers current then default then first', () => {
  const opts = LIVE.slice(6, 9).map((o) => ({ ...o }));
  assert.equal(pickVersion({ options: opts }).slug, 'win-server-2019');
  opts[2].isDefault = true;
  assert.equal(pickVersion({ options: opts }).slug, 'win-server-2012-r2');
  opts[1].isCurrent = true;
  assert.equal(pickVersion({ options: opts }).slug, 'win-server-2022');
});

test('isWindowsOs matches the backend rule', () => {
  assert.equal(isWindowsOs(win), true);
  assert.equal(isWindowsOs({ slug: 'win-server-2019', family: '' }), true);
  assert.equal(isWindowsOs(ubuntu), false);
});

test('hostname rules', () => {
  assert.equal(normalizeHostname('  Web1.Example.com '), 'web1.example.com');
  assert.equal(hostnameError('Web1.Example.com'), null);
  for (const v of ['web_1', '-a', 'a..b', 'web 1', '.web']) assert.equal(hostnameError(v), 'hostnameInvalid', v);
  assert.equal(hostnameError('web1.example.com.'), 'hostnameTrailingDot');
  assert.equal(hostnameError('a'.repeat(64)), 'hostnameTooLong');
  assert.equal(hostnameError(''), 'hostnameRequired');
});

test('parseSshKeys accepts CRLF and blank lines', () => {
  assert.deepEqual(parseSshKeys(`${KEY}\r\n\r\n  ${KEY}2  \n`), { keys: [KEY, `${KEY}2`], error: null });
  assert.deepEqual(parseSshKeys('  \n'), { keys: [], error: null });
});
test('parseSshKeys mirrors the server: plain ASCII, space/tab separators, no DSA', () => {
  assert.deepEqual(parseSshKeys(KEY.replace(' ', '\u00a0')).error, { key: 'sshInvalidLine', line: 1 });
  assert.deepEqual(parseSshKeys(`${KEY}\nssh-dss AAAAB3NzaC1kc3MAAACBAP`).error, { key: 'sshInvalidLine', line: 2 });
  assert.equal(parseSshKeys(KEY.replace(' ', '\t')).error, null);
});
test('11 keys → sshTooMany', () => assert.equal(parseSshKeys(Array(11).fill(KEY).join('\n')).error, 'sshTooMany'));
test('bad second line → sshInvalidLine 2', () => assert.deepEqual(parseSshKeys(`${KEY}\nnot-a-key`).error, { key: 'sshInvalidLine', line: 2 }));

test('passwordError mirrors the server rules', () => {
  assert.equal(passwordError(''), null);
  assert.equal(passwordError('abc'), 'pwLength');
  assert.equal(passwordError('a'.repeat(73)), 'pwLength');
  assert.equal(passwordError('abc defgh'), 'pwChars');
  assert.equal(passwordError('/abcdefg1'), 'pwSlash');
  assert.equal(passwordError('abcdefgh1'), null);
  assert.equal(passwordError('abcdefgh1', { windows: true }), 'pwWindowsClasses');
  assert.equal(passwordError('MyAdministrator1!', { windows: true, username: 'Administrator' }), 'pwWindowsUser');
  assert.equal(passwordError('Abcdefg1', { windows: true, username: 'Administrator' }), null);
});

test('generatePassword: 16 chars, alphabet only, all 3 classes, passes the Windows rules', () => {
  for (let i = 0; i < 200; i++) {
    const pw = generatePassword();
    assert.equal(pw.length, 16);
    assert.ok([...pw].every((c) => PASSWORD_ALPHABET.includes(c)), pw);
    assert.ok(/[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw), pw);
    assert.equal(passwordError(pw, { windows: true, username: 'Administrator' }), null);
  }
});

const base = { option: ubuntu, password: '', hostname: 'old.host', currentHostname: 'old.host', sshKeys: '', accessFields: true, nodeType: 'PROXMOX' };
test('buildReinstallBody sends everything the buyer set', () => {
  assert.deepEqual(buildReinstallBody({ ...base, password: 'Abcdefg1', hostname: 'Web1.Example.com', sshKeys: `${KEY}\r\n` }),
    { osSlug: 'ubuntu-24.04', password: 'Abcdefg1', hostname: 'web1.example.com', sshKeys: KEY });
});
test('buildReinstallBody drops keys for Windows', () => {
  assert.deepEqual(buildReinstallBody({ ...base, option: win, sshKeys: KEY }), { osSlug: 'win-server-2022' });
});
test('buildReinstallBody omits an unchanged hostname (case-insensitive)', () => {
  assert.deepEqual(buildReinstallBody({ ...base, hostname: ' OLD.HOST ' }), { osSlug: 'ubuntu-24.04' });
});
test('buildReinstallBody omits hostname and keys without accessFields (seller)', () => {
  assert.deepEqual(buildReinstallBody({ ...base, accessFields: false, hostname: 'new.host', sshKeys: KEY, password: 'Abcdefg1' }), { osSlug: 'ubuntu-24.04', password: 'Abcdefg1' });
});
test('buildReinstallBody omits hostname and keys off Proxmox', () => {
  assert.deepEqual(buildReinstallBody({ ...base, nodeType: 'VIRTUALIZOR', hostname: 'new.host', sshKeys: KEY }), { osSlug: 'ubuntu-24.04' });
});
test('buildReinstallBody omits password on VIRTFUSION', () => {
  assert.deepEqual(buildReinstallBody({ ...base, nodeType: 'VIRTFUSION', password: 'Abcdefg1' }), { osSlug: 'ubuntu-24.04' });
});
