#!/usr/bin/env python3
"""
Minimal zero-dependency UDP broadcast relay for Tuya LAN discovery.

Runs with network_mode: host so it receives 255.255.255.255 limited broadcasts
on UDP 6666 (v3.1), 6667 (v3.3/3.4), and 7000 (v3.5), then unicast-forwards
each raw datagram into fzl-karaf-camel-integration via localhost-mapped ports
(127.0.0.1:16666, 16667, 17000).
"""
import os
import select
import socket
import sys

PORT_MAP = {
    6666: int(os.environ.get("TARGET_PORT_6666", "16666")),
    6667: int(os.environ.get("TARGET_PORT_6667", "16667")),
    7000: int(os.environ.get("TARGET_PORT_7000", "17000")),
}
TARGET_HOST = os.environ.get("TARGET_HOST", "127.0.0.1")


def main():
    sender = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sockets = {}
    for listen_port, target_port in PORT_MAP.items():
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        sock.bind(("0.0.0.0", listen_port))
        sockets[sock] = (listen_port, target_port)
        print(
            f"[tuya-udp-relay] Listening UDP 0.0.0.0:{listen_port} -> {TARGET_HOST}:{target_port}",
            flush=True,
        )

    while True:
        readable, _, _ = select.select(list(sockets.keys()), [], [])
        for sock in readable:
            listen_port, target_port = sockets[sock]
            try:
                data, addr = sock.recvfrom(4096)
                # Skip loopback echo packets
                if addr[0] == "127.0.0.1":
                    continue
                sender.sendto(data, (TARGET_HOST, target_port))
            except Exception as exc:
                print(f"[tuya-udp-relay] Error on port {listen_port}: {exc}", file=sys.stderr, flush=True)


if __name__ == "__main__":
    main()
