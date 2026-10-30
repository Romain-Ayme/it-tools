import { describe, expect, it } from 'vitest';
import baseline from '../../docs/superpowers/baselines/pre-nuxt-routes.json';
import { tools } from './index';
import { buildToolRedirectRoutes, buildToolRoutes, listRegisteredToolPaths } from './tools-routes';

describe('tools routes', () => {
  it('registered tool paths match baseline destinations', () => {
    const registered = ['/', '/about', ...listRegisteredToolPaths(tools)].sort();

    expect(registered).toEqual([...baseline.routes].sort());
  });

  it('builds a lazy tool-layout route per tool', () => {
    const routes = buildToolRoutes(tools);

    expect(routes).toHaveLength(tools.length);
    expect(routes.every((route) => route.meta?.isTool === true && route.meta.layout === 'tool')).toBe(true);
  });

  it('redirects every redirectFrom source to its tool path', () => {
    const toolPaths = new Set(tools.map(({ path }) => path));
    const redirects = buildToolRedirectRoutes(tools);

    expect(redirects.length).toBeGreaterThan(0);
    expect(redirects.every((route) => typeof route.redirect === 'string' && toolPaths.has(route.redirect))).toBe(true);
  });
});
