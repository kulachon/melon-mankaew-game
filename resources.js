// The standalone build provides the same images and rig data inline.
export const imageURL = path => globalThis.MKML_ASSETS?.[path] ?? path;
export async function loadRig(path) {
  const embedded = globalThis.MKML_ASSETS?.[path];
  if (embedded) return embedded;
  const response = await fetch(path);
  if (!response.ok) throw new Error("Cannot load " + path);
  return response.json();
}
