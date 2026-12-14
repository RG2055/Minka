// Lightweight WebGL2 feature detection helper for Single-View 3D Candy Club.

export function checkWebGL2Support() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { antialias: true, powerPreference: 'default' });
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch {
    return false;
  }
}
