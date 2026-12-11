import 'dotenv/config';
import * as dns from 'node:dns';
import * as net from 'node:net';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.js';
import contractJson from './contract.json' with { type: 'json' };

const MIN_AUTO_SELECT_FAMILY_TIMEOUT_MS = 3000;

// Prevent Node 24 Happy Eyeballs 250 ms timeout from aborting cross-region Neon connections.
export function configurePostgresNetworkDefaults(): void {
  dns.setDefaultResultOrder('ipv4first');
  if (
    net.getDefaultAutoSelectFamilyAttemptTimeout() <
    MIN_AUTO_SELECT_FAMILY_TIMEOUT_MS
  ) {
    net.setDefaultAutoSelectFamilyAttemptTimeout(
      MIN_AUTO_SELECT_FAMILY_TIMEOUT_MS,
    );
  }
}

configurePostgresNetworkDefaults();

export const contract = contractFromJson<Contract>(contractJson);

export const db = postgres({
  contract,
  url: process.env['DATABASE_URL_NON_POOL']!,
});
