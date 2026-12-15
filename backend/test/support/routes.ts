import { INestApplication, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { IS_PUBLIC } from '../../src/auth/public.decorator';
import { ROLES } from '../../src/auth/roles.decorator';

export interface Route {
  readonly key: string;
  readonly method: string;
  readonly path: string;
  readonly isPublic: boolean;
  /** Roles from @Roles() on the handler or its controller; null when none. */
  readonly roles: readonly string[] | null;
}

/** Every HTTP route of the running app, read from controller metadata (needs DiscoveryModule). */
export function listRoutes(app: INestApplication): Route[] {
  const discovery = app.get(DiscoveryService);
  const scanner = app.get(MetadataScanner);
  const reflector = app.get(Reflector);
  const routes: Route[] = [];
  for (const wrapper of discovery.getControllers()) {
    const { instance, metatype } = wrapper;
    if (!instance || !metatype) continue;
    const base = String(Reflect.getMetadata(PATH_METADATA, metatype) ?? '');
    const proto = Object.getPrototypeOf(instance) as object;
    for (const name of scanner.getAllMethodNames(proto)) {
      const handler = (proto as Record<string, unknown>)[name] as (...args: unknown[]) => unknown;
      const sub = Reflect.getMetadata(PATH_METADATA, handler) as string | undefined;
      if (sub === undefined) continue;
      const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod];
      const path = ('/' + [base, sub].filter((p) => p && p !== '/').join('/')).replace(/\/+/g, '/');
      routes.push({
        key: `${method} ${path}`,
        method,
        path,
        isPublic: reflector.getAllAndOverride<boolean>(IS_PUBLIC, [handler, metatype]) === true,
        roles: reflector.getAllAndOverride<string[]>(ROLES, [handler, metatype]) ?? null,
      });
    }
  }
  return routes.sort((a, b) => a.key.localeCompare(b.key));
}
