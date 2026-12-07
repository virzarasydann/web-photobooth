import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RolesService } from '../roles/roles.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { hashPassword } from '../auth/utils/password.util.js';
import { omitPassword } from './utils/omit-password.util.js';
import {
  ASSIGNABLE_ROLES,
  DEFAULT_ROLE,
  type RoleName,
} from '../auth/constants/roles.constant.js';

@Injectable()
export class UsersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RolesService) private readonly rolesService: RolesService,
  ) {}

  async create(createUserDto: CreateUserDto) {
    await this.ensureEmailAvailable(createUserDto.email);

    const user = await this.prisma.db.orm.public.Users.create({
      name: createUserDto.name,
      email: createUserDto.email,
      password: await hashPassword(createUserDto.password),
      idRole: await this.resolveRoleId(createUserDto.idRole),
      isActive: createUserDto.isActive ?? true,
    });

    return omitPassword(user);
  }

  async findAll() {
    const users = await this.prisma.db.orm.public.Users.all();
    return users.map((user) => omitPassword(user));
  }

  async findOne(id: string) {
    const user = await this.prisma.db.orm.public.Users.whereUnique({
      id,
    }).first();

    if (!user) {
      throw new NotFoundException(`User ${id} tidak ditemukan`);
    }

    return omitPassword(user);
  }

  // Hanya untuk proses login: hasilnya MASIH berisi password (hash)
  // supaya bisa dicocokkan. Jangan dikirim langsung ke response.
  async findByEmailWithRole(email: string) {
    return this.prisma.db.orm.public.Users.where({ email })
      .include('roles')
      .first();
  }

  // Data user beserta role-nya, dipakai /auth/me.
  async findOneWithRole(id: string) {
    const user = await this.prisma.db.orm.public.Users.where({ id })
      .include('roles')
      .first();

    if (!user) {
      throw new NotFoundException(`User ${id} tidak ditemukan`);
    }

    return user;
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    await this.findOne(id);

    if (updateUserDto.email) {
      await this.ensureEmailAvailable(updateUserDto.email, id);
    }

    // Dipakai superadmin untuk menaikkan member menjadi admin
    if (updateUserDto.idRole) {
      updateUserDto.idRole = await this.resolveRoleId(updateUserDto.idRole);
    }

    // Kalau password ikut di-update, hash ulang password barunya
    if (updateUserDto.password) {
      updateUserDto.password = await hashPassword(updateUserDto.password);
    }

    const updated = await this.prisma.db.orm.public.Users.where({ id }).update(
      updateUserDto,
    );

    if (!updated) {
      throw new NotFoundException(`User ${id} tidak ditemukan`);
    }

    return omitPassword(updated);
  }

  async remove(id: string) {
    const deleted = await this.prisma.db.orm.public.Users.where({
      id,
    }).delete();

    if (!deleted) {
      throw new NotFoundException(`User ${id} tidak ditemukan`);
    }

    return { message: `User berhasil dihapus` };
  }

  // Tolak dengan 409 kalau email sudah dipakai user lain.
  private async ensureEmailAvailable(email: string, exceptUserId?: string) {
    const existingUser = await this.prisma.db.orm.public.Users.where({
      email,
    }).first();

    if (existingUser && existingUser.id !== exceptUserId) {
      throw new ConflictException('Email sudah terdaftar');
    }
  }

  // Tanpa idRole → role default (member).
  // Dengan idRole → role harus ada dan hanya boleh Admin atau User.
  private async resolveRoleId(idRole?: string): Promise<string> {
    if (!idRole) {
      const defaultRole = await this.rolesService.findByName(DEFAULT_ROLE);
      if (!defaultRole) {
        throw new InternalServerErrorException(
          `Role default "${DEFAULT_ROLE}" belum ada di tabel roles`,
        );
      }
      return defaultRole.id;
    }

    const role = await this.rolesService.findOne(idRole);
    if (!ASSIGNABLE_ROLES.includes(role.name as RoleName)) {
      throw new BadRequestException(
        `Role hanya boleh ${ASSIGNABLE_ROLES.join(' atau ')}`,
      );
    }
    return role.id;
  }
}
