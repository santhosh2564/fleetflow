import type { Request, Response } from 'express';
import { sendSuccess, UnauthorizedError } from '../../utils/index.js';
import { authService } from './auth.service.js';
import type { LoginInput } from './auth.validators.js';

export async function loginHandler(req: Request, res: Response): Promise<void> {
  const input = (req.validated?.body ?? req.body) as LoginInput;
  const result = await authService.login(input);

  sendSuccess(res, {
    statusCode: 200,
    message: 'Login successful.',
    data: result,
  });
}

export function meHandler(req: Request, res: Response): void {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
  }

  sendSuccess(res, {
    statusCode: 200,
    data: {
      user: {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
      },
    },
  });
}

export function logoutHandler(_req: Request, res: Response): void {
  sendSuccess(res, {
    statusCode: 200,
    message:
      'Signed out on the client. Stateless JWT access tokens are not revoked server-side and remain valid until expiry.',
    data: {
      serverRevoked: false,
    },
  });
}

export const authController = {
  loginHandler,
  meHandler,
  logoutHandler,
};
