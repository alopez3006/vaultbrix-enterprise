/**
 * System Metrics Service
 * ======================
 * Collects VPS system health information (CPU, memory, disk, load, network).
 * Works in both bare-metal and Docker environments.
 *
 * In Docker: Requires mounting /proc and /sys from host for accurate metrics.
 * Without mounts: Falls back to container-level metrics.
 */

import { logger } from '../lib/logger';

// ============================================================================
// Path Configuration (for Docker host metrics)
// ============================================================================

// When running in Docker with host mounts, use /host/proc instead of /proc
const PROC_PATH = process.env.HOST_PROC || '/proc';
const SYS_PATH = process.env.HOST_SYS || '/sys';
const ETC_PATH = process.env.HOST_ETC || '/etc';

// ============================================================================
// Types
// ============================================================================

export interface CpuInfo {
  /** Number of CPU cores */
  cores: number;
  /** CPU model name */
  model: string;
  /** CPU usage percentage (0-100) */
  usage_percent: number;
  /** Load averages (1, 5, 15 minutes) */
  load_average: {
    one_minute: number;
    five_minutes: number;
    fifteen_minutes: number;
  };
}

export interface MemoryInfo {
  /** Total memory in bytes */
  total_bytes: number;
  /** Used memory in bytes */
  used_bytes: number;
  /** Free memory in bytes */
  free_bytes: number;
  /** Available memory in bytes (includes buffers/cache) */
  available_bytes: number;
  /** Memory usage percentage (0-100) */
  usage_percent: number;
  /** Swap total in bytes */
  swap_total_bytes: number;
  /** Swap used in bytes */
  swap_used_bytes: number;
  /** Swap usage percentage (0-100) */
  swap_usage_percent: number;
}

export interface DiskInfo {
  /** Filesystem mount point */
  mount_point: string;
  /** Filesystem type (ext4, xfs, etc.) */
  filesystem: string;
  /** Total size in bytes */
  total_bytes: number;
  /** Used space in bytes */
  used_bytes: number;
  /** Available space in bytes */
  available_bytes: number;
  /** Disk usage percentage (0-100) */
  usage_percent: number;
}

export interface NetworkInterface {
  /** Interface name (eth0, ens3, etc.) */
  name: string;
  /** Bytes received */
  rx_bytes: number;
  /** Bytes transmitted */
  tx_bytes: number;
  /** Packets received */
  rx_packets: number;
  /** Packets transmitted */
  tx_packets: number;
  /** Receive errors */
  rx_errors: number;
  /** Transmit errors */
  tx_errors: number;
}

export interface UptimeInfo {
  /** System uptime in seconds */
  uptime_seconds: number;
  /** Human-readable uptime */
  uptime_formatted: string;
  /** System boot time (ISO string) */
  boot_time: string;
}

export interface VpsHealthMetrics {
  /** Collection timestamp */
  timestamp: string;
  /** Hostname */
  hostname: string;
  /** CPU information */
  cpu: CpuInfo;
  /** Memory information */
  memory: MemoryInfo;
  /** Disk information (primary disks) */
  disks: DiskInfo[];
  /** Network interfaces */
  network: NetworkInterface[];
  /** System uptime */
  uptime: UptimeInfo;
  /** Overall health status */
  status: 'healthy' | 'warning' | 'critical';
  /** Warning/critical conditions detected */
  alerts: string[];
}

// ============================================================================
// Thresholds for alerts
// ============================================================================

const THRESHOLDS = {
  cpu: {
    warning: 80,  // CPU usage above 80%
    critical: 95, // CPU usage above 95%
  },
  memory: {
    warning: 80,  // Memory usage above 80%
    critical: 95, // Memory usage above 95%
  },
  disk: {
    warning: 80,  // Disk usage above 80%
    critical: 90, // Disk usage above 90%
  },
  load: {
    // Load average per core
    warning: 0.8,  // Load per core above 0.8
    critical: 1.5, // Load per core above 1.5
  },
};

// ============================================================================
// Helper functions
// ============================================================================

/**
 * Format bytes to human-readable string
 */
export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }

  return `${value.toFixed(2)} ${units[unitIndex]}`;
}

/**
 * Format seconds to human-readable uptime string
 */
function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (parts.length === 0) parts.push(`${Math.floor(seconds)}s`);

  return parts.join(' ');
}

/**
 * Execute a command and return stdout
 */
