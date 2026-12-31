// 生成 Command Hub 可导入的网络诊断常用命令库（JSON 格式与 command-hub-data.json 一致）
//
// 用法：
//   node scripts/gen-network-import.js          生成 data/ 目录下的 network-commands-import.json
//   node scripts/gen-network-import.js --apply   生成后按 ID 合并到本地用户数据（自动先备份）
//
// 说明：
//   - 分类 / 命令 ID 统一使用 cat_net_hub_* / cmd_net_hub_* 前缀，按 ID 合并时不会覆盖已有数据
//   - params 仅作 man 手册风格选项说明，不会插入到命令正文中，复制始终复制命令原文
//   - settings 沿用当前用户主题与背景色，避免导入时意外改变外观
//   - 同时覆盖 Windows（CMD / PowerShell）与 Linux 双平台命令，危险操作在用途说明中标注

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'network-commands-import.json');
const USER_DATA = path.join(process.env.APPDATA || '', 'command-hub-desktop', 'command-hub-data.json');

const cat = (id, name, parentId, order, color) => ({ id, name, parentId, order, color });
const cmd = (id, name, command, description, categoryId, tags, params = []) => ({
  id, name, command, description, categoryId, tags,
  params: params.map(([pname, pdesc]) => ({ name: pname, desc: pdesc })),
  pinned: false,
  favorite: false,
  useCount: 0,
  lastUsedAt: null
});

const PARENT = 'cat_net_hub';
const C_PING = 'cat_net_hub_ping';
const C_IP = 'cat_net_hub_ip';
const C_DNS = 'cat_net_hub_dns';
const C_PORT = 'cat_net_hub_port';
const C_ROUTE = 'cat_net_hub_route';
const C_CAPTURE = 'cat_net_hub_capture';
const C_HTTP = 'cat_net_hub_http';
const C_SPEED = 'cat_net_hub_speed';
const C_WIFI = 'cat_net_hub_wifi';
const C_FW = 'cat_net_hub_firewall';
const C_STATS = 'cat_net_hub_stats';

const categories = [
  cat(PARENT, '网络诊断常用命令', null, 10, '#0284c7'),
  cat(C_PING, '连通性与延迟探测', PARENT, 0, '#0ea5e9'),
  cat(C_IP, 'IP 与网卡配置', PARENT, 1, '#38bdf8'),
  cat(C_DNS, 'DNS 与域名解析', PARENT, 2, '#60a5fa'),
  cat(C_PORT, '端口与连接排查', PARENT, 3, '#818cf8'),
  cat(C_ROUTE, '路由与链路追踪', PARENT, 4, '#a78bfa'),
  cat(C_CAPTURE, '抓包与协议分析', PARENT, 5, '#c084fc'),
  cat(C_HTTP, 'HTTP 与接口调试', PARENT, 6, '#34d399'),
  cat(C_SPEED, '带宽与质量测试', PARENT, 7, '#2dd4bf'),
  cat(C_WIFI, '无线、代理与网络重置', PARENT, 8, '#fbbf24'),
  cat(C_FW, '防火墙与安全策略', PARENT, 9, '#fb923c'),
  cat(C_STATS, '网络统计与故障排查', PARENT, 10, '#fb7185')
];

const P_PING = [
  ['-n <count>', 'Windows 发送指定次数的 echo 请求，默认 4 次'],
  ['-t', 'Windows 持续 ping 直到 Ctrl+C 中断'],
  ['-l <size>', 'Windows 设置发送缓冲区大小（字节），默认 32'],
  ['-f', 'Windows 设置「不分片」标志，用于探测路径 MTU（需管理员）'],
  ['-i <ttl>', 'Windows 设置 TTL，可观察经过的路由跳数'],
  ['-w <timeout>', 'Windows 每次回复的超时毫秒数'],
  ['-4 / -6', '强制使用 IPv4 / IPv6 解析']
];
const P_PING_LINUX = [
  ['-c <count>', '发送指定次数的 echo 请求'],
  ['-i <interval>', '发送间隔秒数，如 -i 0.2'],
  ['-s <size>', '发送的数据载荷字节数（不含 28 字节 IP+ICMP 头）'],
  ['-M do', 'PMTUD 策略为不允许分片，配合 -s 探测 MTU'],
  ['-W <timeout>', '等待每次回复的超时秒数'],
  ['-q', '静默模式，只输出开头的统计摘要'],
  ['-4 / -6', '强制使用 IPv4 / IPv6']
];
const P_IP = [
  ['-4', '只显示 IPv4 地址'],
  ['-6', '只显示 IPv6 地址'],
  ['-br', '简洁（brief）格式，每行一个网卡'],
  ['-s', '显示统计信息（收发包、丢包、错误）'],
  ['show <dev>', '只显示指定网卡，如 ip addr show eth0']
];
const P_NSLOOKUP = [
  ['-type=<type>', '查询记录类型：A / AAAA / CNAME / MX / TXT / NS / SOA / PTR'],
  ['<server>', '第二个参数指定 DNS 服务器，如 nslookup www.baidu.com 223.5.5.5'],
  ['-debug', '显示完整查询报文与响应详情'],
  ['-d2', '输出更详细的调试信息']
];
const P_DIG = [
  ['@<server>', '指定递归 DNS 服务器，如 @8.8.8.8、@223.5.5.5'],
  ['+short', '只输出解析结果，适合脚本调用'],
  ['+trace', '从根域名服务器开始逐级追踪解析过程'],
  ['+noall +answer', '只显示回答区段'],
  ['-x <ip>', '反向解析（PTR 记录）'],
  ['-t <type>', '指定记录类型，如 A / AAAA / MX / TXT / NS']
];
const P_NETSTAT = [
  ['-a', '显示所有连接与监听端口'],
  ['-n', '以数字形式显示地址和端口，避免 DNS 反查'],
  ['-o', '显示每个连接对应的进程 PID（Windows）'],
  ['-p <proto>', '只显示指定协议：TCP / UDP / ICMP（Windows）'],
  ['-r', '显示路由表'],
  ['-s', '显示各协议统计信息（重传、丢弃、错误）']
];
const P_SS = [
  ['-t', '只显示 TCP 连接'],
  ['-u', '只显示 UDP 连接'],
  ['-l', '只显示监听（listening）套接字'],
  ['-n', '不解析服务名与主机名，直接显示数字端口'],
  ['-p', '显示关联的进程名与 PID（需权限）'],
  ['-a', '显示所有状态的连接'],
  ['-i', '显示 TCP 内部信息（RTT、重传、拥塞窗口）'],
  ['-s', '显示连接汇总统计']
];
const P_TCPDUMP = [
  ['-i <iface>', '指定监听网卡，any 表示全部网卡'],
  ['-nn', '不解析主机名与端口名，输出数字地址'],
  ['-c <count>', '抓到指定包数后自动停止'],
  ['-w <file>', '保存原始报文到 pcap 文件，供 Wireshark 分析'],
  ['-r <file>', '读取已有 pcap 文件离线分析'],
  ['-A / -X', '以 ASCII / 十六进制+ASCII 显示报文内容'],
  ['-v / -vv', '输出更详细的协议头信息'],
  ['host <ip>', '过滤表达式：只抓与指定主机相关的包'],
  ['port <port>', '过滤表达式：只抓指定端口的包']
];
const P_CURL = [
  ['-v, --verbose', '输出完整请求/响应头、DNS 解析与 TLS 握手过程'],
  ['-I, --head', '只发送 HEAD 请求获取响应头'],
  ['-X <method>', '指定 HTTP 方法：GET / POST / PUT / DELETE'],
  ['-H <header>', '添加请求头，可重复使用多次'],
  ['-d <data>', '发送请求体（POST 默认）'],
  ['-L, --location', '自动跟随 301/302 重定向'],
  ['-k, --insecure', '跳过 TLS 证书校验（仅调试自签名证书，慎用）'],
  ['-x <proxy>', '指定代理服务器，如 http://127.0.0.1:7890'],
  ['--noproxy <list>', '绕过代理的主机列表，* 表示全部直连'],
  ['--connect-timeout <s>', 'TCP 连接超时秒数'],
  ['--max-time <s>', '整个请求最大耗时秒数'],
  ['--resolve <host:port:ip>', '强制把域名解析到指定 IP，用于验证后端节点'],
  ['-o <file>', '把响应体保存到文件'],
  ['-w <format>', '自定义输出格式，如 %{http_code} %{time_total}']
];
const P_IPERF3 = [
  ['-s', '以服务端模式启动，等待客户端连接'],
  ['-c <server>', '以客户端模式连接指定服务端'],
  ['-R', '反向测试（服务端发、客户端收，即测下行带宽）'],
  ['-u', '使用 UDP 而非 TCP，可观察抖动与丢包'],
  ['-b <rate>', 'UDP 目标速率，如 -b 100M'],
  ['-P <n>', '并发流数量，默认 1'],
  ['-t <sec>', '测试时长秒数，默认 10'],
  ['-J / -j', '输出 JSON 格式结果 / 仅摘要输出']
];
const P_TRACERT = [
  ['-d <ms>', 'Windows 每跳的超时毫秒数'],
  ['-h <hops>', 'Windows 最大跳数，默认 30'],
  ['-w <ms>', 'Windows 等待每跳回复的超时毫秒数'],
  ['-4 / -6', '强制使用 IPv4 / IPv6'],
  ['-T', 'Linux traceroute 使用 TCP SYN 探测（穿透防火墙）'],
  ['-p <port>', 'Linux 指定探测端口，常配合 -T 使用']
];
const P_NETSH = [
  ['netsh winsock reset', '重置 Winsock 目录，修复 LSP 异常（需重启生效）'],
  ['netsh int ip reset', '重置 TCP/IP 协议栈到初始状态（需重启生效）'],
  ['netsh interface ipv4 reset', '仅重置 IPv4 配置，保留 IPv6'],
  ['netsh advfirewall show allprofiles state', '查看域/专用/公用三种网络配置的防火墙状态'],
  ['netsh trace start capture=yes', '启动系统内置网络抓包，输出 etl 文件']
];

