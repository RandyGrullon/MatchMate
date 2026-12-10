// Lo corre node.exe de Windows desde usbmux-puente.py: pasa stdin/stdout al servicio de Apple (Apple Devices),
// que escucha en 127.0.0.1:27015 y habla el mismo protocolo que usbmuxd.
const net = require('net');

const apple = net.connect(27015, '127.0.0.1');
process.stdin.pipe(apple);
apple.pipe(process.stdout);
apple.on('close', () => process.exit(0));
apple.on('error', (error) => {
  process.stderr.write(`usbmux-puente: ${error.message}\n`);
  process.exit(1);
});
process.stdin.on('end', () => apple.end());