async function execCommand(command: string): Promise<string> {
  try {
    const proc = Bun.spawn(['sh', '-c', command], {
      stdout: 'pipe',
      stderr: 'pipe',
    });

    const output = await new Response(proc.stdout).text();
    await proc.exited;

    return output.trim();
  } catch (error) {
    logger.debug({ command, error }, 'Command execution failed');
    return '';
  }
}

/**
 * Read a file and return its contents
 * Note: For procfs files, we skip the exists() check as it can cause
 * issues with subsequent reads in Bun. Just try to read directly.
 */
async function readFile(path: string): Promise<string> {
  try {
    // For procfs/sysfs paths, read directly without exists() check
    // as Bun has issues with exists() followed by text() on these special files
    if (path.startsWith('/host/') || path.startsWith('/proc') || path.startsWith('/sys')) {
      return await Bun.file(path).text();
    }
    // For regular files, check existence first
    const file = Bun.file(path);
    if (await file.exists()) {
      return await file.text();
    }
    return '';
  } catch (error) {
    logger.debug({ path, error }, 'File read failed');
    return '';
  }
}

// ============================================================================
// Metric collection functions
// ============================================================================

/**
 * Get CPU information
 */
async function getCpuInfo(): Promise<CpuInfo> {
  // Get number of cores
  const cpuinfo = await readFile(`${PROC_PATH}/cpuinfo`);
  const cores = (cpuinfo.match(/^processor/gm) || []).length || 1;

  // Get model name
  const modelMatch = cpuinfo.match(/model name\s*:\s*(.+)/);
  const model = modelMatch ? modelMatch[1].trim() : 'Unknown';

  // Get load average
  const loadavg = await readFile(`${PROC_PATH}/loadavg`);
  const loadParts = loadavg.split(' ');
  const load_average = {
    one_minute: parseFloat(loadParts[0]) || 0,
    five_minutes: parseFloat(loadParts[1]) || 0,
    fifteen_minutes: parseFloat(loadParts[2]) || 0,
  };

  // Get CPU usage from /proc/stat
  // We need to sample twice with a delay to calculate usage
  const stat1 = await readFile(`${PROC_PATH}/stat`);
  await new Promise(resolve => setTimeout(resolve, 100)); // 100ms sample
  const stat2 = await readFile(`${PROC_PATH}/stat`);

  let usage_percent = 0;

  try {
    const parseCpuLine = (line: string) => {
      const parts = line.split(/\s+/).slice(1).map(Number);
      const idle = parts[3] + (parts[4] || 0); // idle + iowait
      const total = parts.reduce((a, b) => a + b, 0);
      return { idle, total };
    };

    const cpu1 = parseCpuLine(stat1.split('\n')[0]);
    const cpu2 = parseCpuLine(stat2.split('\n')[0]);

    const idleDiff = cpu2.idle - cpu1.idle;
    const totalDiff = cpu2.total - cpu1.total;

    if (totalDiff > 0) {
      usage_percent = Math.round((1 - idleDiff / totalDiff) * 100 * 10) / 10;
    }
  } catch {
    // Fallback: estimate from load average
    usage_percent = Math.min(100, Math.round((load_average.one_minute / cores) * 100));
  }

  return {
    cores,
    model,
    usage_percent,
    load_average,
  };
}

/**
 * Get memory information
 */
async function getMemoryInfo(): Promise<MemoryInfo> {
  const meminfo = await readFile(`${PROC_PATH}/meminfo`);

  const getValue = (key: string): number => {
    const match = meminfo.match(new RegExp(`${key}:\\s+(\\d+)`));
    return match ? parseInt(match[1], 10) * 1024 : 0; // Convert from kB to bytes
  };

  const total = getValue('MemTotal');
  const free = getValue('MemFree');
  const available = getValue('MemAvailable') || free; // MemAvailable may not exist on older kernels
  const buffers = getValue('Buffers');
  const cached = getValue('Cached');

  // Used memory (excluding buffers/cache)
  const used = total - available;

  // Swap
  const swapTotal = getValue('SwapTotal');
  const swapFree = getValue('SwapFree');
  const swapUsed = swapTotal - swapFree;

  return {
    total_bytes: total,
    used_bytes: used,
    free_bytes: free,
    available_bytes: available,
    usage_percent: total > 0 ? Math.round((used / total) * 100 * 10) / 10 : 0,
    swap_total_bytes: swapTotal,
    swap_used_bytes: swapUsed,
    swap_usage_percent: swapTotal > 0 ? Math.round((swapUsed / swapTotal) * 100 * 10) / 10 : 0,
  };
}

