import * as dns from 'node:dns';
import * as net from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';

const observedAtPoolInit: {
  resultOrder?: string;
  attemptTimeout?: number;
} = {};

vi.mock('@prisma/orm-postgres/runtime', () => ({
  default: vi.fn(() => {
    observedAtPoolInit.resultOrder = dns.getDefaultResultOrder();
    observedAtPoolInit.attemptTimeout =
      net.getDefaultAutoSelectFamilyAttemptTimeout();
    return { close: vi.fn() };
  }),
}));

const originalResultOrder = dns.getDefaultResultOrder();
const originalAttemptTimeout = net.getDefaultAutoSelectFamilyAttemptTimeout();

const { configurePostgresNetworkDefaults } = await import('./db.js');

afterEach(() => {
  dns.setDefaultResultOrder(originalResultOrder);
  net.setDefaultAutoSelectFamilyAttemptTimeout(originalAttemptTimeout);
});

describe('configurePostgresNetworkDefaults', () => {
  it('configures ipv4first and at least 3000 ms Happy Eyeballs timeout before creating the pool', () => {
    expect(observedAtPoolInit.resultOrder).toBe('ipv4first');
    expect(observedAtPoolInit.attemptTimeout).toBeGreaterThanOrEqual(3000);
  });

  it('raises the default 250 ms timeout to 3000 ms', () => {
    dns.setDefaultResultOrder('verbatim');
    net.setDefaultAutoSelectFamilyAttemptTimeout(250);

    configurePostgresNetworkDefaults();

    expect(dns.getDefaultResultOrder()).toBe('ipv4first');
    expect(net.getDefaultAutoSelectFamilyAttemptTimeout()).toBe(3000);
  });

  it('preserves a higher timeout when already configured', () => {
    net.setDefaultAutoSelectFamilyAttemptTimeout(5000);

    configurePostgresNetworkDefaults();

    expect(net.getDefaultAutoSelectFamilyAttemptTimeout()).toBe(5000);
  });
});
