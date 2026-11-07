#!/usr/bin/env python3
"""
discover-cameras.py — Network scanner for Wi-Fi and IP surveillance cameras.
Scans the local subnet for ONVIF WS-Discovery, RTSP (554, 8554), and common
camera web management ports (80, 8080, 8000, 8899, 5000, 3702).
"""

import sys
import os
import socket
import uuid
import json
import argparse
import concurrent.futures

COMMON_PORTS = [554, 80, 8000, 8080, 8554, 8899, 10554, 3702]

def get_local_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
    except Exception:
        ip = "192.168.3.1"
    finally:
        s.close()
    return ip

def onvif_probe(timeout=2.0):
    discovered = []
    msg = f"""<?xml version="1.0" encoding="utf-8"?>
<Envelope xmlns:dn="http://www.onvif.org/ver10/network/wsdl" xmlns="http://www.w3.org/2003/05/soap-envelope">
  <Header>
    <wsa:MessageID xmlns:wsa="http://schemas.xmlsoap.org/ws/2004/08/addressing">uuid:{uuid.uuid4()}</wsa:MessageID>
    <wsa:To xmlns:wsa="http://schemas.xmlsoap.org/ws/2004/08/addressing">urn:schemas-xmlsoap-org:ws:2005/04/discovery</wsa:To>
    <wsa:Action xmlns:wsa="http://schemas.xmlsoap.org/ws/2004/08/addressing">http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe</wsa:Action>
  </Header>
  <Body>
    <Probe xmlns="http://schemas.xmlsoap.org/ws/2005/04/discovery">
      <Types>dn:NetworkVideoTransmitter</Types>
    </Probe>
  </Body>
</Envelope>"""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM, socket.IPPROTO_UDP)
    sock.settimeout(timeout)
    sock.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_TTL, 4)
    try:
        sock.sendto(msg.encode(), ("239.255.255.250", 3702))
        while True:
            data, addr = sock.recvfrom(65535)
            discovered.append({
                "ip": addr[0],
                "port": addr[1],
                "type": "ONVIF-Discovery",
                "raw": data.decode("utf-8", errors="ignore")[:400]
            })
    except (socket.timeout, OSError):
        pass
    finally:
        sock.close()
    return discovered

def check_host(ip, ports):
    open_ports = []
    for port in ports:
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(0.25)
        if s.connect_ex((ip, port)) == 0:
            open_ports.append(port)
        s.close()
    if open_ports:
        return {"ip": ip, "open_ports": open_ports}
    return None

def scan_subnet(base_ip, ports):
    prefix = ".".join(base_ip.split(".")[:3])
    devices = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=60) as executor:
        futures = {executor.submit(check_host, f"{prefix}.{i}", ports): i for i in range(1, 255)}
        for future in concurrent.futures.as_completed(futures):
            res = future.result()
            if res:
                devices.append(res)
    devices.sort(key=lambda d: [int(x) for x in d["ip"].split(".")])
    return devices

def main():
    parser = argparse.ArgumentParser(description="Discover Wi-Fi / IP cameras in LAN")
    parser.add_argument("--json", action="store_true", help="Output results in JSON format")
    parser.add_argument("--subnet", help="Subnet base IP (e.g. 192.168.3.1)")
    args = parser.parse_args()

    local_ip = args.subnet or get_local_ip()
    base_prefix = ".".join(local_ip.split(".")[:3])

    if not args.json:
        print(f"[discover-cameras] Probing ONVIF WS-Discovery and scanning {base_prefix}.0/24...")

    onvif_devices = onvif_probe(timeout=1.5)
    port_devices = scan_subnet(local_ip, COMMON_PORTS)

    results = {
        "subnet": f"{base_prefix}.0/24",
        "onvif_multicast": onvif_devices,
        "scanned_devices": port_devices
    }

    if args.json:
        print(json.dumps(results, indent=2))
    else:
        print("\n=== Scan Results ===")
        if onvif_devices:
            print(f"Found {len(onvif_devices)} ONVIF cameras via Multicast:")
            for d in onvif_devices:
                print(f"  - {d['ip']}:{d['port']}")
        else:
            print("No ONVIF cameras responded to UDP multicast (they might require direct RTSP or credentials).")

        print(f"\nResponding IP devices on camera/video ports in {base_prefix}.0/24:")
        for dev in port_devices:
            ports_str = ", ".join(str(p) for p in dev["open_ports"])
            tags = []
            if 554 in dev["open_ports"] or 8554 in dev["open_ports"]:
                tags.append("RTSP Streaming")
            if 8000 in dev["open_ports"] or 8899 in dev["open_ports"]:
                tags.append("ONVIF/DVR Port")
            if 80 in dev["open_ports"] or 8080 in dev["open_ports"]:
                tags.append("Web/Admin Interface")
            tag_info = f" ({' | '.join(tags)})" if tags else ""
            print(f"  - IP: {dev['ip']:<15} Ports: [{ports_str}]{tag_info}")

        print("\nTip: Configure your camera in containers/fzl-cameras/go2rtc.yaml under 'streams:'")
        print("Example: my_camera: rtsp://username:password@<CAMERA_IP>:554/stream1\n")

if __name__ == "__main__":
    main()
