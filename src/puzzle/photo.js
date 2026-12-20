// Photo loading with extension fallbacks, a drawn placeholder, and cover-crop UV maths.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();

function tryLoad(url) {
  return new Promise((resolve) => {
    try {
      loader.load(url, (tex) => resolve(tex), undefined, () => resolve(null));
    } catch (e) {
      resolve(null);
    }
  });
}

function setupTexture(tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  // Mirrored past its edges, so the pieces beyond the screen carry the photo on without a seam
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.MirroredRepeatWrapping;
  return tex;
}

/**
 * Tries `${folder}${baseName}.${ext}` for each extension in order.
 * Resolves { texture, width, height, isPlaceholder, url }. Never throws.
 * With placeholder: false it resolves null when no file loads, instead of drawing a placeholder.
 */
export async function loadPhoto({
  folder = '',
  baseName = 'background',
  extensions = ['jpg', 'jpeg', 'png', 'webp'],
  placeholderLabel = '',
  hue = 18,
  placeholder = true,
} = {}) {
  try {
    const base = folder && !folder.endsWith('/') ? `${folder}/` : folder || '';
    const exts = Array.isArray(extensions) && extensions.length ? extensions : ['jpg', 'jpeg', 'png', 'webp'];
    for (const ext of exts) {
      const url = `${base}${baseName}.${String(ext).replace(/^\./, '')}`;
      const tex = await tryLoad(url);
      const img = tex && tex.image;
      if (img) {
        const width = img.naturalWidth || img.videoWidth || img.width || 0;
        const height = img.naturalHeight || img.videoHeight || img.height || 0;
        if (width > 0 && height > 0) {
          setupTexture(tex);
          tex.needsUpdate = true;
          return { texture: tex, width, height, isPlaceholder: false, url };
        }
      }
      if (tex) tex.dispose();
    }
  } catch (e) {
    // fall through to the placeholder
  }
  return placeholder ? placeholderPhoto({ label: placeholderLabel, hue }) : null;
}

