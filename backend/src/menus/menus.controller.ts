import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ROLE } from '../auth/constants/roles.constant.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';
import { CreateMenuDto } from './dto/create-menu.dto.js';
import { SetMenuRolesDto } from './dto/set-menu-roles.dto.js';
import { UpdateMenuDto } from './dto/update-menu.dto.js';
import {
  MenusService,
  type ManagedMenuItem,
  type SidebarMenuItem,
} from './menus.service.js';

@Controller('menus')
export class MenusController {
  constructor(
    @Inject(MenusService) private readonly menusService: MenusService,
  ) {}

  // Didaftarkan sebelum rute :id supaya "me" tidak tertangkap ParseUUIDPipe.
  @Get('me')
  findMine(@CurrentUser() user: AuthUser): Promise<SidebarMenuItem[]> {
    return this.menusService.findMine(user);
  }

  @Get()
  @Roles(ROLE.SUPER_ADMIN)
  findAll(): Promise<ManagedMenuItem[]> {
    return this.menusService.findAll();
  }

  @Post()
  @Roles(ROLE.SUPER_ADMIN)
  create(@Body() createMenuDto: CreateMenuDto): Promise<ManagedMenuItem> {
    return this.menusService.create(createMenuDto);
  }

  @Patch(':id')
  @Roles(ROLE.SUPER_ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateMenuDto: UpdateMenuDto,
  ): Promise<ManagedMenuItem> {
    return this.menusService.update(id, updateMenuDto);
  }

  @Put(':id/roles')
  @Roles(ROLE.SUPER_ADMIN)
  setRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() setMenuRolesDto: SetMenuRolesDto,
  ): Promise<ManagedMenuItem> {
    return this.menusService.setRoles(id, setMenuRolesDto.roleIds);
  }

  @Delete(':id')
  @Roles(ROLE.SUPER_ADMIN)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<{ message: string }> {
    return this.menusService.remove(id);
  }
}
