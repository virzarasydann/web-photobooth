export const ROLE = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  USER: 'User',
} as const;

export type RoleName = (typeof ROLE)[keyof typeof ROLE];

export const DEFAULT_ROLE: RoleName = ROLE.USER;

export const ASSIGNABLE_ROLES: RoleName[] = [ROLE.ADMIN, ROLE.USER];
