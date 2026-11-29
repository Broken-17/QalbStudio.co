/* ==========================================================================
   PRODUCT CATALOG, built automatically from the folders in /src/products/

   One folder = one product:
     src/products/qalb-classic-tee/
        info.js        <- name, price, sizes, category ... (copy src/products/_template/info.js)
        front.jpg      <- photos. Any names work; they are ordered automatically:
        back.jpg          cover/front/main  ->  back  ->  side/left/right  ->  model/worn  ->  detail/close
        side.jpg          -> anything else in number/alphabet order (1.jpg, 2.jpg ...)
        detail-1.jpg

   Add a product : create the folder, drop photos + info.js, rebuild.
   Remove one    : delete the folder.
   No code changes, ever. Folders starting with _ are ignored.
   ========================================================================== */

const infoFiles = import.meta.glob('../products/*/info.js', { eager: true, import: 'default' });
const files = import.meta.glob('../products/*/*.{jpg,jpeg,png,webp,avif,gif,JPG,JPEG,PNG,WEBP}', {
  eager: true,
  query: '?url',
  import: 'default',
});

const colorKey = (c) => String(c).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// colour name -> swatch colour (for the little dots). Unknown names fall back to grey.
const SWATCHES = {
  black: '#111111', white: '#f5f3ee', 'off-white': '#eee8da', cream: '#efe6d2', ivory: '#f2ead8', sand: '#cbb48f',
  beige: '#d3bf9d', brown: '#6b4a32', grey: '#8a8a8a', gray: '#8a8a8a', charcoal: '#3a3a3c', navy: '#1c2a4a',
  blue: '#2a4fb5', red: '#b3262a', maroon: '#6d1a24', green: '#2f6b45', olive: '#6b6b3a', khaki: '#b0a56c',
  pink: '#e7a1b4', purple: '#6b4a9c', yellow: '#e4c33d', orange: '#d9772b',
};
export const swatchColor = (c) => SWATCHES[colorKey(c)] || '#8a8a8a';

const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
const titleCase = (s) => s.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim();

// photo order + label, from the file name
const KINDS = [
  ['front', /^(cover|front|main|hero)/i, 'front'],
  ['back', /^back/i, 'back'],
  ['side', /^(side|left|right)/i, 'side'],
  ['model', /^(model|worn|wear|on-?model|lifestyle)/i, 'model'],
  ['detail', /^(detail|close|zoom|fabric|print|label)/i, 'detail'],
];
const kindOf = (file) => {
  const name = file.replace(/\.[^.]+$/, '');
  const i = KINDS.findIndex(([, re]) => re.test(name));
  return i === -1 ? { rank: 99, label: '' } : { rank: i, label: KINDS[i][2] };
};

const imagesBySlug = {};
Object.entries(files).forEach(([path, url]) => {
  const [, , slug, file] = path.split('/'); // ['..','products',slug,file]
  if (slug.startsWith('_')) return;
  (imagesBySlug[slug] ||= []).push({ file, url, ...kindOf(file) });
});

const defaults = {
  price: null,
  mrp: null,
  category: 'Collection',
  sizes: [],
  colors: [],
  description: '',
  details: [],
  tags: [],
  inStock: true,
  order: 999,
  sample: false,
  sizeChart: null,
  translations: {},
};

export const products = Object.keys(imagesBySlug)
  .map((slug) => {
    const info = infoFiles[`../products/${slug}/info.js`] || {};
    const colors = info.colors || [];
    const keys = colors.map(colorKey);
    // a photo named "white-front.jpg" belongs to the colour "White"; no colour prefix = shared by every colour
    const tagged = imagesBySlug[slug].map((f) => {
      const base = f.file.replace(/\.[^.]+$/, '');
      let ci = -1;
      let len = 0;
      keys.forEach((k, i) => {
        if (k && k.length > len && (base.toLowerCase().startsWith(`${k}-`) || base.toLowerCase().startsWith(`${k}_`))) { ci = i; len = k.length; }
      });
      return ci === -1 ? f : { ...f, ci, ...kindOf(base.slice(len + 1)) };
    });
    const order = (list) => [...list].sort((a, b) => a.rank - b.rank || natural(a.file, b.file));
    const pack = (list) => ({ images: list.map((i) => i.url), imageLabels: list.map((i) => i.label) });
    const shared = order(tagged.filter((f) => f.ci === undefined));
    const hasVariants = colors.length > 1 && tagged.some((f) => f.ci !== undefined);
    const variants = hasVariants
      ? colors.map((color, i) => {
          const own = order(tagged.filter((f) => f.ci === i));
          return { color, ...pack(own.length ? [...own, ...shared] : shared) };
        })
      : null;
    const main = variants ? variants[0] : pack(order(tagged));
    return {
      ...defaults,
      name: titleCase(slug),
      ...info,
      slug,
      ...main, // images, imageLabels (first colour's photos)
      variants, // null, or [{ color, images, imageLabels }] when photos are split by colour
    };
  })
  .sort((a, b) => a.order - b.order || natural(a.name, b.name));

export const categories = [...new Set(products.map((p) => p.category))];
export const allSizes = [...new Set(products.flatMap((p) => p.sizes))];
export const getProduct = (slug) => products.find((p) => p.slug === slug);

// photos for one colour of a product (falls back to the main photos)
export const colorImages = (product, color) => {
  const v = product.variants?.find((x) => x.color === color);
  return v && v.images.length ? v : { images: product.images, imageLabels: product.imageLabels };
};
