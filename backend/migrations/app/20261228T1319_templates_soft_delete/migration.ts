#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/6e79e3baf62e8e49b25bd888ec09c32b68b6e585eefe20f7dbf950de89fdd7a5/contract';
import endContract from '../../snapshots/6e79e3baf62e8e49b25bd888ec09c32b68b6e585eefe20f7dbf950de89fdd7a5/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e565d67e9a2ccf5e87afc4ad350f07a91f21001f9a73e1dc3d0c75dfc98a25c8/contract';
import startContract from '../../snapshots/e565d67e9a2ccf5e87afc4ad350f07a91f21001f9a73e1dc3d0c75dfc98a25c8/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'templates',
        column: col('deleted_at', 'timestamp(6)', {
          codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'templates',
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
