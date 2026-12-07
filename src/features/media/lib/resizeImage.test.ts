import { fitWithin, resizeImage, withExtension } from "./resizeImage";

describe("fitWithin", () => {
  it("scales the longest side down to the limit, keeping the aspect ratio", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it("never scales up and never returns a zero side", () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(10000, 2, 1600)).toEqual({ width: 1600, height: 1 });
  });
});

describe("withExtension", () => {
  it("swaps or adds the extension", () => {
    expect(withExtension("foto.jpeg", "webp")).toBe("foto.webp");
    expect(withExtension("foto", "png")).toBe("foto.png");
    expect(withExtension(".jpg", "webp")).toBe("imagen.webp");
  });
});

describe("resizeImage", () => {
  const drawImage = vi.fn();
  const close = vi.fn();
  let encodes: string[];

  function stubCanvas(webpSupported: boolean, context: unknown = { drawImage }) {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, callback, type) {
      encodes.push(`${type}@${this.width}x${this.height}`);
      callback(new Blob(["x"], { type: type === "image/webp" && webpSupported ? "image/webp" : "image/png" }));
    });
  }

  beforeEach(() => {
    encodes = [];
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 4000, height: 3000, close }))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    drawImage.mockClear();
    close.mockClear();
  });

  it("turns a 4000 px JPEG into a 1600 px WebP", async () => {
    stubCanvas(true);
    const result = await resizeImage(new File(["jpeg"], "portada.jpg", { type: "image/jpeg" }));
    expect(result).toMatchObject({ name: "portada.webp", type: "image/webp" });
    expect(encodes).toEqual(["image/webp@1600x1200"]);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1600, 1200);
    expect(close).toHaveBeenCalled();
  });

  it("falls back to PNG where WebP can't be encoded", async () => {
    stubCanvas(false);
    const result = await resizeImage(new File(["jpeg"], "portada.jpg", { type: "image/jpeg" }));
    expect(result).toMatchObject({ name: "portada.png", type: "image/png" });
    expect(encodes).toEqual(["image/webp@1600x1200", "image/png@1600x1200"]);
  });

  it("fails when there is no canvas or the encoder returns nothing, and still frees the bitmap", async () => {
    stubCanvas(true, null);
    await expect(resizeImage(new File(["x"], "a.jpg"))).rejects.toThrow("No 2D canvas");
    expect(close).toHaveBeenCalledTimes(1);

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => callback(null));
    await expect(resizeImage(new File(["x"], "a.jpg"))).rejects.toThrow("Canvas could not be encoded");
    expect(close).toHaveBeenCalledTimes(2);
  });
});
