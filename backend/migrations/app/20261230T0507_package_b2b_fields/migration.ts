#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0a6c62cee4c74f3a3a252b550143efee2c0ecf90b9a4db2e1b905075c4ab9d56/contract';
import endContract from '../../snapshots/0a6c62cee4c74f3a3a252b550143efee2c0ecf90b9a4db2e1b905075c4ab9d56/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/be6f250dae8d8604e16016f5a6690ba932d952b09e82b520109e413ccedf3703/contract';
import startContract from '../../snapshots/be6f250dae8d8604e16016f5a6690ba932d952b09e82b520109e413ccedf3703/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'package',
        column: col('fitur', 'jsonb', {
          notNull: true,
          default: lit([]),
          codecRef: { codecId: 'pg/jsonb@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'package',
        column: col('ikon', 'character varying(30)', {
          notNull: true,
          default: lit('kamera'),
          codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 30 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'package',
        column: col('label', 'character varying(50)', {
          codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
