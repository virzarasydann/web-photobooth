import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateMenuDto } from './create-menu.dto.js';

// Code adalah identitas stabil menu dan tidak diubah lewat PATCH.
// Pemetaan role diubah lewat endpoint PUT /menus/:id/roles.
export class UpdateMenuDto extends PartialType(
  OmitType(CreateMenuDto, ['code', 'roleIds'] as const),
) {}
