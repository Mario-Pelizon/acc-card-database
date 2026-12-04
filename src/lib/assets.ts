import inventory from '../../docs/assets-excluded.json';
const excluded = new Set(inventory.files.map(file => '/' + file));
/** Public source package does not redistribute game art without confirmed rights. */
export function bundledAsset(file: string | null | undefined): string | undefined {
  return file && !excluded.has(file) ? file : undefined;
}
