const fallbackSvg = `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600">
    <rect width="400" height="600" fill="#131b2a"/>
    <rect x="1" y="1" width="398" height="598" rx="18" fill="none" stroke="#303d53" stroke-width="2"/>
    <g fill="none" stroke="#718096" stroke-linecap="round" stroke-linejoin="round" stroke-width="8">
      <rect x="150" y="212" width="100" height="78" rx="12"/>
      <path d="m177 233 44 18-44 18z" fill="#718096" stroke="none"/>
    </g>
    <text x="200" y="340" fill="#e2e8f0" font-family="Arial, sans-serif" font-size="22" text-anchor="middle">Không thể tải hình ảnh</text>
    <text x="200" y="374" fill="#94a3b8" font-family="Arial, sans-serif" font-size="17" text-anchor="middle">Vui lòng thử lại sau</text>
  </svg>
`;
const defaultMovieImage = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(fallbackSvg)}`;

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
