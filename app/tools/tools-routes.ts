import type { RouteRecordRaw } from 'vue-router';
import type { Tool } from './tools.types';

type RoutableTool = Pick<Tool, 'path' | 'name' | 'component' | 'redirectFrom'>;

export function buildToolRoutes(tools: Tool[]): RouteRecordRaw[] {
  return tools.map(({ path, name, component, ...config }) => ({
    path,
    name,
    component,
    meta: { isTool: true, layout: 'tool', name, ...config },
  }));
}

export function buildToolRedirectRoutes(tools: Pick<RoutableTool, 'path' | 'redirectFrom'>[]): RouteRecordRaw[] {
  return tools.flatMap(
    ({ path, redirectFrom }) => redirectFrom?.map((redirectSource) => ({ path: redirectSource, redirect: path })) ?? [],
  );
}

/** Every URL the registry makes reachable: tool paths plus their `redirectFrom` sources (home/about excluded). */
export function listRegisteredToolPaths(tools: Pick<RoutableTool, 'path' | 'redirectFrom'>[]): string[] {
  return [
    ...new Set([...tools.map(({ path }) => path), ...tools.flatMap(({ redirectFrom }) => redirectFrom ?? [])]),
  ].sort();
}
