/**
 * Tên tệp: Trang danh sách quản lý phim (AdminMovieListPage.jsx)
 * Chức năng: Giao diện Task 3 (Sprint 1 - Mục 6.14.1.1), khớp thiết kế Figma 1524:3300 & 1308:13022:
 * - Bảng danh sách 10 cột: Poster, Tên phim, Thể loại, Thời lượng, Độ tuổi, Ngày khởi chiếu, Định dạng, Tổng suất chiếu, Trạng thái, Thao tác.
 * - 4 tab lọc trạng thái nhanh kèm số lượng động (Tất cả phim, Đang chiếu, Sắp chiếu, Ngừng chiếu).
 * - Tìm kiếm theo tên phim (debounce 300ms, phím tắt ⌘K), lọc thể loại từ API và lọc trạng thái.
 * - Xóa mềm qua hộp thoại xác nhận "Bạn có chắc chắn muốn ngừng chiếu bộ phim này?".
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import { formatDate } from '../../../utils/format';
import { handleMovieImageError } from '@/utils/imageFallback';
import {
  extractErrorMessage,
  fetchAdminGenres,
  fetchAdminMovies,
  softDeleteAdminMovie,
} from '../api/adminMovieApi';
import {
  AGE_RATING_META,
  MOVIE_STATUS,
  MOVIE_STATUS_META,
} from '../api/movieMetadata';
import MovieDetailModal from '../components/MovieDetailModal';
import SoftDeleteMovieModal from '../components/SoftDeleteMovieModal';

const STATUS_TABS = [
  { key: 'ALL', label: 'Tất cả phim' },
  { key: MOVIE_STATUS.DANG_CHIEU, label: 'Đang chiếu' },
  { key: MOVIE_STATUS.SAP_CHIEU, label: 'Sắp chiếu' },
  { key: MOVIE_STATUS.NGUNG_CHIEU, label: 'Ngừng chiếu' },
];

/**
 * Tính toán danh sách số trang cần hiển thị trên thanh phân trang (có dấu '...' rút gọn).
 * Ví dụ: [1, '...', 4, 5, 6, '...', 10] giúp giao diện gọn gàng khi số trang quá lớn.
 */
function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const result = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push('...');
    }
    result.push(sorted[i]);
  }
  return result;
}

