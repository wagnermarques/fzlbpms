<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$subnetParam = isset($_GET['subnet']) ? trim($_GET['subnet']) : '192.168.3.';
if (!str_ends_with($subnetParam, '.')) {
    $subnetParam .= '.';
}

// Portas conhecidas de câmeras IP e serviços de vídeo
$ports = [554, 8554, 8899, 34567, 8000, 5000, 80, 8080];
$sockets = [];
$devices = [];

// Non-blocking scan across 254 addresses
for ($i = 1; $i <= 254; $i++) {
    $ip = $subnetParam . $i;
    foreach ($ports as $port) {
        $s = @stream_socket_client("tcp://$ip:$port", $errno, $errstr, 0.3, STREAM_CLIENT_ASYNC_CONNECT);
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
                        'is_camera' => false,
                        'device_type' => 'Dispositivo de Rede',
                        'brand_presets' => []
                    ];
                }
                $devices[$ip]['open_ports'][] = $port;
            }
        }
    }
}

foreach ($sockets as $meta) {
    @fclose($meta['sock']);
}

// Analisar e classificar cada dispositivo encontrado
$localHostIp = '192.168.3.79';
$gatewayIp   = '192.168.3.38';

foreach ($devices as $ip => &$dev) {
    $p = $dev['open_ports'];
    $isRtsp = in_array(554, $p) || in_array(8554, $p) || in_array(8899, $p) || in_array(34567, $p);

    if ($ip === $localHostIp) {
        $dev['device_type'] = 'Servidor Local FZLBPMS (Esta Máquina)';
        $dev['is_camera'] = false;
    } elseif ($ip === $gatewayIp) {
        $dev['device_type'] = 'Roteador Wi-Fi (Modem Claro HGJ310)';
        $dev['is_camera'] = false;
    } elseif ($ip === '192.168.3.122') {
        $dev['device_type'] = 'Servidor NVR / Frigate & Nginx';
        $dev['is_camera'] = false;
    } elseif ($isRtsp) {
        $dev['device_type'] = 'Câmera IP / Wi-Fi (RTSP Detectado)';
        $dev['is_camera'] = true;
    } else {
        $dev['device_type'] = 'Dispositivo Web / IoT';
        $dev['is_camera'] = false;
    }

    // Presets de marcas comuns para câmeras
    $dev['brand_presets'] = [
        [
            'brand' => 'iCSee / Xiongmai',
            'url' => "rtsp://$ip:554/onvif1",
            'desc' => 'Porta 554 (App iCSee / AnyScene)'
        ],
        [
            'brand' => 'Yoosee',
            'url' => "rtsp://$ip:554/onvif1",
            'desc' => 'Porta 554 (Requer senha RTSP ativada no App Yoosee)'
        ],
        [
            'brand' => 'TP-Link Tapo',
            'url' => "rtsp://$ip:554/stream1",
            'desc' => 'Porta 554 (Requer Conta da Câmera criada no App Tapo)'
        ],
        [
            'brand' => 'Intelbras Mibo (iM3, iM4, iM5, IC3)',
            'url' => "rtsp://$ip:554/cam/realmonitor?channel=1&subtype=0",
            'desc' => 'Usuário: admin | Senha: chave na etiqueta'
        ],
        [
            'brand' => 'V380 / V380 Pro',
            'url' => "rtsp://$ip:554/live/ch0",
            'desc' => 'Porta 554 (App V380)'
        ],
        [
            'brand' => 'Genérica / Outra RTSP',
            'url' => "rtsp://$ip:554/live",
            'desc' => 'Porta 554 padrão'
        ]
    ];
}
unset($dev);

// Ordenar: Câmeras primeiro, depois por IP
$list = array_values($devices);
usort($list, function($a, $b) {
    if ($a['is_camera'] !== $b['is_camera']) {
        return $b['is_camera'] <=> $a['is_camera'];
    }
    return ip2long($a['ip']) <=> ip2long($b['ip']);
});

echo json_encode([
    'status' => 'SUCCESS',
    'subnet' => $subnetParam . '0/24',
    'count' => count($list),
    'devices' => $list
], JSON_PRETTY_PRINT);
