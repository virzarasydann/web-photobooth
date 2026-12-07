import { SetMetadata } from '@nestjs/common';
import type { RoleName } from '../constants/roles.constant.js';

export const ROLES_KEY = 'roles';

// Contoh: @Roles(ROLE.SUPER_ADMIN) → hanya superadmin yang boleh lewat.
export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES_KEY, roles);
