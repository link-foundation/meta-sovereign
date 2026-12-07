import { readAssignmentImageFixture } from './assignment-image-fixture.mjs';

export const captureAssignmentMonochrome = async (browser) => {
  const source = await readAssignmentImageFixture();
  const page = await browser.newPage();
  try {
    const bytes = await page.evaluate(async (data) => {
      const image = new globalThis.Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const width = 420;
      const height = 190;
      const stride = Math.ceil(width / 8);
      const canvas = new globalThis.OffscreenCanvas(width, height);
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      const { data: pixels } = context.getImageData(0, 0, width, height);
      const packed = new Uint8Array(stride * height);
      for (let row = 0; row < height; row++) {
        for (let column = 0; column < width; column++) {
          const pixel = 4 * (row * width + column);
          if (pixels[pixel] + pixels[pixel + 1] + pixels[pixel + 2] >= 480) {
            packed[row * stride + (column >> 3)] |= 0x80 >> (column & 7);
          }
        }
      }
      return [...packed];
    }, source.toString('base64'));
    return Buffer.from(bytes);
  } finally {
    await page.close();
  }
};
