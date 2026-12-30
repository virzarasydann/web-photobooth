#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/6e79e3baf62e8e49b25bd888ec09c32b68b6e585eefe20f7dbf950de89fdd7a5/contract';
import startContract from '../../snapshots/6e79e3baf62e8e49b25bd888ec09c32b68b6e585eefe20f7dbf950de89fdd7a5/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/be6f250dae8d8604e16016f5a6690ba932d952b09e82b520109e413ccedf3703/contract';
import endContract from '../../snapshots/be6f250dae8d8604e16016f5a6690ba932d952b09e82b520109e413ccedf3703/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'galleries',
        column: col('deleted_at', 'timestamp(6)', {
          codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'galleries',
        column: col('is_deleted', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
