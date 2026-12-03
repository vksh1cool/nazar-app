// @types/node is not installed (the app never runs in Node). tokens.test.ts reads index.css
// under vitest, so declare only the one function it uses.
declare module 'node:fs' {
  export function readFileSync(path: URL | string, encoding: 'utf8'): string;
}
