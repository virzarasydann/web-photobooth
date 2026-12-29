import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { McpExecutionContext } from '@nestjs/mcp';
import { canUseTool, getMcpUser } from './mcp-access.js';

// Tool MCP memanggil service secara langsung, jadi @Roles() dan
// ValidationPipe milik controller REST tidak ikut berjalan. Hak akses dicek
// di `filter` McpModule, lalu dicek ulang di guard ini setiap tool dipanggil.
@Injectable()
export class McpToolAccessGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const mcp = McpExecutionContext.create(context);
    const user = getMcpUser(mcp.getRequest());
    if (!canUseTool(mcp.getName() ?? '', user)) {
      throw new ForbiddenException('Anda tidak memiliki akses ke tool ini');
    }
    return true;
  }
}
