export async function fileToDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(file);
	});
}

export async function getImageDimensions(
	dataUrl: string
): Promise<{ width: number; height: number }> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
		img.onerror = () => reject(new Error('Failed to load image'));
		img.src = dataUrl;
	});
}

// Downscales an image file to at most `maxSize` on its longer side, returning
// a JPEG data URL. Used for token portraits so localStorage doesn't balloon
// when users drop in 4K photos.
export async function fileToDownscaledDataUrl(
	file: File,
	maxSize = 256,
	quality = 0.85
): Promise<string> {
	const sourceUrl = await fileToDataUrl(file);
	const { width, height } = await getImageDimensions(sourceUrl);
	const longest = Math.max(width, height);
	// Small enough already — just return the original.
	if (longest <= maxSize) return sourceUrl;
	const scale = maxSize / longest;
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(width * scale);
	canvas.height = Math.round(height * scale);
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Не удалось получить контекст canvas');
	const img = new Image();
	img.src = sourceUrl;
	await new Promise<void>((resolve, reject) => {
		img.onload = () => resolve();
		img.onerror = () => reject(new Error('Не удалось декодировать картинку'));
	});
	ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
	return canvas.toDataURL('image/jpeg', quality);
}
