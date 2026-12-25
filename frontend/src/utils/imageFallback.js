const defaultMovieImage = '/images/image-fallback.svg';

/** Only allow normal web URLs and same-origin image paths from movie data. */
export function sanitizeMovieImageUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return defaultMovieImage;
  const value = rawUrl.trim();
  if (!value) return defaultMovieImage;

  if (value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')) {
    return value;
  }

  try {
    const parsed = new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : defaultMovieImage;
  } catch {
    return defaultMovieImage;
  }
}

/** Show a branded text placeholder if a movie image cannot be loaded. */
export function handleMovieImageError(event) {
  const image = event.currentTarget;
  if (image.dataset.fallbackApplied) return;

  image.dataset.fallbackApplied = 'true';
  image.alt = 'Không thể tải hình ảnh';
  image.src = defaultMovieImage;
}