/**
 * Get disk information
 * In Docker containers, we detect host disks by device name (/dev/sd*, /dev/nvme*)
 * and deduplicate by device to avoid counting the same disk multiple times.
 */
async function getDiskInfo(): Promise<DiskInfo[]> {
  const disks: DiskInfo[] = [];
  const seenDevices = new Set<string>();

  // Use df command for reliable disk info
  const dfOutput = await execCommand('df -B1 -T 2>/dev/null || df -k 2>/dev/null');

  if (!dfOutput) {
    return disks;
  }

  const lines = dfOutput.split('\n').slice(1); // Skip header

  for (const line of lines) {
    const parts = line.split(/\s+/);

    if (parts.length < 6) continue;

    const filesystem = parts[0];

    // Skip pseudo filesystems and loop devices
    if (
      filesystem.startsWith('tmpfs') ||
      filesystem.startsWith('devtmpfs') ||
      filesystem.startsWith('overlay') ||
      filesystem === 'none' ||
      filesystem.startsWith('/dev/loop') ||
      filesystem.startsWith('shm')
    ) {
      continue;
    }

    // Parse based on df format (with or without -T flag)
    let mountPoint: string;
    let fsType: string;
    let total: number;
    let used: number;
    let available: number;

    if (parts.length >= 7) {
      // df -B1 -T format: Filesystem Type Size Used Avail Use% Mounted
      fsType = parts[1];
      total = parseInt(parts[2], 10);
      used = parseInt(parts[3], 10);
      available = parseInt(parts[4], 10);
      mountPoint = parts[6];
    } else {
      // df -k format: Filesystem Size Used Avail Use% Mounted
      fsType = 'unknown';
      total = parseInt(parts[1], 10) * 1024; // Convert from kB
      used = parseInt(parts[2], 10) * 1024;
      available = parseInt(parts[3], 10) * 1024;
      mountPoint = parts[5];
    }

    // In containers: include real block devices (/dev/sd*, /dev/nvme*, /dev/vd*)
    // On bare metal: include standard mount points
    const isRealDevice = filesystem.match(/^\/dev\/(sd|nvme|vd|xvd|hd)/);
    const isRelevantMount =
      mountPoint === '/' ||
      mountPoint.startsWith('/home') ||
      mountPoint.startsWith('/var') ||
      mountPoint.startsWith('/opt') ||
      mountPoint.startsWith('/data');

    if (isRealDevice || isRelevantMount) {
      // Deduplicate by device name (same disk can appear multiple times via bind mounts)
      if (seenDevices.has(filesystem)) {
        continue;
      }
      seenDevices.add(filesystem);

      // For container bind mounts, show the device as mount point for clarity
      const displayMount = isRealDevice && !isRelevantMount ? filesystem : mountPoint;

      disks.push({
        mount_point: displayMount,
        filesystem: fsType,
        total_bytes: total,
        used_bytes: used,
        available_bytes: available,
        usage_percent: total > 0 ? Math.round((used / total) * 100 * 10) / 10 : 0,
      });
    }
  }

  return disks;
}

/**
 * Get network interface information
 */
async function getNetworkInfo(): Promise<NetworkInterface[]> {
  const interfaces: NetworkInterface[] = [];

  const netDev = await readFile(`${PROC_PATH}/net/dev`);
  const lines = netDev.split('\n').slice(2); // Skip headers

  for (const line of lines) {
    const match = line.match(/^\s*(\w+):\s*(\d+)\s+(\d+)\s+(\d+)\s+\d+\s+\d+\s+\d+\s+\d+\s+\d+\s+(\d+)\s+(\d+)\s+(\d+)/);

    if (match) {
      const name = match[1];

      // Skip loopback and virtual interfaces
      if (name === 'lo' || name.startsWith('veth') || name.startsWith('br-') || name.startsWith('docker')) {
        continue;
      }

      interfaces.push({
        name,
        rx_bytes: parseInt(match[2], 10),
        rx_packets: parseInt(match[3], 10),
        rx_errors: parseInt(match[4], 10),
        tx_bytes: parseInt(match[5], 10),
        tx_packets: parseInt(match[6], 10),
        tx_errors: parseInt(match[7], 10),
      });
    }
  }

  return interfaces;
}

/**
 * Get system uptime information
 */
