export default async function start() {
  const version = new URL(import.meta.url).search;
  const { default: initialize } = await import('./bindings.js' + version);
  const response = await fetch(new URL('./game.wasm.gzip' + version, import.meta.url));
  if (!response.ok) throw new Error(`Game download failed (HTTP ${response.status})`);
  const wasm = response.body.pipeThrough(new DecompressionStream('gzip'));
  return initialize({ module_or_path: new Response(wasm, { headers: { 'Content-Type': 'application/wasm' } }) });
}
