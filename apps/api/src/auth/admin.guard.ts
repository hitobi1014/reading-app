import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { LoginRequest } from './login.guard.js';

// LoginGuard 다음에 붙여서 쓴다
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    return context.switchToHttp().getRequest<LoginRequest>().user.role === 'ADMIN';
  }
}
