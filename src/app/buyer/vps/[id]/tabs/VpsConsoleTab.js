'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Terminal, Maximize2, Minimize2, RotateCw, Keyboard, Eraser, Wifi,
} from 'lucide-react';
import { useToast } from '../../../../components/Toast';
import d from '../detail.module.css';

function buildCommandOutput(cmdRaw, vps) {
  const cmd = cmdRaw.trim();
  const host = vps?.hostname || 'demo-cloud-01';
  const ip = vps?.ipAddress || '192.0.2.10';
  const vcpu = vps?.specs?.vcpu || vps?.order?.package?.vcpu || 2;
  const ramMb = vps?.specs?.ramMb || vps?.order?.package?.ramMb || 2048;
  const diskGb = vps?.specs?.diskGb || vps?.order?.package?.diskGb || 40;
  const osName = vps?.osName || 'Ubuntu 24.04.1 LTS';

  if (cmd === 'help') {
    return [
      'Available interactive commands in NodeKPT Web Console:',
      '  neofetch    Show system hardware & OS summary',
      '  htop        Display active processes & load',
      '  ls / ls -la List files in /root',
      '  df -h       Show NVMe disk filesystem usage',
      '  free -m     Display memory & swap statistics',
      '  ip a        Display network interfaces & IPv4/IPv6',
      '  uptime      Show system uptime and load average',
      '  whoami      Print current active user',
      '  clear       Clear terminal screen',
    ];
  }
  if (cmd === 'ls') {
    return ['app/   backups/   docker-compose.yml   nginx.conf   setup.sh'];
  }
  if (cmd === 'ls -la' || cmd === 'll') {
    return [
      'total 48',
      'drwx------ 5 root root 4096 Nov 16 14:20 .',
      'drwxr-xr-x 1 root root 4096 Nov 12 10:05 ..',
      '-rw------- 1 root root  842 Nov 16 09:12 .bash_history',
      'drwxr-xr-x 4 root root 4096 Nov 14 16:40 app',
      'drwxr-xr-x 2 root root 4096 Nov 15 02:00 backups',
      '-rw-r--r-- 1 root root 1420 Nov 14 11:18 docker-compose.yml',
      '-rw-r--r-- 1 root root 2190 Nov 13 18:05 nginx.conf',
      '-rwxr-xr-x 1 root root  612 Nov 12 10:06 setup.sh',
    ];
  }
  if (cmd === 'whoami') return ['root'];
  if (cmd === 'pwd') return ['/root'];
  if (cmd === 'hostname') return [host];
  if (cmd === 'uptime') {
    return [' 14:41:08 up 4 days, 04:36,  1 user,  load average: 0.14, 0.19, 0.16'];
  }
  if (cmd === 'uname -a') {
    return [`Linux ${host} 6.8.0-49-generic #49-Ubuntu SMP PREEMPT_DYNAMIC x86_64 GNU/Linux`];
  }
  if (cmd === 'free -m') {
    const used = Math.round(ramMb * 0.46);
    const free = ramMb - used;
    return [
      '               total        used        free      shared  buff/cache   available',
      `Mem:           ${String(ramMb).padEnd(12)} ${String(used).padEnd(11)} ${String(Math.round(free * 0.45)).padEnd(11)} 18          ${String(Math.round(free * 0.55)).padEnd(11)} ${free}`,
      'Swap:           2048           0        2048',
    ];
  }
  if (cmd === 'df -h') {
    const usedGb = (diskGb * 0.28).toFixed(1);
    const availGb = (diskGb - Number(usedGb)).toFixed(1);
    return [
      'Filesystem      Size  Used Avail Use% Mounted on',
      `/dev/vda1        ${String(diskGb).padStart(2)}G  ${usedGb}G  ${availGb}G  28% /`,
      'tmpfs           982M     0  982M   0% /dev/shm',
    ];
  }
  if (cmd === 'ip a' || cmd === 'ip addr') {
    return [
      '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN',
      '    inet 127.0.0.1/8 scope host lo',
      '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq state UP',
      `    inet ${ip}/24 brd 192.0.2.255 scope global eth0`,
      `    inet6 ${vps?.ipv6Address || '2001:db8:40::10'}/64 scope global`,
    ];
  }
  if (cmd === 'htop' || cmd === 'top') {
    return [
      `  CPU[|||                       14.8%]   Tasks: 42, 98 thr; 1 running`,
      `  Mem[|||||||||           ${Math.round(ramMb * 0.46)}/${ramMb}MB]   Load average: 0.14 0.19 0.16`,
      '  Swp[                           0/2G]   Uptime: 04 days, 04:36:12',
      '',
      '    PID USER      PRI  NI  VIRT   RES   SHR S CPU% MEM%   TIME+  Command',
      '   1042 root       20   0  842M  148M   34M S  4.2  7.2  14:21.1 node /root/app/server.js',
      '    891 www-data   20   0  168M   32M   14M S  1.8  1.6  04:12.4 nginx: worker process',
      '    714 root       20   0  1.2G  210M   48M S  1.2 10.2  09:05.0 /usr/bin/dockerd',
      '    512 root       20   0   94M   18M   11M S  0.3  0.9  00:44.8 sshd: root@pts/0',
    ];
  }
  if (cmd === 'neofetch') {
    return [
      '            .-/+oossssoo+/-.               root@' + host,
      '        `:+ssssssssssssssssss+:`           ------------------------',
      `      -+ssssssssssssssssssyyssss+-         OS: ${osName} x86_64`,
      '    .ossssssssssssssssssdMMMNysssso.       Host: NodeKPT KVM Hypervisor',
      '   /ssssssssssshdmmNNmmyNMMMMhssssss/      Kernel: 6.8.0-49-generic',
      '  +ssssssssshmydMMMMMMMNddddyssssssss+     Uptime: 4 days, 4 hours, 36 mins',
      ' /sssssssshNMMMyhhyyyyhmNMMMNhssssssss/    Packages: 718 (dpkg)',
      '.ssssssssdMMMNhsssssssssshNMMMdssssssss.   Shell: bash 5.2.21',
      `+sssshhhyNMMNyssssssssssssyNMMMysssssss+   CPU: AMD EPYC 9654 (${vcpu}) @ 2.40GHz`,
      `ossyNMMMNyMMhsssssssssssssshmmmhssssssso   Memory: ${Math.round(ramMb * 0.46)}MiB / ${ramMb}MiB`,
      `+sssshhhyNMMNyssssssssssssyNMMMysssssss+   Disk: ${(diskGb * 0.28).toFixed(1)}G / ${diskGb}G NVMe`,
      `                                           IPv4: ${ip}`,
    ];
  }
  if (cmd === 'cat /etc/os-release') {
    return [
      `PRETTY_NAME="${osName}"`,
      'NAME="Ubuntu"',
      'VERSION_ID="24.04"',
      'ID=ubuntu',
    ];
  }
  return [`bash: ${cmd.split(' ')[0]}: command not found (type 'help' for available commands)`];
}