const commands = [
  // ==================== 连通性与延迟探测 ====================
  cmd('cmd_net_hub_ping', '基础连通性测试', 'ping <host>',
    '向目标主机发送 4 个 ICMP Echo 请求，查看是否可达、往返延迟与丢包率。\nWindows 默认 4 次，Linux 默认持续发送需 Ctrl+C 停止。',
    C_PING, ['ping', '连通性', 'icmp'], P_PING),
  cmd('cmd_net_hub_ping_win_t', 'Windows 持续 ping', 'ping -t <host>',
    'Windows 下不间断 ping 目标地址，适合边改网络配置边观察连通性变化，Ctrl+C 停止并输出统计。',
    C_PING, ['ping', 'windows', '持续'], []),
  cmd('cmd_net_hub_ping_linux_c', 'Linux 指定次数 ping', 'ping -c 10 <host>',
    'Linux 下发送 10 个包后自动结束并输出丢包率、最小/平均/最大 RTT 与 mdev 抖动。',
    C_PING, ['ping', 'linux'], []),
  cmd('cmd_net_hub_ping_gateway', '测试网关连通性', 'ping 192.168.1.1',
    '先 ping 默认网关，可快速区分「本机到路由器不通」还是「路由器到公网不通」。请替换为实际网关地址。',
    C_PING, ['ping', '网关', '局域网'], []),
  cmd('cmd_net_hub_ping_public_ip', '测试公网 IP（绕过 DNS）', 'ping 223.5.5.5',
    '直接 ping 公网 IP 排除 DNS 解析干扰，用于判断是域名解析故障还是网络链路故障。',
    C_PING, ['ping', '公网', 'dns'], []),
  cmd('cmd_net_hub_ping_loopback', '本地协议栈自检', 'ping 127.0.0.1',
    '回环地址不通说明本机 TCP/IP 协议栈或网卡驱动异常，与外网无关。',
    C_PING, ['ping', '本机', '自检'], []),
  cmd('cmd_net_hub_ping_mtu_win', 'Windows 探测路径 MTU', 'ping -f -l 1472 <host>',
    '「不分片 + 1472 字节载荷」恰好对应 1500 MTU（1472+20 IP+8 ICMP）。若提示需要分片，说明路径 MTU 小于 1500，逐步减小 -l 值定位。需管理员权限。',
    C_PING, ['ping', 'mtu', 'windows'], []),
  cmd('cmd_net_hub_ping_mtu_linux', 'Linux 探测路径 MTU', 'ping -M do -s 1472 <host>',
    'PMTUD 不允许分片，1472+28=1500 字节。出现 frag needed 则逐步减小 -s 值，定位链路实际 MTU（常见于 PPPoE / VPN 场景）。',
    C_PING, ['ping', 'mtu', 'linux'], []),
  cmd('cmd_net_hub_ping_loss', '100 包丢包与抖动统计', 'ping -n 100 <host>',
    'Windows 发送 100 个包统计长期丢包率与 RTT 波动；Linux 对应写法为 ping -c 100 <host>。',
    C_PING, ['ping', '丢包', '抖动'], []),
  cmd('cmd_net_hub_tnc', 'PowerShell 综合连通性测试', 'Test-NetConnection <host> -InformationLevel Detailed',
    'PowerShell 一站式检查 DNS 解析、IP 地址、路由、ping 与 TCP 端口，输出比 ping 更全面。别名：tnc。',
    C_PING, ['powershell', '连通性', '诊断'], [
      ['-Port <port>', '同时测试指定 TCP 端口是否可连接'],
      ['-InformationLevel <level>', 'Quiet 只返回 True/False，Detailed 输出完整详情'],
      ['-TraceRoute', '附带路由追踪结果'],
      ['-DiagnoseRouting', '执行路由诊断（需管理员）']
    ]),
  cmd('cmd_net_hub_tnc_port', 'PowerShell 测试 TCP 端口', 'Test-NetConnection <host> -Port 443',
    '判断目标主机指定端口的 TCP 三次握手是否成功，常用于排查防火墙拦截或服务未监听。',
    C_PING, ['powershell', '端口', 'tcp'], []),
  cmd('cmd_net_hub_nc_test', 'netcat 测试端口可达性', 'nc -vz <host> <port>',
    'Linux/macOS 下 -v 输出详细过程、-z 只扫描不发数据，快速判断 TCP 端口是否开放。',
    C_PING, ['netcat', '端口', 'linux'], [
      ['-v', '输出详细连接信息'],
      ['-z', '零 I/O 模式，仅探测端口是否开放'],
      ['-w <sec>', '连接超时秒数'],
      ['-u', '使用 UDP 而非 TCP']
    ]),
  cmd('cmd_net_hub_arping', 'ARP 层探测局域网主机', 'arping -I eth0 <gateway-ip>',
    '在二层发送 ARP 请求探测同网段 IP 是否在线，可发现网关切换或 IP 冲突；不受主机防火墙禁 ping 影响。',
    C_PING, ['arp', '局域网', 'linux'], []),

  // ==================== IP 与网卡配置 ====================
  cmd('cmd_net_hub_ipconfig', 'Windows 查看基础网络配置', 'ipconfig',
    '查看各网卡的 IPv4/IPv6 地址、子网掩码与默认网关，Windows 下最常用的第一步排查命令。',
    C_IP, ['ipconfig', 'windows', 'ip'], []),
  cmd('cmd_net_hub_ipconfig_all', 'Windows 查看完整 TCP/IP 配置', 'ipconfig /all',
    '显示主机名、MAC 地址、DHCP 服务器、租约时间、DNS 服务器、WINS、网卡描述等完整信息。',
    C_IP, ['ipconfig', 'windows', 'mac', 'dns'], [
      ['/all', '显示所有完整配置项'],
      ['/release', '释放当前 DHCP 租约'],
      ['/renew', '重新向 DHCP 服务器申请地址'],
      ['/flushdns', '清空 DNS 解析缓存'],
      ['/displaydns', '显示 DNS 缓存内容'],
      ['/registerdns', '重新向 DNS 服务器注册本机名称']
    ]),
  cmd('cmd_net_hub_ip_addr', 'Linux 查看网卡与 IP', 'ip addr show',
    'Linux 现代 iproute2 工具，查看所有网卡的 MAC、IP、掩码、状态与队列配置；替代已废弃的 ifconfig。',
    C_IP, ['ip', 'linux', '网卡'], P_IP),
  cmd('cmd_net_hub_ip_br', 'Linux 简洁列出网卡地址', 'ip -br a',
    '每行一张网卡，只显示名称、状态与 IP，适合在多网卡机器上快速概览。',
    C_IP, ['ip', 'linux', '概览'], []),
  cmd('cmd_net_hub_ifconfig', '传统查看网卡配置', 'ifconfig -a',
    '经典 net-tools 命令，部分老系统仍在使用；新发行版可能未预装，建议优先使用 ip addr。',
    C_IP, ['ifconfig', 'linux', '网卡'], []),
  cmd('cmd_net_hub_get_netip', 'PowerShell 查看 IP 地址', 'Get-NetIPAddress | Format-Table -AutoSize',
    'PowerShell 列出所有 IP 地址、前缀长度、接口索引与生命周期，便于定位多 IP 冲突。',
    C_IP, ['powershell', 'ip', 'windows'], []),
  cmd('cmd_net_hub_get_netadapter', 'PowerShell 查看网卡状态与速率', 'Get-NetAdapter | ft Name,Status,LinkSpeed,MacAddress',
    '查看网卡是否 Up、协商速率（如 1 Gbps）与 MAC 地址，可快速发现网线接触不良降速到 100 Mbps。',
    C_IP, ['powershell', '网卡', '速率'], []),
  cmd('cmd_net_hub_ethtool', 'Linux 查看网卡速率与双工', 'ethtool eth0',
    '查看链路是否 detected、协商速率与双工模式、 Wake-on-LAN 等；排查物理层降速或无法协商。',
    C_IP, ['ethtool', 'linux', '网卡'], []),
  cmd('cmd_net_hub_ethtool_stats', 'Linux 查看网卡错误计数', 'ethtool -S eth0 | grep -i "drop\\|error\\|miss"',
    '筛选网卡收发丢包、CRC 错误、ring buffer 溢出计数，增长趋势明显通常指向硬件/驱动/队列瓶颈。',
    C_IP, ['ethtool', '丢包', 'linux'], []),
  cmd('cmd_net_hub_nmcli_status', 'Linux 查看 NetworkManager 设备', 'nmcli device status',
    '列出设备类型、状态与当前连接名，快速判断 WiFi/以太网是否被 NetworkManager 接管。',
    C_IP, ['nmcli', 'linux', '网卡'], []),
  cmd('cmd_net_hub_ipconfig_renew', 'Windows 重新获取 DHCP 地址', 'ipconfig /renew',
    '向 DHCP 服务器重新申请/续租 IP；先执行 ipconfig /release 可强制重新获取。',
    C_IP, ['ipconfig', 'dhcp', 'windows'], []),
  cmd('cmd_net_hub_static_ip_win', 'Windows 设置静态 IP', 'netsh interface ip set address "Ethernet" static 192.168.1.100 255.255.255.0 192.168.1.1',
    '将名为 Ethernet 的网卡设为静态 IP；请按实际网卡名、IP、掩码与网关替换，修改前建议备份原配置。',
    C_IP, ['netsh', '静态ip', 'windows'], []),
  cmd('cmd_net_hub_dns_win', 'Windows 设置 DNS 服务器', 'netsh interface ip set dns "Ethernet" static 223.5.5.5',
    '给指定网卡设置静态首选 DNS；加 validate 参数可先校验 DNS 可达性再应用。',
    C_IP, ['netsh', 'dns', 'windows'], []),
  cmd('cmd_net_hub_hostname_i', 'Linux 查看本机所有 IP', 'hostname -I',
    '一行输出本机全部已分配的非回环 IP 地址，适合脚本中快速取 IP。',
    C_IP, ['linux', 'ip', '主机名'], []),

  // ==================== DNS 与域名解析 ====================
  cmd('cmd_net_hub_nslookup', '基础 DNS 查询', 'nslookup <domain>',
    '查询域名对应的 A 记录与使用的 DNS 服务器，Windows/Linux 均可用，是排查「能上 QQ 打不开网页」的首选。',
    C_DNS, ['dns', 'nslookup', '域名'], P_NSLOOKUP),
  cmd('cmd_net_hub_nslookup_server', '指定 DNS 服务器查询', 'nslookup <domain> 8.8.8.8',
    '绕过系统默认 DNS，直接用指定服务器解析，对比结果可判断本地 DNS 是否被污染或缓存异常。',
    C_DNS, ['dns', 'nslookup', '对比'], []),
  cmd('cmd_net_hub_nslookup_mx', '查询 MX 邮件交换记录', 'nslookup -type=MX <domain>',
    '排查邮件发送失败时检查目标域名的 MX 记录与优先级配置。',
    C_DNS, ['dns', 'mx', '邮件'], []),
  cmd('cmd_net_hub_nslookup_txt', '查询 TXT 记录', 'nslookup -type=TXT <domain>',
    '查看 SPF / DKIM / 域名所有权校验等 TXT 记录，常用于邮件退信与第三方服务验证。',
    C_DNS, ['dns', 'txt', 'spf'], []),
  cmd('cmd_net_hub_dig', 'Linux 详细 DNS 查询', 'dig <domain>',
    '输出 QUESTION / ANSWER / AUTHORITY / 查询耗时与 DNS 服务器，比 nslookup 信息更完整。',
    C_DNS, ['dns', 'dig', 'linux'], P_DIG),
  cmd('cmd_net_hub_dig_short', '只输出解析 IP', 'dig +short <domain>',
    '仅返回解析结果，适合写进 Shell 脚本或快速核对 CDN 解析到的节点 IP。',
    C_DNS, ['dns', 'dig', '脚本'], []),
  cmd('cmd_net_hub_dig_trace', '从根服务器逐级追踪解析', 'dig +trace <domain>',
    '按 根 → 顶级域 → 权威 DNS 顺序展示完整委派链，用于排查 NS 委派、权威服务器故障。',
    C_DNS, ['dns', 'dig', '权威'], []),
  cmd('cmd_net_hub_dig_ptr', 'IP 反向解析', 'dig -x <ip>',
    '通过 PTR 记录由 IP 反查域名，排查邮件服务器反向解析或日志中的来源主机名。',
    C_DNS, ['dns', 'ptr', '反查'], []),
  cmd('cmd_net_hub_host', '简洁域名解析', 'host <domain>',
    '轻量级 DNS 查询工具，输出 A / AAAA / MX / CNAME 记录，适合快速核对。',
    C_DNS, ['dns', 'host', 'linux'], []),
  cmd('cmd_net_hub_displaydns', 'Windows 查看 DNS 缓存', 'ipconfig /displaydns',
    '列出本机已缓存的 DNS 解析记录及其 TTL，可发现解析结果被缓存成旧 IP。',
    C_DNS, ['dns', '缓存', 'windows'], []),
  cmd('cmd_net_hub_flushdns', 'Windows 清空 DNS 缓存', 'ipconfig /flushdns',
    '域名解析切换后仍指向旧 IP 时执行，清空本机 DNS 缓存；不影响系统 DNS 服务器配置。',
    C_DNS, ['dns', '缓存', 'windows'], []),
  cmd('cmd_net_hub_resolvectl_flush', 'Linux 清空 systemd-resolved 缓存', 'sudo resolvectl flush-caches',
    'Linux 使用 systemd-resolved 时清空本地 DNS 缓存；同时可用 resolvectl status 查看当前生效 DNS。',
    C_DNS, ['dns', '缓存', 'linux'], []),
  cmd('cmd_net_hub_resolvectl_status', 'Linux 查看 DNS 配置', 'resolvectl status',
    '显示各网卡实际使用的 DNS 服务器、路由域与缓存状态，比直接看 /etc/resolv.conf 更准确。',
    C_DNS, ['dns', 'linux', '配置'], []),
  cmd('cmd_net_hub_resolv_conf', 'Linux 查看 nameserver', 'cat /etc/resolv.conf',
    '查看系统 DNS 服务器配置；注意使用 NetworkManager / systemd-resolved 时该文件可能由系统托管。',
    C_DNS, ['dns', 'linux', '配置'], []),
  cmd('cmd_net_hub_get_dns_server', 'PowerShell 查看各网卡 DNS', 'Get-DnsClientServerAddress',
    '列出每个网络接口的 IPv4/IPv6 DNS 服务器地址，排查多网卡 DNS 配置冲突。',
    C_DNS, ['powershell', 'dns', 'windows'], []),
  cmd('cmd_net_hub_clear_dns_cache', 'PowerShell 清空 DNS 缓存', 'Clear-DnsClientCache',
    '与 ipconfig /flushdns 等价的 PowerShell 写法，便于在脚本中调用。',
    C_DNS, ['powershell', 'dns', '缓存'], []),

  // ==================== 端口与连接排查 ====================
  cmd('cmd_net_hub_netstat_ano', 'Windows 查看所有连接与 PID', 'netstat -ano',
    '列出所有 TCP/UDP 连接、本地与远程地址、状态及进程 PID，Windows 端口排查的基础命令。',
    C_PORT, ['netstat', 'windows', '端口'], P_NETSTAT),
  cmd('cmd_net_hub_netstat_port', 'Windows 查找占用端口的 PID', 'netstat -ano | findstr :8080',
    '在 netstat 结果中筛选 8080 端口，拿到最后一列 PID 后可用 tasklist /FI "PID eq <pid>" 查进程名。',
    C_PORT, ['netstat', '端口', 'windows'], []),
  cmd('cmd_net_hub_netstat_listen', 'Windows 查看所有监听端口', 'netstat -ano | findstr LISTENING',
    '筛选处于 LISTENING 状态的端口，核对服务是否按预期监听（注意 0.0.0.0 与 127.0.0.1 的区别）。',
    C_PORT, ['netstat', '监听', 'windows'], []),
  cmd('cmd_net_hub_kill_port_win', 'Windows 一键释放端口（危险）', 'for /f "tokens=5" %a in (\'netstat -ano ^| findstr :8080\') do taskkill /F /PID %a',
    '强制结束占用 8080 端口的进程。⚠️ 会直接杀进程且不给保存机会，务必先确认 PID 对应进程再执行；在 .bat 文件中 %a 需写成 %%a。',
    C_PORT, ['端口', 'taskkill', 'windows', '危险'], []),
  cmd('cmd_net_hub_getnettcp', 'PowerShell 查端口占用', 'Get-NetTCPConnection -LocalPort 8080 | ft LocalAddress,LocalPort,State,OwningProcess',
    '查看指定本地端口的连接状态与占用进程 PID，比 netstat 筛选更清晰、可直接管道处理。',
    C_PORT, ['powershell', '端口', 'windows'], []),
  cmd('cmd_net_hub_port_process', 'PowerShell 查占用端口的进程名', 'Get-Process -Id (Get-NetTCPConnection -LocalPort 8080).OwningProcess',
    '由端口反查进程名称、路径与启动时间，确认是否可以安全结束。',
    C_PORT, ['powershell', '端口', '进程'], []),
  cmd('cmd_net_hub_stop_port_proc', 'PowerShell 强制结束占用进程（危险）', 'Stop-Process -Id (Get-NetTCPConnection -LocalPort 8080).OwningProcess -Force',
    '⚠️ 强制关闭占用 8080 端口的进程，可能造成未保存数据丢失，请先执行上一条确认进程身份。',
    C_PORT, ['powershell', '端口', '危险'], []),
  cmd('cmd_net_hub_ss_listen', 'Linux 查看 TCP 监听端口与进程', 'ss -tlnp',
    'Linux 下 iproute2 的端口排查首选，比 netstat 更快，直接显示监听地址、端口与进程名。',
    C_PORT, ['ss', 'linux', '监听'], P_SS),
  cmd('cmd_net_hub_ss_all', 'Linux 查看所有 TCP/UDP 连接', 'ss -tunap',
    '列出全部 TCP/UDP 连接与进程，排查异常外联、TIME_WAIT 堆积或本地端口冲突。',
    C_PORT, ['ss', 'linux', '连接'], []),
  cmd('cmd_net_hub_ss_established', 'Linux 仅看已建立连接', 'ss -tan state established',
    '筛选 ESTABLISHED 状态的 TCP 连接，核对服务当前活跃会话数量与来源 IP。',
    C_PORT, ['ss', 'linux', 'established'], []),
  cmd('cmd_net_hub_lsof_port', 'Linux 查看占用端口的进程', 'lsof -i :8080',
    '列出打开 8080 端口的进程、用户、PID 与文件描述符，定位谁占用了端口。',
    C_PORT, ['lsof', 'linux', '端口'], []),
  cmd('cmd_net_hub_lsof_listen', 'Linux 列出所有 TCP 监听', 'lsof -iTCP -sTCP:LISTEN -P -n',
    '-P -n 禁用端口与服务名反查，输出更快；适合快速盘点本机监听端口。',
    C_PORT, ['lsof', 'linux', '监听'], []),
  cmd('cmd_net_hub_fuser', 'Linux 查端口对应 PID', 'fuser -n tcp 8080',
    '直接输出占用 TCP 8080 端口的 PID；加 -k 可直接结束该进程（危险）。',
    C_PORT, ['fuser', 'linux', '端口'], []),
  cmd('cmd_net_hub_kill_port_linux', 'Linux 强制释放端口（危险）', 'sudo kill -9 $(lsof -t -i:8080)',
    '⚠️ SIGKILL 强制结束占用 8080 端口的所有进程，不会优雅退出，务必先确认进程身份。',
    C_PORT, ['linux', '端口', '危险'], []),
  cmd('cmd_net_hub_netstat_s', 'Windows 查看 TCP/IP 协议统计', 'netstat -s',
    '查看 TCP 重传、连接失败、UDP 丢包、ICMP 等计数，数值持续增长说明网络质量或协议栈异常。',
    C_PORT, ['netstat', '统计', 'windows'], []),
  cmd('cmd_net_hub_ss_summary', 'Linux 连接汇总统计', 'ss -s',
    '按 TCP/UDP/UNIX 汇总各类连接数量（established / timewait / synrecv），快速发现 TIME_WAIT 堆积。',
    C_PORT, ['ss', '统计', 'linux'], []),
  cmd('cmd_net_hub_conntrack', 'Linux 查看 NAT 连接跟踪表', 'conntrack -L',
    '查看 nf_conntrack 表中的连接条目，排查 NAT 网关连接数打满、丢新建连接等问题。',
    C_PORT, ['conntrack', 'nat', 'linux'], []),

  // ==================== 路由与链路追踪 ====================
  cmd('cmd_net_hub_tracert', 'Windows 路由追踪', 'tracert <host>',
    '逐跳发送递增 TTL 的 ICMP 包，定位网络在哪一跳中断或延迟突增；星号 * 表示该跳设备禁 ping。',
    C_ROUTE, ['tracert', '路由', 'windows'], P_TRACERT),
  cmd('cmd_net_hub_traceroute', 'Linux 路由追踪', 'traceroute <host>',
    'Linux 默认使用 UDP 探测逐跳路由，显示每跳三次探测的 RTT。',
    C_ROUTE, ['traceroute', '路由', 'linux'], P_TRACERT),
  cmd('cmd_net_hub_traceroute_tcp', 'Linux TCP 方式追踪', 'traceroute -T -p 443 <host>',
    '使用 TCP SYN 探测 443 端口，可穿透对 ICMP/UDP 限行的中间网络与防火墙。',
    C_ROUTE, ['traceroute', 'tcp', 'linux'], []),
  cmd('cmd_net_hub_pathping', 'Windows 逐跳丢包与延迟统计', 'pathping <host>',
    '结合 tracert 与 ping，对每一跳连续采样统计丢包率与延迟，定位间歇性丢包位置；耗时约 25 秒以上。',
    C_ROUTE, ['pathping', '丢包', 'windows'], []),
  cmd('cmd_net_hub_mtr', 'Linux 持续动态路由追踪', 'mtr <host>',
    '实时刷新每一跳的丢包率、平均延迟与抖动，比 traceroute 更适合排查间歇性网络波动。',
    C_ROUTE, ['mtr', '路由', '丢包'], [
      ['--report', '输出一次统计报告后退出，适合脚本与工单留证'],
      ['--report-cycles <n>', '报告模式下的采样次数'],
      ['-n', '不做 DNS 反查，直接显示 IP'],
      ['-T', '使用 TCP SYN 代替 ICMP 探测'],
      ['-P <port>', '指定 TCP 探测端口']
    ]),
  cmd('cmd_net_hub_route_print', 'Windows 查看路由表', 'route print',
    '显示接口列表、IPv4 与 IPv6 路由表，核对默认网关与静态路由是否正确；route print -4 只看 IPv4。',
    C_ROUTE, ['route', '路由表', 'windows'], []),
  cmd('cmd_net_hub_ip_route', 'Linux 查看路由表', 'ip route show',
    '显示 Linux 内核路由表，包括默认路由、直连网段与策略路由标记。',
    C_ROUTE, ['ip', 'route', 'linux'], []),
  cmd('cmd_net_hub_ip_route_get', 'Linux 查看目标 IP 的选路', 'ip route get <ip>',
    '查询访问某个目标 IP 时内核实际选择的源地址、出接口与网关，排查多网卡/ VPN 选路错误。',
    C_ROUTE, ['ip', 'route', '选路'], []),
  cmd('cmd_net_hub_route_add_win', 'Windows 添加静态路由', 'route add <network> mask <mask> <gateway>',
    '为特定网段指定网关（如访问内网走专线网关）；加 -p 参数可写入注册表永久生效。',
    C_ROUTE, ['route', '静态路由', 'windows'], []),
  cmd('cmd_net_hub_route_add_linux', 'Linux 添加静态路由', 'sudo ip route add <network>/24 via <gateway>',
    '为指定 CIDR 网段添加下一跳；重启后失效，持久化需写入网络管理器配置或 netplan。',
    C_ROUTE, ['ip', 'route', 'linux'], []),
  cmd('cmd_net_hub_arp_a', 'Windows 查看 ARP 缓存', 'arp -a',
    '显示 IP 与 MAC 地址映射，排查网关 MAC 变更、ARP 欺骗或同网段 IP 冲突。',
    C_ROUTE, ['arp', 'mac', 'windows'], []),
  cmd('cmd_net_hub_arp_flush', 'Windows 清空 ARP 缓存', 'arp -d *',
    '⚠️ 删除所有 ARP 缓存条目（需管理员），网关 IP 变更后可强制重新学习 MAC。',
    C_ROUTE, ['arp', '缓存', 'windows', '危险'], []),
  cmd('cmd_net_hub_ip_neigh', 'Linux 查看邻居（ARP）表', 'ip neigh show',
    '显示同网段主机的 MAC 与状态（REACHABLE / STALE / FAILED），替代 arp -a。',
    C_ROUTE, ['arp', 'linux', 'mac'], []),
  cmd('cmd_net_hub_ip_neigh_flush', 'Linux 清空邻居缓存', 'sudo ip neigh flush all',
    '清空 ARP/ND 邻居缓存，解决网关更换后仍指向旧 MAC 的问题。',
    C_ROUTE, ['arp', 'linux', '缓存'], []),

  // ==================== 抓包与协议分析 ====================
  cmd('cmd_net_hub_tcpdump_basic', 'Linux 抓前 100 个包', 'sudo tcpdump -i any -nn -c 100',
    '在全部网卡上抓取 100 个包后自动停止，-nn 不做名称解析，快速确认网卡上是否有流量经过。',
    C_CAPTURE, ['tcpdump', '抓包', 'linux'], P_TCPDUMP),
  cmd('cmd_net_hub_tcpdump_host', '按主机过滤抓包', 'sudo tcpdump -i any host <ip> -nn',
    '只抓取与指定 IP 往来的报文，缩小排查范围，定位与目标主机的通信是否发出/收到回应。',
    C_CAPTURE, ['tcpdump', '抓包', '过滤'], []),
  cmd('cmd_net_hub_tcpdump_port', '按端口抓包并显示内容', 'sudo tcpdump -i any port 443 -nn -A',
    '抓取 443 端口流量并以 ASCII 展示载荷；TLS 加密内容不可读，明文 HTTP 可看请求响应文本。',
    C_CAPTURE, ['tcpdump', '443', '明文'], []),
  cmd('cmd_net_hub_tcpdump_syn', '仅抓 TCP SYN 握手包', "sudo tcpdump -i any 'tcp[tcpflags] & tcp-syn != 0' -nn",
    '只捕获建连 SYN 包，可判断请求是否到达服务端、服务端是否回 SYN+ACK（排查防火墙丢包）。',
    C_CAPTURE, ['tcpdump', 'syn', '握手'], []),
  cmd('cmd_net_hub_tcpdump_icmp', '仅抓 ICMP 包', 'sudo tcpdump -i any icmp -nn',
    '专门观察 ping 请求与回复是否出入网卡，区分本机防火墙拦截与上游链路丢包。',
    C_CAPTURE, ['tcpdump', 'icmp', 'ping'], []),
  cmd('cmd_net_hub_tcpdump_save', '抓包保存为 pcap', 'sudo tcpdump -i any -w /tmp/capture.pcap',
    '保存原始报文供 Wireshark 离线分析，Ctrl+C 停止；加 -C 100 可按 100MB 自动分段。',
    C_CAPTURE, ['tcpdump', 'pcap', 'wireshark'], []),
  cmd('cmd_net_hub_tshark', 'Wireshark 命令行抓包', 'tshark -i eth0 -c 100',
    'Wireshark 自带 CLI，跨平台（Windows/Linux/macOS），适合无图形界面的服务器抓包。',
    C_CAPTURE, ['tshark', 'wireshark', '抓包'], [
      ['-i <iface>', '指定网卡名称，Windows 可用 -D 列出接口编号'],
      ['-c <count>', '抓取指定包数后停止'],
      ['-f <filter>', '捕获过滤表达式（BPF 语法）'],
      ['-Y <display>', '显示过滤表达式（Wireshark 语法），如 http.request'],
      ['-r <file>', '读取 pcap 文件离线分析'],
      ['-w <file>', '保存抓包结果']
    ]),
  cmd('cmd_net_hub_tshark_http', '离线过滤 pcap 中的 HTTP 请求', 'tshark -r /tmp/capture.pcap -Y "http.request"',
    '从已保存的 pcap 中筛出 HTTP 请求，快速查看 URL、方法与 Host。',
    C_CAPTURE, ['tshark', 'pcap', 'http'], []),
  cmd('cmd_net_hub_pktmon', 'Windows 启动内置抓包', 'pktmon start --etw -m real-time',
    'Windows 10/11 与 Server 自带 Packet Monitor，无需安装 Wireshark 即可实时抓包。',
    C_CAPTURE, ['pktmon', 'windows', '抓包'], [
      ['--etw', '以 ETW 事件方式输出'],
      ['-m real-time', '实时打印捕获到的包'],
      ['-c <count>', '只抓指定数量的包'],
      ['-p <port>', '按端口过滤'],
      ['-f <file>', '写入指定 etl 文件']
    ]),
  cmd('cmd_net_hub_pktmon_stop', 'Windows 停止 pktmon 抓包', 'pktmon stop',
    '停止 Packet Monitor 并落盘 etl 文件，可用 Wireshark 或 pktmon format 转换查看。',
    C_CAPTURE, ['pktmon', 'windows'], []),
  cmd('cmd_net_hub_netsh_trace_start', 'Windows 启动网络追踪', 'netsh trace start capture=yes',
    '系统内置网络诊断追踪，记录抓包与事件到 nettrace.etl，排查疑难网络问题。需管理员权限。',
    C_CAPTURE, ['netsh', 'trace', 'windows'], []),
  cmd('cmd_net_hub_netsh_trace_stop', 'Windows 停止网络追踪', 'netsh trace stop',
    '结束 netsh trace 并生成 nettrace.etl 与 nettrace.cab 报告文件。',
    C_CAPTURE, ['netsh', 'trace', 'windows'], []),
  cmd('cmd_net_hub_ngrep', '按内容匹配 HTTP 请求', "ngrep -d any 'GET|POST' port 80",
    '在网络层按正则匹配报文内容，适合快速查看明文 HTTP 请求行。',
    C_CAPTURE, ['ngrep', 'http', 'linux'], []),

  // ==================== HTTP 与接口调试 ====================
  cmd('cmd_net_hub_curl_v', 'curl 完整请求过程', 'curl -v https://example.com',
    '展示 DNS 解析、TCP 连接、TLS 握手证书与完整请求/响应头，是排查 HTTPS 访问异常的核心命令。',
    C_HTTP, ['curl', 'https', 'tls'], P_CURL),
  cmd('cmd_net_hub_curl_head', '只获取响应头', 'curl -I https://example.com',
    '发送 HEAD 请求，快速查看 HTTP 状态码、Server、Content-Type、重定向 Location 与缓存头。',
    C_HTTP, ['curl', 'http', '响应头'], []),
  cmd('cmd_net_hub_curl_post', 'POST JSON 请求', 'curl -X POST https://api.example.com/login -H "Content-Type: application/json" -d "{\\"user\\":\\"admin\\"}"',
    '发送 JSON 格式 POST 请求调试接口；Windows CMD 中双引号需用反斜杠转义，PowerShell 建议使用 Invoke-RestMethod。',
    C_HTTP, ['curl', 'post', 'json'], []),
  cmd('cmd_net_hub_curl_status', '只输出状态码与耗时', 'curl.exe -w "%{http_code} %{time_total}s\\n" -o NUL https://example.com',
    'Windows 下用 curl.exe 只打印 HTTP 状态码与总耗时，适合探测接口存活与响应快慢。Linux 把 NUL 换成 /dev/null。',
    C_HTTP, ['curl', '状态码', '耗时'], []),
  cmd('cmd_net_hub_curl_resolve', '强制域名解析到指定 IP', 'curl --resolve example.com:443:1.2.3.4 https://example.com',
    '在不改 hosts 的情况下把域名指向指定后端节点，验证灰度环境或 CDN 某节点是否正常，同时保留正确 Host 与 SNI。',
    C_HTTP, ['curl', 'hosts', '灰度'], []),
  cmd('cmd_net_hub_curl_timeout', '设置连接与总超时', 'curl --connect-timeout 5 --max-time 30 https://example.com',
    '限制建连 5 秒、整体 30 秒，避免接口 hang 住时脚本长时间无响应。',
    C_HTTP, ['curl', '超时', '脚本'], []),
  cmd('cmd_net_hub_curl_noproxy', '绕过代理直连', "curl --noproxy '*' https://example.com",
    '临时忽略系统环境变量中的代理设置，验证直连是否可达，排除代理引入的故障。',
    C_HTTP, ['curl', '代理', '直连'], []),
  cmd('cmd_net_hub_curl_proxy', '指定代理访问', 'curl -x http://127.0.0.1:7890 https://example.com',
    '通过指定 HTTP 代理发起请求，验证本地代理端口是否正常工作。',
    C_HTTP, ['curl', '代理', '调试'], []),
  cmd('cmd_net_hub_curl_insecure', '跳过 TLS 证书校验（仅调试）', 'curl -k https://self-signed.local',
    '⚠️ 仅用于自签名证书或内网调试环境，会跳过证书合法性校验，存在中间人风险，生产环境勿用。',
    C_HTTP, ['curl', 'tls', '危险'], []),
  cmd('cmd_net_hub_curl_download', '跟随重定向下载文件', 'curl -L -o output.zip https://example.com/file.zip',
    '-L 自动跟随 301/302 跳转，-o 指定输出文件名；加 -C - 可断点续传。',
    C_HTTP, ['curl', '下载'], []),
  cmd('cmd_net_hub_openssl_sclient', '检查 TLS 证书链与握手', 'openssl s_client -connect example.com:443 -servername example.com',
    '查看服务端返回的证书链、TLS 版本、加密套件与校验结果（Verify return code）；-servername 用于正确触发 SNI。',
    C_HTTP, ['openssl', 'tls', '证书'], [
      ['-connect <host:port>', '指定目标主机与端口'],
      ['-servername <host>', '设置 SNI 主机名，虚拟主机场景必须指定'],
      ['-showcerts', '输出完整证书链'],
      ['-tls1_2 / -tls1_3', '强制使用指定 TLS 版本测试兼容性'],
      ['-brief', '只输出简洁摘要']
    ]),
  cmd('cmd_net_hub_iwr', 'PowerShell 发起 HTTP 请求', 'Invoke-WebRequest -Uri https://example.com -UseBasicParsing',
    'PowerShell 原生 HTTP 请求，返回 StatusCode、Headers 与 Content；-UseBasicParsing 避免 IE 引擎依赖。别名 iwr / wget。',
    C_HTTP, ['powershell', 'http', 'windows'], [
      ['-Uri <url>', '请求地址'],
      ['-Method <method>', 'GET / POST / PUT / DELETE'],
      ['-Headers <hashtable>', '自定义请求头，如 @{ "Authorization" = "Bearer xxx" }'],
      ['-Body <data>', '请求体内容'],
      ['-TimeoutSec <sec>', '超时秒数'],
      ['-UseBasicParsing', '跳过 IE DOM 解析，Server Core 环境必需']
    ]),
  cmd('cmd_net_hub_irm', 'PowerShell 调用 REST API', 'Invoke-RestMethod -Uri https://api.example.com/data | ConvertTo-Json -Depth 5',
    '自动把 JSON/XML 响应解析为 PowerShell 对象，适合快速调试接口返回结构。别名 irm。',
    C_HTTP, ['powershell', 'rest', 'json'], []),
  cmd('cmd_net_hub_wget_spider', '仅检查 URL 可达性', 'wget --spider https://example.com',
    '不下载正文，只发请求判断链接是否有效、是否被重定向；Linux 常用。',
    C_HTTP, ['wget', 'linux', '探活'], []),

  // ==================== 带宽与质量测试 ====================
  cmd('cmd_net_hub_iperf_server', '启动 iperf3 服务端', 'iperf3 -s',
    '在一端启动测速服务，默认监听 TCP 5201 端口；加 -p 可换端口，防火墙需放行。',
    C_SPEED, ['iperf3', '测速', '服务端'], P_IPERF3),
  cmd('cmd_net_hub_iperf_client', 'iperf3 测 TCP 带宽', 'iperf3 -c <server>',
    '连接服务端测 TCP 吞吐量，输出带宽、重传次数与拥塞窗口，用于验证内网/专线速率。',
    C_SPEED, ['iperf3', '带宽', 'tcp'], P_IPERF3),
  cmd('cmd_net_hub_iperf_reverse', 'iperf3 测下行带宽', 'iperf3 -c <server> -R',
    '反向模式：由服务端向客户端发送数据，用于测试下载方向带宽（很多场景上下行不对称）。',
    C_SPEED, ['iperf3', '下行', '测速'], []),
  cmd('cmd_net_hub_iperf_udp', 'iperf3 测 UDP 丢包与抖动', 'iperf3 -c <server> -u -b 100M',
    '以 100 Mbps 发送 UDP 流，观察丢包率与 jitter，评估语音/视频等实时业务网络质量。',
    C_SPEED, ['iperf3', 'udp', '抖动'], []),
  cmd('cmd_net_hub_iperf_parallel', 'iperf3 多并发流压测', 'iperf3 -c <server> -P 4',
    '使用 4 条并发 TCP 流，绕开单流窗口限制，更接近真实多线程下载/高并发吞吐。',
    C_SPEED, ['iperf3', '并发', '压测'], []),
  cmd('cmd_net_hub_speedtest', '公网网速测试', 'speedtest',
    'Ookla 官方 CLI，测试到最近测速节点的下载、上传速率与延迟；Python 版命令为 speedtest-cli。',
    C_SPEED, ['speedtest', '公网', '测速'], [
      ['--selection-details', '显示所选测速服务器详情'],
      ['--server <id>', '指定测速服务器 ID'],
      ['--progress=no', '关闭进度条，适合脚本'],
      ['--format=json', '以 JSON 输出结果']
    ]),
  cmd('cmd_net_hub_mtr_report', 'Linux 生成逐跳丢包报告', 'mtr --report --report-cycles 100 <host>',
    '对每一跳采样 100 次并输出完整丢包率报告，适合附在故障工单中作为证据。',
    C_SPEED, ['mtr', '丢包', '报告'], []),
  cmd('cmd_net_hub_typeperf', 'Windows 实时网卡吞吐采样', 'typeperf "\\Network Interface(*)\\Bytes Total/sec"',
    '每秒采样所有网卡总字节速率，Ctrl+C 停止；可通过 perfmon 图形界面查看更详细计数器。',
    C_SPEED, ['typeperf', 'perfmon', 'windows'], []),
  cmd('cmd_net_hub_sar_net', 'Linux 采样网卡流量', 'sar -n DEV 1 5',
    '每 1 秒采样一次网卡收发包与速率，共 5 次；sysstat 工具包提供，适合观察突发流量。',
    C_SPEED, ['sar', '流量', 'linux'], []),
  cmd('cmd_net_hub_vnstat', 'Linux 查看当日流量统计', 'vnstat -d',
    '按天展示各网卡收发流量汇总，无需常驻抓包，适合核对带宽用量。',
    C_SPEED, ['vnstat', '流量', 'linux'], []),

  // ==================== 无线、代理与网络重置 ====================
  cmd('cmd_net_hub_wlan_profiles', 'Windows 查看已保存 WiFi 配置', 'netsh wlan show profiles',
    '列出本机保存过的所有无线配置文件名（SSID），排查自动连接到了错误网络。',
    C_WIFI, ['wifi', 'windows', 'netsh'], []),
  cmd('cmd_net_hub_wlan_key', 'Windows 查看 WiFi 密码', 'netsh wlan show profile name="SSID" key=clear',
    '把 SSID 替换为实际无线名称，可查看「关键内容」即保存的明文密码（需管理员权限）。',
    C_WIFI, ['wifi', '密码', 'windows'], []),
  cmd('cmd_net_hub_wlan_interfaces', 'Windows 查看无线连接信号', 'netsh wlan show interfaces',
    '查看当前 SSID、信号强度、接收/发送速率、频道与认证方式，排查 WiFi 频繁掉线或速率低。',
    C_WIFI, ['wifi', '信号', 'windows'], []),
  cmd('cmd_net_hub_wlan_connect', 'Windows 连接指定 WiFi', 'netsh wlan connect name="SSID"',
    '连接已保存的无线配置；若未保存需先使用 netsh wlan add profile 导入 XML 配置。',
    C_WIFI, ['wifi', '连接', 'windows'], []),
  cmd('cmd_net_hub_wlan_disconnect', 'Windows 断开 WiFi', 'netsh wlan disconnect',
    '断开当前无线连接，常用于触发重新认证或切换 AP。',
    C_WIFI, ['wifi', '断开', 'windows'], []),
  cmd('cmd_net_hub_nmcli_wifi_list', 'Linux 扫描附近 WiFi', 'nmcli dev wifi list',
    '列出可见无线网络的 SSID、信号、频道与加密方式，NetworkManager 环境使用。',
    C_WIFI, ['wifi', 'linux', 'nmcli'], []),
  cmd('cmd_net_hub_nmcli_wifi_connect', 'Linux 连接 WiFi', 'nmcli dev wifi connect "SSID" password "pass"',
    '通过 NetworkManager 连接指定无线网络，请把 SSID 与密码替换为实际值。',
    C_WIFI, ['wifi', 'linux', 'nmcli'], []),
  cmd('cmd_net_hub_winhttp_proxy', 'Windows 查看 WinHTTP 代理', 'netsh winhttp show proxy',
    '查看 WinHTTP 层代理设置（影响系统服务与部分程序），与当前用户的 IE/WinINET 代理相互独立。',
    C_WIFI, ['代理', 'windows', 'netsh'], []),
  cmd('cmd_net_hub_winhttp_set_proxy', 'Windows 设置 WinHTTP 代理', 'netsh winhttp set proxy 127.0.0.1:7890',
    '为系统服务配置代理；如需恢复直连执行 netsh winhttp reset proxy。',
    C_WIFI, ['代理', 'windows', 'netsh'], []),
  cmd('cmd_net_hub_reg_proxy', '查看当前用户系统代理', 'reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings" /v ProxyServer',
    '查看当前登录用户的 WinINET 代理地址；ProxyEnable 为 1 表示已启用。',
    C_WIFI, ['代理', '注册表', 'windows'], []),
  cmd('cmd_net_hub_env_proxy', 'Linux 查看环境变量代理', 'env | grep -i proxy',
    '查看 http_proxy / https_proxy / no_proxy 等环境变量，排查 curl、git、pip 等命令行工具走代理异常。',
    C_WIFI, ['代理', 'linux', '环境变量'], []),
  cmd('cmd_net_hub_export_proxy', 'Linux 临时设置代理', 'export http_proxy=http://127.0.0.1:7890 https_proxy=http://127.0.0.1:7890',
    '仅对当前终端会话生效，关闭后失效；写入 ~/.bashrc 可长期生效。',
    C_WIFI, ['代理', 'linux', '环境变量'], []),
  cmd('cmd_net_hub_winsock_reset', 'Windows 重置 Winsock（危险）', 'netsh winsock reset',
    '⚠️ 重置 Winsock 目录可修复流氓软件/代理残留导致的「能连网但浏览器打不开」，执行后需重启电脑，会清除代理与 LSP 配置。',
    C_WIFI, ['winsock', '重置', 'windows', '危险'], P_NETSH),
  cmd('cmd_net_hub_ip_reset', 'Windows 重置 TCP/IP 协议栈（危险）', 'netsh int ip reset',
    '⚠️ 把 TCP/IP 协议栈恢复为初始状态，需管理员权限并重启生效，会清除静态 IP 与 DNS 设置，操作前请记录原配置。',
    C_WIFI, ['tcpip', '重置', 'windows', '危险'], []),

  // ==================== 防火墙与安全策略 ====================
  cmd('cmd_net_hub_fw_state', 'Windows 查看防火墙状态', 'netsh advfirewall show allprofiles state',
    '查看域、专用、公用三种网络配置下防火墙是否启用；「公用网络」开启常导致局域网共享/远程桌面被拦截。',
    C_FW, ['防火墙', 'windows', 'netsh'], []),
  cmd('cmd_net_hub_fw_off', 'Windows 关闭防火墙（仅排查，危险）', 'netsh advfirewall set allprofiles state off',
    '⚠️ 仅用于临时验证是否为防火墙拦截，排查完请立即用 state on 恢复；长期关闭有安全风险。',
    C_FW, ['防火墙', 'windows', '危险'], []),
  cmd('cmd_net_hub_fw_on', 'Windows 开启防火墙', 'netsh advfirewall set allprofiles state on',
    '恢复开启全部配置文件的 Windows Defender 防火墙。',
    C_FW, ['防火墙', 'windows'], []),
  cmd('cmd_net_hub_fw_allow_port', 'Windows 放行入站端口', 'netsh advfirewall firewall add rule name="Open 8080" dir=in action=allow protocol=TCP localport=8080',
    '添加一条允许 TCP 8080 入站的防火墙规则（需管理员）；服务已监听但外部访问不通时优先检查此规则。',
    C_FW, ['防火墙', '端口', 'windows'], [
      ['dir=in / out', '入站 / 出站方向'],
      ['action=allow / block', '允许 / 阻止'],
      ['protocol=TCP / UDP', '协议类型'],
      ['localport=<port>', '本机端口，支持范围如 8000-9000'],
      ['remoteip=<ip>', '限制远程来源 IP 或网段'],
      ['profile=domain/private/public', '仅对指定网络配置生效']
    ]),
  cmd('cmd_net_hub_fw_del_rule', 'Windows 删除防火墙规则', 'netsh advfirewall firewall delete rule name="Open 8080"',
    '按规则名删除入站放行规则；也可用 localport=8080 按端口清理。',
    C_FW, ['防火墙', '规则', 'windows'], []),
  cmd('cmd_net_hub_get_fw_rules', 'PowerShell 查看启用的防火墙规则', 'Get-NetFirewallRule -Enabled True | ft DisplayName,Direction,Action',
    '列出所有启用的防火墙规则，配合 Get-NetFirewallPortFilter 可查看具体端口。',
    C_FW, ['powershell', '防火墙', 'windows'], []),
  cmd('cmd_net_hub_new_fw_rule', 'PowerShell 放行入站端口', 'New-NetFirewallRule -DisplayName "Open 8080" -Direction Inbound -LocalPort 8080 -Protocol TCP -Action Allow',
    'PowerShell 方式添加防火墙放行规则，需以管理员身份运行。',
    C_FW, ['powershell', '防火墙', '端口'], []),
  cmd('cmd_net_hub_ufw_status', 'Linux 查看 UFW 防火墙状态', 'sudo ufw status verbose',
    'Ubuntu/Debian 常用的 UFW 防火墙状态与已放行规则列表。',
    C_FW, ['ufw', '防火墙', 'linux'], []),
  cmd('cmd_net_hub_ufw_allow', 'Linux UFW 放行端口', 'sudo ufw allow 8080/tcp',
    '放行 TCP 8080 入站；可加 from <ip> 限定来源地址，如 sudo ufw allow from 192.168.1.0/24 to any port 8080。',
    C_FW, ['ufw', '端口', 'linux'], []),
  cmd('cmd_net_hub_iptables', 'Linux 查看 iptables 规则', 'sudo iptables -L -n -v',
    '以数字地址显示各链规则及命中包数/字节数，排查 NAT、DNAT 与 DROP 规则。',
    C_FW, ['iptables', '防火墙', 'linux'], []),
  cmd('cmd_net_hub_firewalld_list', 'Linux 查看 firewalld 放行项', 'sudo firewall-cmd --list-all',
    'CentOS/RHEL 系常用的 firewalld 区域、接口、服务与端口放行清单。',
    C_FW, ['firewalld', '防火墙', 'linux'], []),
  cmd('cmd_net_hub_firewalld_add', 'Linux firewalld 永久放行端口', 'sudo firewall-cmd --add-port=8080/tcp --permanent && sudo firewall-cmd --reload',
    '永久放行 TCP 8080 并重载配置使其立即生效；临时放行可去掉 --permanent。',
    C_FW, ['firewalld', '端口', 'linux'], []),

  // ==================== 网络统计与故障排查 ====================
  cmd('cmd_net_hub_export_net_info', 'Windows 导出网络配置报告', 'ipconfig /all > "%USERPROFILE%\\Desktop\\net-info.txt"',
    '把完整网络配置输出到桌面文本文件，便于远程协助或提交工单时附上。',
    C_STATS, ['ipconfig', '报告', 'windows'], []),
  cmd('cmd_net_hub_hosts', '查看 hosts 文件', 'type C:\\Windows\\System32\\drivers\\etc\\hosts',
    'Windows 查看本地静态域名映射；Linux 对应 cat /etc/hosts。排查域名被本地强制指向旧 IP。',
    C_STATS, ['hosts', '域名', 'windows'], []),
  cmd('cmd_net_hub_hosts_linux', 'Linux 查看 hosts 文件', 'cat /etc/hosts',
    '查看 Linux 本地静态域名解析映射，注意需 root 权限才能修改。',
    C_STATS, ['hosts', '域名', 'linux'], []),
  cmd('cmd_net_hub_wevtutil_tcpip', 'Windows 查看 TCPIP 事件日志', 'wevtutil qe Microsoft-Windows-TCPIP/Operational /c:20 /f:text',
    '读取最近 20 条 TCP/IP 协议栈事件日志，排查地址冲突、路由变更等系统级异常。',
    C_STATS, ['事件日志', 'windows', 'tcpip'], []),
  cmd('cmd_net_hub_get_winevent', 'PowerShell 查看网络配置文件日志', 'Get-WinEvent -LogName Microsoft-Windows-NetworkProfile/Operational -MaxEvents 20',
    '查看网络接入/断开事件，排查 WiFi 或以太网频繁掉线的时间点。',
    C_STATS, ['powershell', '事件日志', 'windows'], []),
  cmd('cmd_net_hub_dmesg_net', 'Linux 查看内核网卡日志', 'dmesg | grep -i "eth\\|link\\|network"',
    '筛选内核日志中网卡 up/down、链路协商、驱动报错信息，排查物理层与驱动问题。',
    C_STATS, ['dmesg', '网卡', 'linux'], []),
  cmd('cmd_net_hub_journal_nm', 'Linux 查看 NetworkManager 日志', 'journalctl -u NetworkManager -n 50 --no-pager',
    '查看最近 50 条 NetworkManager 服务日志，定位自动断连、DHCP 失败原因。',
    C_STATS, ['journalctl', 'linux', '日志'], []),
  cmd('cmd_net_hub_proc_net_dev', 'Linux 查看网卡收发包统计', 'cat /proc/net/dev',
    '内核提供的各网卡接收/发送字节、包、错误与丢包累计计数，适合监控脚本采集。',
    C_STATS, ['proc', '统计', 'linux'], []),
  cmd('cmd_net_hub_ss_tin', 'Linux 查看 TCP RTT 与重传', 'ss -tin',
    '显示每条 TCP 连接的 rtt、rttvar、retrans 与 cwnd，判断链路丢包重传与拥塞情况。',
    C_STATS, ['ss', 'rtt', '重传'], []),
  cmd('cmd_net_hub_curl_ipv4', '强制 IPv4 访问', 'curl -4 https://example.com',
    '目标域名同时有 A/AAAA 记录但 IPv6 不通时，用 -4 强制走 IPv4 验证。',
    C_STATS, ['curl', 'ipv4', '双栈'], []),
  cmd('cmd_net_hub_curl_ipv6', '强制 IPv6 访问', 'curl -6 https://example.com',
    '用于验证 IPv6 链路是否可达；加 -v 可查看实际连接的地址族与路由。',
    C_STATS, ['curl', 'ipv6', '双栈'], []),
  cmd('cmd_net_hub_nc_listen', 'Linux 临时监听端口', 'nc -l -p 8080',
    '在本机临时起一个 TCP 监听，配合另一端的 nc -vz <ip> 8080 验证两台主机间端口连通性。',
    C_STATS, ['netcat', '监听', 'linux'], []),
  cmd('cmd_net_hub_hostname', '查看本机主机名', 'hostname',
    '显示当前主机名，排查 hosts 映射、DNS 注册名与本机名称不一致的问题。',
    C_STATS, ['hostname', '通用'], [])
];

