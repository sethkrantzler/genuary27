import { spawnSync } from 'node:child_process';

const message = process.argv.slice(2).join(' ').trim();

if (!message) {
  console.error('Usage: git send "<message>"');
  process.exit(1);
}

const run = (args) => {
  const result = spawnSync('git', args, { stdio: 'inherit', shell: false });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

run(['add', '.']);
run(['commit', '-am', message]);
run(['push']);
