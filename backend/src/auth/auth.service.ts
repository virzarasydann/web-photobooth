import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { comparePassword } from './utils/password.util.js';
import type { JwtPayload } from './strategies/jwt.strategy.js';

// Bentuk data user yang dikirim ke frontend (tanpa password).
export interface AuthUserResponse {
  id: string;
  name: string | null;
  email: string | null;
  role: string | null;
}

// Bentuk minimal hasil query user + relasi roles.
interface UserWithRole {
  id: string;
  name: string | null;
  email: string | null;
  roles: { name: string | null } | null;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(UsersService) private readonly usersService: UsersService,
    @Inject(JwtService) private readonly jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto) {
    // Tanpa idRole → UsersService otomatis memberi role default (member).
    // Cek email ganda (409) dan hash password juga sudah ada di UsersService.
    const user = await this.usersService.create({
      name: registerDto.name,
      email: registerDto.email,
      password: registerDto.password,
    });

    return { message: 'Registrasi berhasil, silakan login', user };
  }

  async login(loginDto: LoginDto) {
    const user = await this.usersService.findByEmailWithRole(loginDto.email);
    const isPasswordValid = user?.password
      ? await comparePassword(loginDto.password, user.password)
      : false;

    // Pesan sengaja dibuat sama supaya tidak ketahuan mana yang salah.
    if (!user || !isPasswordValid) {
      throw new UnauthorizedException('Email atau password salah');
    }
    if (user.isActive === false) {
      throw new ForbiddenException(
        'Akun Anda tidak aktif, silakan hubungi admin',
      );
    }
    if (!user.roles?.name) {
      throw new ForbiddenException(
        'Akun Anda belum memiliki role, silakan hubungi admin',
      );
    }

    const authUser = this.toAuthUser(user);
    return {
      access_token: this.createAccessToken(authUser),
      user: authUser,
    };
  }

  async getProfile(userId: string): Promise<AuthUserResponse> {
    const user = await this.usersService.findOneWithRole(userId);
    return this.toAuthUser(user);
  }

  private createAccessToken(user: AuthUserResponse): string {
    const payload: JwtPayload = { sub: user.id, role: user.role ?? '' };
    return this.jwtService.sign(payload);
  }

  private toAuthUser(user: UserWithRole): AuthUserResponse {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.roles?.name ?? null,
    };
  }
}
