// Starts the Crecapo desktop app the safe way (used by "npm start").
// VS Code's terminal sometimes sets ELECTRON_RUN_AS_NODE=1, which makes Electron run like plain Node
// and close instantly with no window. We remove it here, then start Electron.
const { spawn } = require('child_process');
const electron = require('electron'); // in plain Node this is the path to electron.exe
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
console.log('Starting Crecapo desktop app…');
const child = spawn(electron, ['.'], { cwd: __dirname, env, stdio: 'inherit', windowsHide: false });
child.on('close', (code) => {
  if (code) console.log('\nCrecapo closed with code ' + code + '. If no window opened, see desktop\\crecapo-log.txt');
  process.exit(code || 0);
});