/** The drawn placeholder (see makePlaceholderCanvas) as a photo: { texture, width, height, isPlaceholder, url }. */
export function placeholderPhoto({ label = '', hue = 18 } = {}) {
  try {
    const canvas = makePlaceholderCanvas({ label, hue });
    const tex = setupTexture(new THREE.CanvasTexture(canvas));
    tex.needsUpdate = true;
    return { texture: tex, width: canvas.width, height: canvas.height, isPlaceholder: true, url: null };
  } catch (e) {
    const tex = new THREE.DataTexture(new Uint8Array([28, 28, 34, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return { texture: tex, width: 1, height: 1, isPlaceholder: true, url: null };
  }
}

const SKY_FADE_END = '1.3'; // v (photo heights) at which the area above the photo is all top-edge blur
const SKY_BLUR_LOD = '6.0'; // mip level sampled for that blur

// The mip level for a blurred sample: the coarser of the level the GPU would pick (log2 of texels per
// pixel, isotropic) and the level where one texel spans `blur` of the photo's width. Tied to the photo,
// the blur looks the same on every screen and at every photo size. Naming the level also skips
// anisotropic filtering, which adds nothing to a blur and costs most on surfaces seen edge-on, like
// the piece sides.
const BLUR_LOD = `
#ifdef USE_MAP
float blurLod( vec2 uv, float blur ) {
  vec2 size = vec2( textureSize( map, 0 ) );
  vec2 dx = dFdx( uv * size );
  vec2 dy = dFdy( uv * size );
  float screen = 0.5 * log2( max( max( dot( dx, dx ), dot( dy, dy ) ), 1e-8 ) );
  return max( screen, log2( size.x * blur ) );
}
#endif
`;

/**
 * Carries the photo on past its edges, for the pieces beyond the screen. The texture mirrors itself
 * past every edge (see setupTexture); above the top edge the mirror image fades into a blur of the
 * top edge, so a sky carries on instead of the scene coming back upside down further out.
 * blur > 0 also softens the whole photo, dropping detail finer than that fraction of its width: soft
 * colour on the piece sides, a blurred floor.
 */
export function extendPastEdges(material, { blur = 0 } = {}) {
  const b = Math.min(1, Math.max(0, Number(blur) || 0));
  const blurred = b > 0;
  const literal = b.toPrecision(4); // a GLSL float literal for any b in (0, 1], e.g. 0.006250
  const sample = blurred ? `textureLod( map, vMapUv, blurLod( vMapUv, ${literal} ) )` : 'texture2D( map, vMapUv )';
  material.onBeforeCompile = (shader) => {
    const fragment = blurred ? shader.fragmentShader.replace('void main() {', `${BLUR_LOD}void main() {`) : shader.fragmentShader;
    shader.fragmentShader = fragment.replace(
      '#include <map_fragment>',
      THREE.ShaderChunk.map_fragment.replace(
        'vec4 sampledDiffuseColor = texture2D( map, vMapUv );',
        `vec4 sampledDiffuseColor = ${sample};
        if ( vMapUv.y > 1.0 ) {
          vec4 topEdge = textureLod( map, vec2( vMapUv.x, 1.0 ), ${SKY_BLUR_LOD} );
          sampledDiffuseColor = mix( sampledDiffuseColor, topEdge, smoothstep( 1.0, ${SKY_FADE_END}, vMapUv.y ) );
        }`
      )
    );
  };
  // three.js caches programs by the patch's source text, which is the same for every blur: key it apart
  material.customProgramCacheKey = () => `extendPastEdges:${literal}`;
  return material;
}

/** CSS `background-size: cover`, centred. Aspects are width / height. */
export function coverUvRect(imageAspect, targetAspect) {
  const ia = Number.isFinite(imageAspect) && imageAspect > 0 ? imageAspect : 1;
  const ta = Number.isFinite(targetAspect) && targetAspect > 0 ? targetAspect : 1;
  if (ia > ta) {
    const w = ta / ia; // image is wider: crop left and right
    const u0 = (1 - w) / 2;
    return { u0, v0: 0, u1: u0 + w, v1: 1 };
  }
  const h = ia / ta; // image is taller: crop top and bottom
  const v0 = (1 - h) / 2;
  return { u0: 0, v0, u1: 1, v1: v0 + h };
}

/**
 * Photo UV of a world point on a puzzle of width x height centred on the origin, through a cover
 * crop (coverUvRect). Points past the puzzle get UVs outside the crop, which the wrapping carries on.
 */
export function photoUv(wx, wy, width, height, uvRect) {
  const { u0 = 0, v0 = 0, u1 = 1, v1 = 1 } = uvRect || {};
  return [u0 + ((wx + width / 2) / width) * (u1 - u0), v0 + ((wy + height / 2) / height) * (v1 - v0)];
}

/** Returns the average colour along the visible top edge of an image. */
export function samplePhotoTopColor(image, targetAspect) {
  const width = image?.naturalWidth || image?.videoWidth || image?.width || 0;
  const height = image?.naturalHeight || image?.videoHeight || image?.height || 0;
  if (!(width > 0) || !(height > 0)) return null;

  try {
    const { u0, v1, u1 } = coverUvRect(width / height, targetAspect);
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 4;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;

    const sx = u0 * width;
    const sy = (1 - v1) * height;
    const sw = (u1 - u0) * width;
    const sh = Math.min(4, height - sy);
    context.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const total = canvas.width * canvas.height;
    const rgb = [0, 0, 0].map((_, channel) => {
      let sum = 0;
      for (let i = channel; i < pixels.length; i += 4) sum += pixels[i];
      return Math.round(sum / total).toString(16).padStart(2, '0');
    });
    return `#${rgb.join('')}`;
  } catch (error) {
    console.warn('[portfolio] Could not sample the photo edge for the page background', error);
    return null;
  }
}

/** Flat-colour landscape placeholder (sky bands, sun, mountains, water), tinted by `hue`. */
export function makePlaceholderCanvas({ width = 2400, height = 1500, label = '', hue = 18 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  const h0 = Number(hue) || 0;
  const hsl = (dh, s, l, a = 1) => `hsla(${(((h0 + dh) % 360) + 360) % 360}, ${s}%, ${l}%, ${a})`;
  const poly = (pts, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x * width, y * height) : g.moveTo(x * width, y * height)));
    g.closePath();
    g.fill();
  };

  // Sky: flat bands from deep night to warm horizon
  const bands = [
    [232, 42, 15], [236, 38, 21], [252, 32, 28], [292, 30, 36],
    [330, 42, 45], [354, 58, 55], [10, 74, 63], [20, 84, 70],
  ];
  const horizon = 0.66;
  const bandH = (horizon * height) / bands.length;
  bands.forEach(([dh, s, l], i) => {
    g.fillStyle = hsl(dh, s, l);
    g.fillRect(0, Math.floor(i * bandH), width, Math.ceil(bandH) + 1);
  });
  g.fillStyle = hsl(20, 84, 70);
  g.fillRect(0, Math.floor(horizon * height) - 1, width, height);

  // Sun, partly behind the ridges
  g.fillStyle = hsl(26, 96, 85);
  g.beginPath();
  g.arc(width * 0.7, height * 0.6, height * 0.09, 0, Math.PI * 2);
  g.fill();

  // Far ridge
  poly([[0, 0.53], [0.07, 0.47], [0.15, 0.52], [0.24, 0.41], [0.33, 0.5], [0.43, 0.44], [0.52, 0.51],
    [0.62, 0.43], [0.71, 0.5], [0.8, 0.45], [0.9, 0.52], [1, 0.47], [1, 0.8], [0, 0.8]], hsl(250, 24, 33));
  // Middle ridge
  poly([[0, 0.62], [0.09, 0.56], [0.18, 0.61], [0.29, 0.53], [0.4, 0.62], [0.5, 0.57], [0.61, 0.63],
    [0.72, 0.56], [0.83, 0.62], [0.92, 0.58], [1, 0.62], [1, 0.82], [0, 0.82]], hsl(248, 30, 22));

  // Water with sun reflections
  g.fillStyle = hsl(222, 40, 19);
  g.fillRect(0, height * 0.78, width, height * 0.22);
  g.fillStyle = hsl(26, 96, 85, 0.85);
  [[0.83, 0.16], [0.865, 0.11], [0.9, 0.07], [0.935, 0.04]].forEach(([y, w]) => {
    g.fillRect(width * (0.7 - w / 2), height * y, width * w, Math.max(2, height * 0.006));
  });

  // Near shores
  poly([[0, 0.7], [0.08, 0.68], [0.17, 0.72], [0.26, 0.76], [0.33, 0.8], [0.3, 0.84], [0, 0.86]], hsl(170, 32, 12));
  poly([[1, 0.71], [0.93, 0.7], [0.86, 0.74], [0.81, 0.79], [0.85, 0.83], [1, 0.84]], hsl(168, 30, 10));

  if (label) {
    g.fillStyle = 'rgba(255, 255, 255, 0.72)';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // Two short lines inside the middle quarter and above 80% of the height, so the note stays
    // visible on a phone crop and on an ultrawide one
    const str = String(label);
    const cut = str.indexOf(': ');
    const lines = cut > 0 ? [str.slice(0, cut + 1), str.slice(cut + 2)] : [str];
    let size = Math.round(height * 0.02);
    g.font = `500 ${size}px "Inter", system-ui, sans-serif`;
    const maxW = width * 0.24;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    if (widest > maxW) {
      size = Math.max(10, Math.floor((size * maxW) / widest));
      g.font = `500 ${size}px "Inter", system-ui, sans-serif`;
    }
    const lh = size * 1.35;
    const y0 = height * 0.8 - (lines.length - 1) * lh;
    lines.forEach((l, i) => g.fillText(l, width / 2, y0 + i * lh));
  }
  return canvas;
}
