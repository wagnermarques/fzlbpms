<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Auto-detect LAN subnet or take from query parameter
$subnetParam = isset($_GET['subnet']) ? trim($_GET['subnet']) : '192.168.3.';
if (!str_ends_with($subnetParam, '.')) {
    $subnetParam .= '.';
}

$ports = [8554, 554, 80, 8080];
$sockets = [];
$devices = [];

// Non-blocking scan across 254 addresses
for ($i = 1; $i <= 254; $i++) {
    $ip = $subnetParam . $i;
    foreach ($ports as $port) {
        $s = @stream_socket_client("tcp://$ip:$port", $errno, $errstr, 0.4, STREAM_CLIENT_ASYNC_CONNECT);
        if ($s) {
            $sockets[(int)$s] = ["ip" => $ip, "port" => $port, "sock" => $s];
        }
    }
}

$read = [];
$write = array_column($sockets, "sock");
$except = null;
if (!empty($write) && stream_select($read, $write, $except, 2, 0) > 0) {
    foreach ($write as $sock) {
        $peer = @stream_socket_get_name($sock, true);
        if ($peer !== false) {
            $id = (int)$sock;
            if (isset($sockets[$id])) {
                $ip = $sockets[$id]["ip"];
                $port = $sockets[$id]["port"];
                if (!isset($devices[$ip])) {
                    $devices[$ip] = [
                        'ip' => $ip,
                        'open_ports' => [],
                        'is_rtsp' => false,
                        'suggested_urls' => []
                    ];
                }
                $devices[$ip]['open_ports'][] = $port;
                if ($port === 8554 || $port === 554) {
                    $devices[$ip]['is_rtsp'] = true;
                    $devices[$ip]['suggested_urls'][] = "rtsp://$ip:$port/live";
                    $devices[$ip]['suggested_urls'][] = "rtsp://$ip:$port/h264";
                    $devices[$ip]['suggested_urls'][] = "rtsp://$ip:$port/stream1";
                }
            }
        }
    }
}

foreach ($sockets as $meta) {
    @fclose($meta['sock']);
}

// Format output list
$list = array_values($devices);
usort($list, function($a, $b) {
    if ($a['is_rtsp'] !== $b['is_rtsp']) {
        return $b['is_rtsp'] <=> $a['is_rtsp'];
    }
    return ip2long($a['ip']) <=> ip2long($b['ip']);
});

echo json_encode([
    'status' => 'SUCCESS',
    'subnet' => $subnetParam . '0/24',
    'count' => count($list),
    'cameras' => $list
], JSON_PRETTY_PRINT);
