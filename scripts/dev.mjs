import { spawn } from 'node:child_process';

const isWindows = process.platform === 'win32';
const npmExecPath = process.env.npm_execpath;

const services = [
  { name: 'backend', color: '\x1b[36m', args: ['--prefix', 'backend', 'run', 'dev'] },
  { name: 'frontend', color: '\x1b[35m', args: ['--prefix', 'frontend', 'run', 'dev'] },
];

const reset = '\x1b[0m';
const children = [];
let shuttingDown = false;

function spawnNpm(args) {
  if (npmExecPath) {
    return spawn(process.execPath, [npmExecPath, ...args], {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: false,
    });
  }
  if (isWindows) {
    return spawn('cmd.exe', ['/d', '/s', '/c', 'npm.cmd', ...args], {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: false,
    });
  }
  return spawn('npm', args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: false,
  });
}

function prefixStream(stream, prefix, target) {
  let buffer = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      target.write(`${prefix} ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) {
      target.write(`${prefix} ${buffer}\n`);
    }
  });
}

function stopChild(child) {
  if (!child.pid || child.exitCode !== null) {
    return;
  }
  if (isWindows) {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
    });
  } else {
    child.kill('SIGTERM');
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  for (const child of children) {
    stopChild(child);
  }
  setTimeout(() => process.exit(exitCode), 300).unref();
}

for (const service of services) {
  const prefix = `${service.color}[${service.name}]${reset}`;
  const child = spawnNpm(service.args);

  children.push(child);
  prefixStream(child.stdout, prefix, process.stdout);
  prefixStream(child.stderr, prefix, process.stderr);

  child.on('error', (error) => {
    process.stderr.write(`${prefix} failed to start: ${error.message}\n`);
    shutdown(1);
  });

  child.on('exit', (code) => {
    if (!shuttingDown) {
      const exitCode = code ?? 0;
      process.stdout.write(`${prefix} exited with code ${exitCode}\n`);
      shutdown(exitCode);
    }
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
