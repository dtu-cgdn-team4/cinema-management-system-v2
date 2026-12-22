const defaultMovieImage = '/images/image-fallback.svg';

/** Show a branded text placeholder if a movie image cannot be loaded. */
export function handleMovieImageError(event) {
  const image = event.currentTarget;
  if (image.dataset.fallbackApplied) return;

  image.dataset.fallbackApplied = 'true';
  image.alt = 'Không thể tải hình ảnh';
  image.src = defaultMovieImage;
}
