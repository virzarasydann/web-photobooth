#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/e565d67e9a2ccf5e87afc4ad350f07a91f21001f9a73e1dc3d0c75dfc98a25c8/contract';
import endContract from '../../snapshots/e565d67e9a2ccf5e87afc4ad350f07a91f21001f9a73e1dc3d0c75dfc98a25c8/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createExtension({ schema: 'public', extension: 'pgcrypto' }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'status_data',
        members: ['AKTIF', 'NON_AKTIF'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'status_enum',
        members: ['Aktif', 'Tidak Aktif'],
      }),
      this.createTable({
        schema: 'public',
        table: 'galleries',
        columns: [
          col('created_at', 'timestamp(6)', {
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
          }),
          col('height', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`gen_random_uuid()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('id_templates', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('id_users', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('path', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('share_expires_at', 'timestamp(6)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
          }),
          col('share_token_hash', 'character varying(64)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 64 } },
          }),
          col('updated_at', 'timestamp(6)', {
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
          }),
          col('width', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'], { name: 'galleries_pkey' })],
      }),
      this.createTable({
        schema: 'public',
        table: 'histories_log_ai',
        columns: [
          col('created_at', 'timestamptz(6)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`gen_random_uuid()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('prompt', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('responses', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'], { name: 'histories_log_ai_pkey' })],
      }),
      this.createTable({
        schema: 'public',
        table: 'menus',
        columns: [
          col('active_paths', 'jsonb', {
            notNull: true,
            default: lit([]),
            codecRef: { codecId: 'pg/jsonb@1' },
          }),
          col('badge_text', 'character varying(20)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 20 } },
          }),
          col('badge_variant', 'character varying(20)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 20 } },
          }),
          col('code', 'character varying(50)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
          }),
          col('created_at', 'timestamp(6)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
          }),
          col('icon', 'character varying(50)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
          }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`gen_random_uuid()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('is_active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('label', 'character varying(50)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
          }),
          col('path', 'character varying(100)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
          }),
          col('section', 'character varying(20)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 20 } },
          }),
          col('sort_order', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('updated_at', 'timestamp(6)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
          }),
        ],
        constraints: [
          primaryKey(['id'], { name: 'menus_pkey' }),
          checkExpression(
            'menus_active_paths_check',
            sql`(jsonb_typeof(active_paths) = 'array'::text)`,
          ),
          checkExpression('menus_path_check', sql`((path)::text ~~ '/%'::text)`),
          checkExpression(
            'menus_section_check',
            sql`((section)::text = ANY ((ARRAY['utama'::character varying, 'admin'::character varying, 'superadmin'::character varying])::text[]))`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'package',
        columns: [
          col('catatan', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('harga', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`gen_random_uuid()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('name', 'character varying(100)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
          }),
          col('populer', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('satuan', 'character varying(50)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
          }),
          col('status', '"status_data"', {
            notNull: true,
            default: lit('AKTIF'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'status_data' } },
          }),
        ],
        constraints: [
          primaryKey(['id'], { name: 'package_pkey' }),
          checkExpression('package_harga_check', sql`(harga >= 0)`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'playing_with_neon',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('value', 'float4', { codecRef: { codecId: 'pg/float4@1' } }),
        ],
        constraints: [primaryKey(['id'], { name: 'playing_with_neon_pkey' })],
      }),
      this.createTable({
        schema: 'public',
        table: 'role_menus',
        columns: [
          col('id_menu', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id_role', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id_role', 'id_menu'], { name: 'role_menus_pkey' })],
      }),
      this.createTable({
        schema: 'public',
        table: 'roles',
        columns: [
          col('created_at', 'timestamp(6)', {
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
          }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`gen_random_uuid()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('name', 'character varying(20)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 20 } },
          }),
          col('status', '"status_enum"', {
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'status_enum' } },
          }),
          col('updated_at', 'timestamp(6)', {
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
          }),
        ],
        constraints: [primaryKey(['id'], { name: 'roles_pkey' })],
      }),
      this.createTable({
        schema: 'public',
        table: 'templates',
        columns: [
          col('access_level', 'character varying(20)', {
            notNull: true,
            default: lit('user'),
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 20 } },
          }),
          col('background_url', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamp(6)', {
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`gen_random_uuid()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('is_overlay', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'character varying(20)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 20 } },
          }),
          col('owner_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('slot', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('slot_configs', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('status', 'character varying(20)', {
            notNull: true,
            default: lit('draft'),
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 20 } },
          }),
          col('updated_at', 'timestamp(6)', {
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
          }),
        ],
        constraints: [
          primaryKey(['id'], { name: 'templates_pkey' }),
          checkExpression(
            'templates_access_user_check',
            sql`((access_level)::text = ANY ((ARRAY['guest'::character varying, 'user'::character varying])::text[]))`,
          ),
          checkExpression(
            'templates_status_check',
            sql`((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'disabled'::character varying])::text[]))`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'users',
        columns: [
          col('created_at', 'timestamp(6)', {
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
          }),
          col('email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`gen_random_uuid()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('id_role', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_active', 'bool', { codecRef: { codecId: 'pg/bool@1' } }),
          col('name', 'character varying(20)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 20 } },
          }),
          col('password', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamp(6)', {
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 6 } },
          }),
        ],
        constraints: [primaryKey(['id'], { name: 'users_pkey' })],
      }),
      this.addUnique({
        schema: 'public',
        table: 'menus',
        constraint: 'menus_code_key',
        columns: ['code'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'galleries',
        index: 'galleries_share_token_hash_idx',
        columns: ['share_token_hash'],
        extras: { where: sql`(share_token_hash IS NOT NULL)`, unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'histories_log_ai',
        index: 'idx_histories_log_ai_user_id',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'role_menus',
        index: 'role_menus_id_menu_idx',
        columns: ['id_menu'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'templates',
        index: 'templates_owner_id_idx',
        columns: ['owner_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'templates',
        index: 'templates_status_access_user_idx',
        columns: ['status', 'access_level'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'galleries',
        foreignKey: {
          name: 'galleries_id_templates_fkey',
          columns: ['id_templates'],
          references: { schema: 'public', table: 'templates', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'galleries',
        foreignKey: {
          name: 'galleries_id_users_fkey',
          columns: ['id_users'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'histories_log_ai',
        foreignKey: {
          name: 'histories_log_ai_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'role_menus',
        foreignKey: {
          name: 'role_menus_id_menu_fkey',
          columns: ['id_menu'],
          references: { schema: 'public', table: 'menus', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'role_menus',
        foreignKey: {
          name: 'role_menus_id_role_fkey',
          columns: ['id_role'],
          references: { schema: 'public', table: 'roles', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'templates',
        foreignKey: {
          name: 'templates_owner_id_fk',
          columns: ['owner_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'users',
        foreignKey: {
          name: 'users_id_role_fkey',
          columns: ['id_role'],
          references: { schema: 'public', table: 'roles', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