function currentSettings() {
  try {
    const local = JSON.parse(fs.readFileSync(USER_DATA, 'utf8'));
    return {
      theme: local.settings && local.settings.theme === 'light' ? 'light' : 'dark',
      bg: (local.settings && local.settings.bg) || 'default'
    };
  } catch (_) {
    return { theme: 'dark', bg: 'default' };
  }
}

function buildImportData() {
  return { version: 1, settings: currentSettings(), categories, commands };
}

function applyToLocal(data) {
  if (!fs.existsSync(USER_DATA)) {
    console.error('未找到本地数据文件：' + USER_DATA + '，请先启动一次应用');
    process.exitCode = 1;
    return;
  }
  const backup = USER_DATA + '.bak-' + new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(USER_DATA, backup);
  const local = JSON.parse(fs.readFileSync(USER_DATA, 'utf8'));
  const catMap = new Map(local.categories.map((c) => [c.id, c]));
  data.categories.forEach((c) => catMap.set(c.id, c));
  local.categories = [...catMap.values()];
  const cmdMap = new Map(local.commands.map((c) => [c.id, c]));
  data.commands.forEach((c) => cmdMap.set(c.id, c));
  local.commands = [...cmdMap.values()];
  local.settings = Object.assign({}, local.settings, data.settings);
  const tmp = USER_DATA + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(local, null, 2), 'utf8');
  fs.renameSync(tmp, USER_DATA);
  console.log('已合并到本地数据，自动备份：' + backup);
  console.log('当前命令总数：' + local.commands.length + '，分类总数：' + local.categories.length);
}

if (require.main === module) {
  const data = buildImportData();
  fs.writeFileSync(OUT_FILE, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('已生成：' + OUT_FILE);
  console.log('分类 ' + data.categories.length + ' 个，命令 ' + data.commands.length + ' 条，settings=' + JSON.stringify(data.settings));
  if (process.argv.includes('--apply')) applyToLocal(data);
  else console.log('导入方式：应用内按 Ctrl+I 选择该文件合并导入；或加 --apply 直接合并到本地数据');
}

module.exports = { buildImportData, categories, commands };
