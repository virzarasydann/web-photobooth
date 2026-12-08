
export const MENU_SECTION_META = [
  { key: 'utama', label: 'Menu Utama' },
  { key: 'admin', label: 'Fitur Premium' },
  { key: 'superadmin', label: 'Super Admin' },
]

export function groupMenusBySection(menus) {
  if (!Array.isArray(menus) || menus.length === 0) return []
  return MENU_SECTION_META.map((sec) => ({
    ...sec,
    menus: menus.filter((m) => m.section === sec.key),
  })).filter((sec) => sec.menus.length > 0)
}

export function isMenuActive(menu, currentPath) {
  if (
    Array.isArray(menu?.activePaths) &&
    menu.activePaths.length > 0
  ) {
    return (
      menu.activePaths.includes(currentPath) ||
      menu.path === currentPath
    )
  }
  return menu?.path === currentPath
}
