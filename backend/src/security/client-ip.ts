import { BlockList, isIP } from 'node:net';

export function normalizeIp(input?: string) {
  if (!input || input.length > 64 || input.includes('%')) return;
  const version = isIP(input);
  if (version === 4) return input;
  if (version !== 6) return;
  const canonical = new URL(`http://[${input}]`).hostname.slice(1, -1);
  const mapped = /^::ffff:([\da-f]{1,4}):([\da-f]{1,4})$/.exec(canonical);
  if (!mapped) return canonical;
  const high = parseInt(mapped[1], 16);
  const low = parseInt(mapped[2], 16);
  return [high >>> 8, high & 255, low >>> 8, low & 255].join('.');
}

export function networkKey(ip?: string, broad = false) {
  if (!ip) return 'unknown';
  if (isIP(ip) === 4)
    return broad ? ip.split('.').slice(0, 3).join('.') + '.0/24' : ip;
  const [head, tail] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups =
    tail === undefined
      ? left
      : [
          ...left,
          ...Array<string>(8 - left.length - right.length).fill('0'),
          ...right,
        ];
  if (broad) {
    const fourth = (parseInt(groups[3], 16) & 0xff00).toString(16);
    return [...groups.slice(0, 3), fourth].join(':') + '::/56';
  }
  return groups.slice(0, 4).join(':') + '::/64';
}

export function trustedProxy(cidrs: string) {
  const blockList = new BlockList();
  for (const entry of cidrs
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)) {
    const [literal, bits, extra] = entry.split('/');
    const address = normalizeIp(literal);
    const version = isIP(address ?? '');
    const max = version === 4 ? 32 : 128;
    const prefix = bits === undefined ? max : Number(bits);
    if (
      !address ||
      extra !== undefined ||
      (bits !== undefined && !/^\d+$/.test(bits)) ||
      !Number.isInteger(prefix) ||
      prefix < 1 ||
      prefix > max
    )
      throw new Error(
        'Invalid or missing configuration: SECURITY_TRUSTED_PROXIES',
      );
    blockList.addSubnet(address, prefix, version === 4 ? 'ipv4' : 'ipv6');
  }
  return (literal?: string) => {
    const address = normalizeIp(literal);
    return (
      !!address &&
      blockList.check(address, isIP(address) === 4 ? 'ipv4' : 'ipv6')
    );
  };
}
