declare module "node:fs" {
  export function readFileSync(ruta: URL): Uint8Array;
  export function mkdtempSync(prefijo: string): string;
  export function rmSync(
    ruta: string,
    opciones?: { recursive?: boolean; force?: boolean },
  ): void;
}

declare module "node:os" {
  export function tmpdir(): string;
}

declare module "node:path" {
  export function join(...segmentos: readonly string[]): string;
}
