#!/usr/bin/env python3
# Puente para instalar en el iPhone desde WSL sin pasarle el USB (usbipd corta las copias grandes):
# el iPhone se queda con Windows (Apple Devices) y aquí se abre /var/run/usbmuxd, que reenvía cada conexión
# al servicio de Apple en 127.0.0.1:27015 por medio de node.exe (WSL en modo NAT no ve el 127.0.0.1 de Windows).
# Uso, como root en WSL: python3 movil/scripts/usbmux-puente.py  (ver docs/movil.md)
import os
import socket
import subprocess
import threading

SOCK = '/var/run/usbmuxd'
NODE = os.environ.get('NODE_EXE', '/mnt/c/Program Files/nodejs/node.exe')
RELAY = subprocess.check_output(
    ['wslpath', '-w', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'usbmux-puente.js')], text=True
).strip()


def pump(read, write, close):
    try:
        while True:
            data = read(65536)
            if not data:
                break
            write(data)
    except OSError:
        pass
    finally:
        close()


def handle(conn):
    windows = subprocess.Popen([NODE, RELAY], stdin=subprocess.PIPE, stdout=subprocess.PIPE, bufsize=0)

    def to_windows(data):
        windows.stdin.write(data)
        windows.stdin.flush()

    def close_windows():
        try:
            windows.stdin.close()
        except OSError:
            pass

    def close_conn():
        try:
            conn.shutdown(socket.SHUT_WR)
        except OSError:
            pass

    threading.Thread(target=pump, args=(conn.recv, to_windows, close_windows), daemon=True).start()
    back = threading.Thread(target=pump, args=(windows.stdout.read, conn.sendall, close_conn), daemon=True)
    back.start()
    back.join()
    conn.close()
    windows.wait()


if os.path.exists(SOCK):
    os.unlink(SOCK)
server = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
server.bind(SOCK)
os.chmod(SOCK, 0o666)
server.listen(16)
print('Puente listo en', SOCK, flush=True)
while True:
    client, _ = server.accept()
    threading.Thread(target=handle, args=(client,), daemon=True).start()