async function getUptimeInfo(): Promise<UptimeInfo> {
  const uptime = await readFile(`${PROC_PATH}/uptime`);
  const seconds = parseFloat(uptime.split(' ')[0]) || 0;

  const bootTime = new Date(Date.now() - seconds * 1000);

  return {
    uptime_seconds: Math.floor(seconds),
    uptime_formatted: formatUptime(seconds),
    boot_time: bootTime.toISOString(),
  };
}

/**
 * Get hostname
 */
async function getHostname(): Promise<string> {
  // Try host's hostname first (mounted at /host/etc/hostname in Docker)
  const hostHostname = await readFile(`${ETC_PATH}/hostname`);
  if (hostHostname) {
    return hostHostname.trim();
  }

  // Fallback to container's hostname
  const containerHostname = await readFile('/etc/hostname');
  if (containerHostname) {
    return containerHostname.trim();
  }

  // Final fallback to command
  const hostnameCmd = await execCommand('hostname');
  return hostnameCmd || 'unknown';
}

// ============================================================================
// Main export
// ============================================================================

/**
 * Collect all VPS system health metrics
 */
export async function getVpsHealthMetrics(): Promise<VpsHealthMetrics> {
  const alerts: string[] = [];

  // Collect all metrics in parallel
  const [hostname, cpu, memory, disks, network, uptime] = await Promise.all([
    getHostname(),
    getCpuInfo(),
    getMemoryInfo(),
    getDiskInfo(),
    getNetworkInfo(),
    getUptimeInfo(),
  ]);

  // Check for alert conditions
  // CPU
  if (cpu.usage_percent >= THRESHOLDS.cpu.critical) {
    alerts.push(`Critical: CPU usage at ${cpu.usage_percent}%`);
  } else if (cpu.usage_percent >= THRESHOLDS.cpu.warning) {
    alerts.push(`Warning: CPU usage at ${cpu.usage_percent}%`);
  }

  // Load average (per core)
  const loadPerCore = cpu.load_average.one_minute / cpu.cores;
  if (loadPerCore >= THRESHOLDS.load.critical) {
    alerts.push(`Critical: Load average ${cpu.load_average.one_minute} (${loadPerCore.toFixed(2)} per core)`);
  } else if (loadPerCore >= THRESHOLDS.load.warning) {
    alerts.push(`Warning: Load average ${cpu.load_average.one_minute} (${loadPerCore.toFixed(2)} per core)`);
  }

  // Memory
  if (memory.usage_percent >= THRESHOLDS.memory.critical) {
    alerts.push(`Critical: Memory usage at ${memory.usage_percent}%`);
  } else if (memory.usage_percent >= THRESHOLDS.memory.warning) {
    alerts.push(`Warning: Memory usage at ${memory.usage_percent}%`);
  }

  // Disks
  for (const disk of disks) {
    if (disk.usage_percent >= THRESHOLDS.disk.critical) {
      alerts.push(`Critical: Disk ${disk.mount_point} at ${disk.usage_percent}%`);
    } else if (disk.usage_percent >= THRESHOLDS.disk.warning) {
      alerts.push(`Warning: Disk ${disk.mount_point} at ${disk.usage_percent}%`);
    }
  }

  // Determine overall status
  let status: 'healthy' | 'warning' | 'critical' = 'healthy';
  if (alerts.some(a => a.startsWith('Critical:'))) {
    status = 'critical';
  } else if (alerts.some(a => a.startsWith('Warning:'))) {
    status = 'warning';
  }

  return {
    timestamp: new Date().toISOString(),
    hostname,
    cpu,
    memory,
    disks,
    network,
    uptime,
    status,
    alerts,
  };
}

/**
 * Get a quick health summary (lighter weight)
 */
export async function getVpsHealthSummary(): Promise<{
  status: 'healthy' | 'warning' | 'critical';
  cpu_percent: number;
  memory_percent: number;
  disk_percent: number;
  load_average: number;
  uptime: string;
  alerts: string[];
}> {
  const metrics = await getVpsHealthMetrics();

  // Get max disk usage
  const maxDiskUsage = Math.max(...metrics.disks.map(d => d.usage_percent), 0);

  return {
    status: metrics.status,
    cpu_percent: metrics.cpu.usage_percent,
    memory_percent: metrics.memory.usage_percent,
    disk_percent: maxDiskUsage,
    load_average: metrics.cpu.load_average.one_minute,
    uptime: metrics.uptime.uptime_formatted,
    alerts: metrics.alerts,
  };
}

// Export for testing
export const systemMetrics = {
  getVpsHealthMetrics,
  getVpsHealthSummary,
  formatBytes,
};
