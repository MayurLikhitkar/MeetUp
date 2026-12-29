import { isIP } from 'node:net';

import type { Socket } from 'socket.io';

import { env } from '../config/env.config.js';

export function getHandshakeIp(
    handshake: Socket['handshake']
): string {
    const remoteAddress = handshake.address;

    if (
        env.NODE_ENV !== 'production' ||
        env.TRUST_PROXY_HOPS === 0
    ) {
        return remoteAddress;
    }

    const forwardedHeader = handshake.headers['x-forwarded-for'];

    if (!forwardedHeader) {
        return remoteAddress;
    }

    const forwardedIps = (
        Array.isArray(forwardedHeader)
            ? forwardedHeader.join(',')
            : forwardedHeader
    )
        .split(',')
        .map((ip) => ip.trim())
        .filter((ip) => isIP(ip) !== 0);

    const chain = [...forwardedIps, remoteAddress];

    const clientIndex = Math.max(
        0,
        chain.length - env.TRUST_PROXY_HOPS - 1
    );

    return chain[clientIndex] ?? remoteAddress;
}