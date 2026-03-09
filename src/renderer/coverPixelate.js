function fillBlack(canvas) {
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000000";
  context.fillRect(0, 0, canvas.width, canvas.height);
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unable to load album image."));
    image.src = url;
  });
}

export function clearPixelatedCover(canvas) {
  if (!canvas) return;
  fillBlack(canvas);
}

export async function drawPixelatedCover(canvas, imageUrl) {
  if (!canvas) return;

  if (!imageUrl) {
    fillBlack(canvas);
    return;
  }

  try {
    const image = await loadImage(imageUrl);
    const sourceSize = Math.min(image.width, image.height);
    const sourceX = Math.floor((image.width - sourceSize) / 2);
    const sourceY = Math.floor((image.height - sourceSize) / 2);

    const tinyCanvas = document.createElement("canvas");
    tinyCanvas.width = 32;
    tinyCanvas.height = 32;
    const tinyContext = tinyCanvas.getContext("2d");
    if (!tinyContext) {
      fillBlack(canvas);
      return;
    }

    tinyContext.imageSmoothingEnabled = true;
    tinyContext.clearRect(0, 0, 32, 32);
    tinyContext.drawImage(
      image,
      sourceX,
      sourceY,
      sourceSize,
      sourceSize,
      0,
      0,
      32,
      32
    );

    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = false;
    context.drawImage(tinyCanvas, 0, 0, canvas.width, canvas.height);
  } catch {
    fillBlack(canvas);
  }
}
