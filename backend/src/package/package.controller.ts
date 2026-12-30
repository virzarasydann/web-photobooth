import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseUUIDPipe,
} from '@nestjs/common';
import { PackageService } from './package.service.js';
import { CreatePackageDto } from './dto/create-package.dto.js';
import { UpdatePackageDto } from './dto/update-package.dto.js';
import type { Package } from './package.service.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ROLE } from '../auth/constants/roles.constant.js';

@Controller('package')
export class PackageController {
  constructor(private readonly packageService: PackageService) {}

  @Post()
  @Roles(ROLE.SUPER_ADMIN)
  create(@Body() createPackageDto: CreatePackageDto): Promise<Package> {
    return this.packageService.create(createPackageDto);
  }

  @Public()
  @Get()
  findPublic(): Promise<{ message: string; data: Package[] }> {
    return this.packageService.findPublic();
  }

  @Get('manage')
  @Roles(ROLE.SUPER_ADMIN)
  findAll(): Promise<{ message: string; data: Package[] }> {
    return this.packageService.findAll();
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Package> {
    return this.packageService.findOne(id);
  }

  @Patch(':id')
  @Roles(ROLE.SUPER_ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updatePackageDto: UpdatePackageDto,
  ) {
    return this.packageService.update(id, updatePackageDto);
  }

  @Delete(':id')
  @Roles(ROLE.SUPER_ADMIN)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<{ message: string }> {
    return this.packageService.remove(id);
  }
}