export default function VpsConsoleTab({ vps, onActivity }) {
  const { addToast } = useToast();
  const host = vps?.hostname || 'demo-cloud-01';
  const isStopped = vps?.status === 'STOPPED';

  const [fullscreen, setFullscreen] = useState(false);
  const [connected, setConnected] = useState(!isStopped);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [lines, setLines] = useState(() => [
    { kind: 'sys', text: `NodeKPT HTML5 Serial / noVNC Console — ${host} (${vps?.ipAddress || '192.0.2.10'})` },
    { kind: 'sys', text: `Welcome to ${vps?.osName || 'Ubuntu 24.04.1 LTS'} (GNU/Linux 6.8.0-49-generic x86_64)` },
    { kind: 'muted', text: "Type 'help', 'neofetch', 'htop', or 'ls -la' and press Enter." },
  ]);

  const inputRef = useRef(null);
  const screenRef = useRef(null);

  useEffect(() => {
    if (screenRef.current) {
      screenRef.current.scrollTop = screenRef.current.scrollHeight;
    }
  }, [lines]);

  function runCommand(raw) {
    if (isStopped || !connected) {
      addToast('Server is powered off or disconnected', 'error');
      return;
    }
    const trimmed = raw.trim();
    const promptLine = { kind: 'cmd', text: `root@${host}:~# ${raw}` };
    if (!trimmed) {
      setLines((prev) => [...prev, promptLine]);
      return;
    }
    if (trimmed === 'clear') {
      setLines([]);
      setHistory((prev) => [trimmed, ...prev.slice(0, 29)]);
      setHistIdx(-1);
      return;
    }
    const out = buildCommandOutput(trimmed, vps).map((line) => ({ kind: 'out', text: line }));
    setLines((prev) => [...prev, promptLine, ...out]);
    setHistory((prev) => [trimmed, ...prev.slice(0, 29)]);
    setHistIdx(-1);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const val = input;
    setInput('');
    runCommand(val);
  }

  function handleKeyDown(e) {
    if (e.key === 'ArrowUp' && history.length > 0) {
      e.preventDefault();
      const nextIdx = Math.min(histIdx + 1, history.length - 1);
      setHistIdx(nextIdx);
      setInput(history[nextIdx] || '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx <= 0) {
        setHistIdx(-1);
        setInput('');
      } else {
        const nextIdx = histIdx - 1;
        setHistIdx(nextIdx);
        setInput(history[nextIdx] || '');
      }
    } else if (e.key === 'Escape' && fullscreen) {
      setFullscreen(false);
    }
  }

  function sendCtrlAltDel() {
    if (isStopped) {
      addToast('Power on the server before sending Ctrl+Alt+Del', 'error');
      return;
    }
    setLines((prev) => [
      ...prev,
      { kind: 'warn', text: '[noVNC] Sent ACPI / Ctrl+Alt+Del signal to ttyS0...' },
      { kind: 'sys', text: 'systemd[1]: Shutting down target multi-user.target -> rebooting cleanly.' },
    ]);
    addToast('Ctrl+Alt+Del signal sent to console', 'info');
    onActivity?.('Console Ctrl+Alt+Del Sent');
  }

  function reconnectConsole() {
    setConnected(false);
    setLines((prev) => [...prev, { kind: 'warn', text: '[noVNC] Re-establishing encrypted WebSocket tunnel...' }]);
    setTimeout(() => {
      if (isStopped) {
        setLines((prev) => [...prev, { kind: 'err', text: '[noVNC] Target VM is currently powered off.' }]);
        addToast('Server is stopped — power on to attach tty', 'info');
      } else {
        setConnected(true);
        setLines((prev) => [
          ...prev,
          { kind: 'sys', text: `[noVNC] Connected to ${host} (ttyS0 · 115200bps)` },
        ]);
        addToast('Console reconnected', 'success');
      }
    }, 650);
  }

  return (
    <section className={d.card}>
      <div className={d.cardHeader}>
        <div>
          <h2 className={d.cardTitle}>
            <Terminal size={16} color="#10B981" />
            <span>Interactive Web Console (noVNC / SSH)</span>
          </h2>
          <p className={d.cardSub}>Direct serial &amp; terminal access to {host}. Type commands below or click a preset.</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {['neofetch', 'htop', 'ls -la', 'df -h', 'free -m'].map((cmd) => (
            <button
              key={cmd}
              type="button"
              className={`${d.btnOutlineDark} ${d.btnSm} ${d.mono}`}
              onClick={() => { runCommand(cmd); inputRef.current?.focus(); }}
            >
              $ {cmd}
            </button>
          ))}
        </div>
      </div>

      <div className={`${d.terminalShell} ${fullscreen ? d.terminalShellFullscreen : ''}`}>
        {/* Console Toolbar */}
        <div className={d.terminalToolbar}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className={connected && !isStopped ? d.tagOk : d.tagDanger}>
              <Wifi size={11} />
              <span>{isStopped ? 'VM Powered Off' : connected ? 'Connected · ttyS0' : 'Connecting...'}</span>
            </span>
            <span className={d.mono} style={{ fontSize: 12, color: '#8B949E' }}>
              root@{host} ({vps?.ipAddress || '192.0.2.10'})
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className={`${d.btnOutlineDark} ${d.btnSm}`} onClick={sendCtrlAltDel}>
              <Keyboard size={13} color="#F59E0B" />
              <span>Send Ctrl+Alt+Del</span>
            </button>
            <button type="button" className={`${d.btnOutlineDark} ${d.btnSm}`} onClick={reconnectConsole}>
              <RotateCw size={13} />
              <span>Reconnect</span>
            </button>
            <button type="button" className={`${d.btnOutlineDark} ${d.btnSm}`} onClick={() => setLines([])}>
              <Eraser size={13} />
              <span>Clear</span>
            </button>
            <button
              type="button"
              className={`${d.btnOutlineDark} ${d.btnSm}`}
              onClick={() => setFullscreen((f) => !f)}
            >
              {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              <span>{fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
            </button>
          </div>
        </div>

        {/* Terminal Screen */}
        <div
          ref={screenRef}
          className={d.terminalScreen}
          onClick={() => inputRef.current?.focus()}
        >
          {lines.map((l, idx) => (
            <pre
              key={idx}
              style={{
                margin: 0,
                fontFamily: 'inherit',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                color:
                  l.kind === 'sys' ? '#10B981'
                  : l.kind === 'cmd' ? '#F0F6FC'
                  : l.kind === 'warn' ? '#F59E0B'
                  : l.kind === 'err' ? '#EF4444'
                  : l.kind === 'muted' ? '#6E7681'
                  : '#C9D1D9',
              }}
            >
              {l.text}
            </pre>
          ))}

          {!isStopped && connected ? (
            <form onSubmit={handleSubmit} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <span style={{ color: '#10B981', fontWeight: 600, flexShrink: 0 }}>
                root@{host}:~#
              </span>
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                aria-label="Console command input"
                placeholder="type command (e.g. neofetch, htop, ls)..."
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#F0F6FC',
                  fontFamily: 'inherit',
                  fontSize: 'inherit',
                  caretColor: '#10B981',
                }}
              />
            </form>
          ) : (
            <div style={{ color: '#EF4444', marginTop: 8 }}>
              [Disconnected — Power on the server or click Reconnect to resume session]
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
