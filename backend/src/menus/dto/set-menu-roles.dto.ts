import { IsArray, IsUUID } from 'class-validator';

export class SetMenuRolesDto {
  @IsArray({ message: 'roleIds harus berupa array' })
  @IsUUID('4', {
    each: true,
    message: 'Setiap roleId harus berupa UUID yang valid',
  })
  roleIds!: string[];
}
