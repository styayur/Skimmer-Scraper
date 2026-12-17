import { createHash } from 'node:crypto';

// Decode the screenshot, including postprocessing. Geometry and WebGL error
// counters alone cannot detect a black frame propagated by the bloom chain.
export async function checkFrame(page, jpeg, label) {
  const stats = await page.evaluate(async encoded => {
    const image = new Image();
    image.src = 'data:image/jpeg;base64,' + encoded;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 36;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let min = 255, max = 0, sum = 0;
    for (let i = 0; i < rgba.length; i += 4) {
      const luma = .2126 * rgba[i] + .7152 * rgba[i + 1] + .0722 * rgba[i + 2];
      min = Math.min(min, luma);
      max = Math.max(max, luma);
      sum += luma;
    }
    return { min, max, mean: sum / (canvas.width * canvas.height) };
  }, jpeg.toString('base64'));
  if (!(stats.mean > 2 && stats.max - stats.min > 5)) {
    throw Error('Empty or uniform flight frame ' + label + ' ' + JSON.stringify(stats));
  }
  return { label, ...stats, sha256: createHash('sha256').update(jpeg).digest('hex') };
}
