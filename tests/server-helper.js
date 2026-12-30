import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));

const getFreePort = () =>
  new Promise((resolve) => {
    const probe = createServer();
    probe.listen(0, '127.0.0.1', () => {
      const {port} = probe.address();
      probe.close(() => resolve(port));
    });
  });

// Starts the real server with a throwaway database, so server/data.db is never touched.
// env and nodeArgs let the release gate change the time zone or freeze the clock.
export async function startServer({env = {}, nodeArgs = []} = {}) {
  const tempDir = mkdtempSync(join(tmpdir(), 'booking-app-test-'));
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let child;

  const api = async (path, options = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {headers: {'content-type': 'application/json'}, ...options});
    return {status: response.status, body: await response.json()};
  };

  const launch = async () => {
    child = spawn(process.execPath, [...nodeArgs, 'server/index.js'], {
      cwd: projectRoot,
      env: {...process.env, ...env, PORT: String(port), DB_PATH: join(tempDir, 'test.db')},
      stdio: 'ignore',
    });
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      try {
        await api('/api/health');
        return;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    throw new Error('Server did not start within 10 seconds');
  };

  const isRunning = () => child.exitCode === null && child.signalCode === null;

  const kill = async () => {
    if (!isRunning()) return;
    await new Promise((resolve) => {
      child.once('exit', resolve);
      child.kill('SIGKILL');
    });
  };

  // Hard-kills the server and starts it again on the same database file.
  const restart = async () => {
    await kill();
    await launch();
  };

  const stop = async () => {
    await kill();
    rmSync(tempDir, {recursive: true, force: true});
  };

  try {
    await launch();
  } catch (error) {
    await stop();
    throw error;
  }
  return {api, baseUrl, port, isRunning, restart, stop};
}