export default function AdminMovieListPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const searchInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  const [keywordInput, setKeywordInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [selectedGenreId, setSelectedGenreId] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  const [genres, setGenres] = useState([]);
  const [movies, setMovies] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summaryCounts, setSummaryCounts] = useState({
    ALL: 0,
    [MOVIE_STATUS.DANG_CHIEU]: 0,
    [MOVIE_STATUS.SAP_CHIEU]: 0,
    [MOVIE_STATUS.NGUNG_CHIEU]: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [movieToDelete, setMovieToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [movieForDetail, setMovieForDetail] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = useCallback((type, title) => {
    setToastMessage({ type, title });
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  // Hiển thị thông báo khi quay về từ trang Thêm mới / Chỉnh sửa phim
  useEffect(() => {
    if (location.state?.toast?.title) {
      showToast(location.state.toast.type || 'success', location.state.toast.title);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate, showToast]);

  // Debounce từ khóa tìm kiếm để tránh gửi request liên tục mỗi lần gõ phím
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(keywordInput);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [keywordInput]);

  // Phím tắt Cmd/Ctrl + K để focus nhanh vào ô tìm kiếm phim
  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Tải danh sách thể loại từ Backend một lần khi mở trang
  useEffect(() => {
    let active = true;
    fetchAdminGenres()
      .then((list) => {
        if (active) setGenres(list);
      })
      .catch(() => {
        if (active) setGenres([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const requestIdRef = useRef(0);

  /**
   * Tải danh sách phim từ Backend dựa theo bộ lọc (từ khóa, thể loại, tab trạng thái) và số trang.
   * Cập nhật đồng thời bảng danh sách phim và số lượng thống kê trên 4 tab.
   */
  const loadMovies = useCallback(async () => {
    const currentRequestId = ++requestIdRef.current;
    setIsLoading(true);
    try {
      const response = await fetchAdminMovies({
        keyword: debouncedKeyword,
        genreId: selectedGenreId,
        status: selectedStatus,
        page,
        size: pageSize,
      });
      if (currentRequestId !== requestIdRef.current) return;
      setMovies(response.items);
      setTotalElements(response.totalElements);
      setTotalPages(response.totalPages);
      setSummaryCounts(response.summaryCounts);
      if (response.page !== page) {
        setPage(response.page);
      }
    } catch (err) {
      if (currentRequestId !== requestIdRef.current) return;
      const msg = await extractErrorMessage(err);
      showToast('error', msg);
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [debouncedKeyword, selectedGenreId, selectedStatus, page, pageSize, showToast]);

  useEffect(() => {
    loadMovies();
  }, [loadMovies]);

  /**
   * Xử lý xác nhận xóa mềm bộ phim: Gọi API DELETE, làm mới bảng phim và hiển thị thông báo thành công.
   */
  const handleConfirmSoftDelete = async (movieId) => {
    setIsDeleting(true);
    try {
      await softDeleteAdminMovie(movieId);
      const deletedMovie = movieToDelete;
      setMovieToDelete(null);
      await loadMovies();
      showToast(
        'success',
        `Đã ngừng phát hành "${deletedMovie?.title ?? 'bộ phim'}" (${deletedMovie?.code ?? ''})`,
      );
    } catch (err) {
      const msg = await extractErrorMessage(err);
      showToast('error', msg);
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Đặt lại toàn bộ bộ lọc tìm kiếm về mặc định và quay lại trang 1.
   */
  const handleResetFilters = () => {
    setKeywordInput('');
    setDebouncedKeyword('');
    setSelectedGenreId('ALL');
    setSelectedStatus('ALL');
    setPage(1);
  };

  const paginationItems = useMemo(
    () => getPaginationItems(page, totalPages),
    [page, totalPages],
  );

  const startItemIndex = totalElements === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItemIndex = Math.min(page * pageSize, totalElements);

  return (
    <AdminLayout
      activeNavKey="movies"
      breadcrumbs={[
        { label: 'Quản lý phim' },
        { label: 'Danh sách phim' },
      ]}
      onNotificationClick={() => showToast('info', 'Hiện chưa có thông báo hệ thống mới.')}
    >
      {/* Nội dung chính */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden px-6 py-5 lg:px-8">
          {/* Tiêu đề trang + nút Thêm mới phim */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quản lý phim</h1>
                <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                  {summaryCounts.ALL} phim
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Danh sách và quản lý trạng thái phát hành các bộ phim
              </p>
            </div>

            <div className="flex items-center gap-3">
              {toastMessage && (
                <div
                  role="status"
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-xs transition ${
                    toastMessage.type === 'success'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : toastMessage.type === 'error'
                        ? 'border-rose-300 bg-rose-50 text-rose-800'
                        : 'border-sky-300 bg-sky-50 text-sky-800'
                  }`}
                >
                  <span>{toastMessage.title}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => navigate('/admin/movies/new')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm mới phim</span>
              </button>
            </div>
          </div>

          {/* Thẻ bảng dữ liệu */}
          <section className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            {/* 4 Tab trạng thái */}
            <div className="flex shrink-0 flex-wrap items-center gap-6 border-b border-slate-200 px-6 pt-3">
              {STATUS_TABS.map((tab) => {
                const isSelected = selectedStatus === tab.key;
                const count = summaryCounts[tab.key] ?? 0;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setSelectedStatus(tab.key);
                      setPage(1);
                    }}
                    className={`relative flex items-center gap-2 pb-3 text-xs font-semibold transition ${
                      isSelected
                        ? 'border-b-2 border-[#E11D48] text-[#E11D48]'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                        isSelected
                          ? 'bg-rose-50 font-bold text-[#E11D48]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Thanh tìm kiếm & bộ lọc */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-3.5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={keywordInput}
                    onChange={(e) => {
                      setKeywordInput(e.target.value);
                      setPage(1);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        setDebouncedKeyword(keywordInput);
                        setPage(1);
                      }
                    }}
                    placeholder="Tìm kiếm theo tên phim..."
                    aria-label="Tìm kiếm theo tên phim"
                    className="w-64 rounded-lg border border-slate-200 bg-white py-2 pr-8 pl-9 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
                  />
                  {keywordInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setKeywordInput('');
                        setDebouncedKeyword('');
                        setPage(1);
                      }}
                      aria-label="Xóa từ khóa tìm kiếm"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600"
                    >
                      ×
                    </button>
                  )}
                </div>

                {/* Bộ lọc thể loại từ API */}
                <select
                  aria-label="Lọc theo thể loại"
                  value={selectedGenreId}
                  onChange={(e) => {
                    setSelectedGenreId(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#E11D48] focus:outline-none"
                >
                  <option value="ALL">Tất cả thể loại</option>
                  {genres.map((genre) => (
                    <option key={genre.id} value={String(genre.id)}>
                      {genre.name}
                    </option>
                  ))}
                </select>

                {/* Bộ lọc trạng thái */}
                <select
                  aria-label="Lọc theo trạng thái"
                  value={selectedStatus}
                  onChange={(e) => {
                    setSelectedStatus(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#E11D48] focus:outline-none"
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value={MOVIE_STATUS.DANG_CHIEU}>Đang chiếu</option>
                  <option value={MOVIE_STATUS.SAP_CHIEU}>Sắp chiếu</option>
                  <option value={MOVIE_STATUS.NGUNG_CHIEU}>Ngừng chiếu</option>
                </select>
              </div>

              {/* Làm mới */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadMovies}
                  disabled={isLoading}
                  title="Làm mới danh sách phim"
                  aria-label="Làm mới danh sách phim"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Bảng dữ liệu 10 cột — chỉ cuộn bên trong khung danh sách */}
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50">
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500">
                    <th className="py-3 pr-2 pl-6">Poster</th>
                    <th className="px-3 py-3">Tên phim</th>
                    <th className="px-3 py-3">Thể loại</th>
                    <th className="px-3 py-3">Thời lượng</th>
                    <th className="px-3 py-3">Độ tuổi</th>
                    <th className="px-3 py-3">Ngày khởi chiếu</th>
                    <th className="px-3 py-3">Định dạng</th>
                    <th className="px-3 py-3">Tổng suất chiếu</th>
                    <th className="px-3 py-3">Trạng thái</th>
                    <th className="py-3 pr-6 pl-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {isLoading ? (
                    Array.from({ length: pageSize }).map((_, index) => (
                      <tr key={`skeleton-${index}`} className="animate-pulse">
                        <td className="py-3.5 pr-2 pl-6">
                          <div className="h-14 w-10 rounded-md bg-slate-200" />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="h-4 w-44 rounded bg-slate-200" />
                          <div className="mt-1.5 h-3 w-20 rounded bg-slate-100" />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="h-3 w-24 rounded bg-slate-200" />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="h-3 w-16 rounded bg-slate-200" />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="h-5 w-10 rounded bg-slate-200" />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="h-3 w-20 rounded bg-slate-200" />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="h-3 w-12 rounded bg-slate-200" />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="h-3 w-8 rounded bg-slate-200" />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="h-5 w-20 rounded-full bg-slate-200" />
                        </td>
                        <td className="py-3.5 pr-6 pl-3 text-right">
                          <div className="inline-flex gap-2">
                            <div className="h-7 w-7 rounded bg-slate-200" />
                            <div className="h-7 w-7 rounded bg-slate-200" />
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : movies.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                          <Search className="h-5 w-5" />
                        </div>
                        <p className="mt-3 text-sm font-semibold text-slate-800">
                          Không tìm thấy phim phù hợp
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Thử từ khóa khác hoặc xóa bộ lọc đang chọn.
                        </p>
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                          <span>Xóa tìm kiếm</span>
                        </button>
                      </td>
                    </tr>
                  ) : (
                    movies.map((movie) => {
                      const statusMeta =
                        MOVIE_STATUS_META[movie.status] ?? MOVIE_STATUS_META.DANG_CHIEU;
                      const ageMeta = AGE_RATING_META[movie.ageRating] ?? {
                        label: movie.ageRating || '—',
                        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
                      };
                      const isStopped = movie.status === MOVIE_STATUS.NGUNG_CHIEU;

                      return (
                        <tr key={movie.id} className="group transition hover:bg-slate-50/80">
                          <td className="py-3.5 pr-2 pl-6">
                            <button
                              type="button"
                              onClick={() => setMovieForDetail(movie)}
                              title="Bấm để xem chi tiết phim"
                              className="block focus:outline-none"
                            >
                              {movie.posterUrl ? (
                                <img
                                  src={movie.posterUrl}
                                  alt={`Poster ${movie.title}`}
                                  onError={handleMovieImageError}
                                  className="h-14 w-10 rounded-md border border-slate-200 object-cover shadow-2xs transition group-hover:scale-105"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="flex h-14 w-10 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-slate-400">
                                  <Clapperboard className="h-4 w-4" />
                                </div>
                              )}
                            </button>
                          </td>

                          <td className="px-3 py-3.5">
                            <button
                              type="button"
                              onClick={() => setMovieForDetail(movie)}
                              className="text-left font-bold text-slate-900 transition group-hover:text-[#E11D48]"
                            >
                              {movie.title}
                            </button>
                            <p className="mt-0.5 text-[11px] text-slate-500">{movie.code}</p>
                          </td>

                          <td className="px-3 py-3.5 text-slate-600">
                            {movie.genres.length > 0 ? movie.genres.join(', ') : '—'}
                          </td>

                          <td className="px-3 py-3.5 font-medium text-slate-700">
                            {movie.duration} phút
                          </td>

                          <td className="px-3 py-3.5">
                            <span
                              className={`inline-flex items-center justify-center rounded border px-2 py-0.5 text-[11px] font-bold ${ageMeta.badgeClass}`}
                            >
                              {ageMeta.label}
                            </span>
                          </td>

                          <td className="px-3 py-3.5 font-medium text-slate-700">
                            {movie.releaseDate ? formatDate(movie.releaseDate) : '—'}
                          </td>

                          <td className="px-3 py-3.5 text-slate-600">
                            {movie.formats.join(', ')}
                          </td>

                          <td className="px-3 py-3.5 font-bold text-slate-900">
                            {movie.totalShowtimes}
                          </td>

                          <td className="px-3 py-3.5">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>

                          <td className="py-3.5 pr-6 pl-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => navigate(`/admin/movies/${movie.id}/edit`)}
                                title="Chỉnh sửa phim"
                                aria-label={`Chỉnh sửa phim ${movie.title}`}
                                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>

                              <button
                                type="button"
                                disabled={isStopped}
                                onClick={() => setMovieToDelete(movie)}
                                title={
                                  isStopped
                                    ? 'Phim đã ở trạng thái Ngừng chiếu'
                                    : 'Ngừng phát hành phim'
                                }
                                aria-label={`Ngừng phát hành phim ${movie.title}`}
                                className={`rounded-full p-1.5 transition ${
                                  isStopped
                                    ? 'cursor-not-allowed bg-slate-200 text-slate-500 opacity-75'
                                    : 'text-slate-500 hover:bg-rose-50 hover:text-[#E11D48]'
                                }`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Phân trang */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-white px-6 py-3.5 text-xs text-slate-600">
              <p>
                Hiển thị <span className="font-semibold text-slate-900">{startItemIndex}</span> -{' '}
                <span className="font-semibold text-slate-900">{endItemIndex}</span> trên tổng số{' '}
                <span className="font-semibold text-slate-900">{totalElements}</span> phim
              </p>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <span>Số dòng / trang</span>
                  <select
                    aria-label="Số dòng trên mỗi trang"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-[#E11D48] focus:outline-none"
                  >
                    <option value={6}>6</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Trang trước"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-50"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>

                  {paginationItems.map((item, idx) =>
                    item === '...' ? (
                      <span key={`ellipsis-${idx}`} className="px-1.5 text-slate-400">
                        ...
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setPage(item)}
                        className={`min-w-[28px] rounded-lg px-2 py-1 font-semibold transition ${
                          item === page
                            ? 'border border-rose-200 bg-rose-50 text-[#E11D48]'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {item}
                      </button>
                    ),
                  )}

                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Trang sau"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-50"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Lưu ý xóa mềm khớp Figma */}
            <div className="flex items-center gap-2 border-t border-slate-200 bg-slate-50/70 px-6 py-3 text-[11px] text-slate-500">
              <Trash2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>
                Ngừng phát hành: chỉ ẩn phim khỏi lịch chiếu mới. Dữ liệu phim và lịch sử đặt vé vẫn
                được lưu giữ.
              </span>
            </div>
          </section>
      </main>

      {/* Hộp thoại xem chi tiết phim */}
      <MovieDetailModal
        movie={movieForDetail}
        isOpen={Boolean(movieForDetail)}
        onClose={() => setMovieForDetail(null)}
        onRequestStopRelease={(movie) => {
          setMovieForDetail(null);
          setMovieToDelete(movie);
        }}
      />

      {/* Hộp thoại xác nhận xóa mềm phim (ngừng phát hành) */}
      <SoftDeleteMovieModal
        movie={movieToDelete}
        isOpen={Boolean(movieToDelete)}
        isSubmitting={isDeleting}
        onClose={() => setMovieToDelete(null)}
        onConfirm={handleConfirmSoftDelete}
      />
    </AdminLayout>
  );
}
