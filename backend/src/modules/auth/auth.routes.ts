import { Router } from 'express';
import {
  authenticate,
  createLoginRateLimiter,
  type LoginRateLimitOptions,
  noStore,
  validateRequest,
} from '../../middleware/index.js';
import { loginHandler, logoutHandler, meHandler } from './auth.controller.js';
import { loginBodySchema } from './auth.validators.js';

export interface AuthRouterOptions {
  loginRateLimit?: LoginRateLimitOptions;
}

export function createAuthRouter(options: AuthRouterOptions = {}): Router {
  const router = Router();
  const loginRateLimiter = createLoginRateLimiter(options.loginRateLimit);

  router.post('/login', loginRateLimiter, validateRequest({ body: loginBodySchema }), loginHandler);
  router.get('/me', noStore, authenticate, meHandler);
  router.post('/logout', logoutHandler);

  return router;
}

const authRouter = createAuthRouter();

export { authRouter };
