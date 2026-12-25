/**
 * Tên tệp: API quản lý phim dành cho quản trị viên (adminMovieApi.js)
 * Chức năng: Kết nối trực tiếp REST API Spring Boot (GET /api/admin/movies,
 * DELETE /api/admin/movies/{id}, GET /api/v1/movies/genres).
 */
import { formatDate, fromDateKey, toDateKey } from '../../../utils/format.js';
import { MOVIE_STATUS } from './movieMetadata.js';

let cachedAdminClient = null;
let cachedApiModule = null;

async function getApiModule() {
  if (!cachedApiModule) {
    cachedApiModule = await import('../../../services/apiClient.js');
  }
  return cachedApiModule;
}

/**
 * Khởi tạo axios client riêng cho phân hệ Admin (trỏ về root origin, ví dụ: http://localhost:8080).
 * Lý do: MovieAdminController trên backend khai báo @RequestMapping("/api/admin/movies") thay vì tiền tố "/api/v1".
 * Tự động gắn JWT Bearer Token từ Storage vào Header của mọi request.
 */
async function getAdminHttpClient() {
  if (cachedAdminClient) return cachedAdminClient;
  const [{ default: axios }, { API_BASE_URL, applyRefreshInterceptor }] = await Promise.all([
    import('axios'),
    getApiModule(),
  ]);
  const rootBaseUrl = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  const client = axios.create({
    baseURL: rootBaseUrl,
    withCredentials: true,
  });
  client.interceptors.request.use((config) => {
    const token =
      localStorage.getItem('accessToken') ||
      sessionStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });
  applyRefreshInterceptor(client);
  cachedAdminClient = client;
  return cachedAdminClient;
}

/**
 * Trích xuất câu thông báo lỗi thân thiện bằng tiếng Việt từ phản hồi của server hoặc Exception.
 */
export async function extractErrorMessage(err) {
  const payload = err?.response?.data;
  if (typeof Blob !== 'undefined' && payload instanceof Blob) {
    try {
      const parsed = JSON.parse(await payload.text());
      if (parsed?.message) return parsed.message;
    } catch {
      // Bỏ qua nếu nội dung lỗi không phải JSON
    }
  }
  try {
    const { errorMessage } = await getApiModule();
    return errorMessage(err);
  } catch {
    return err?.message || 'Đã có lỗi xảy ra. Vui lòng thử lại.';
  }
}

/**
 * Hàm chuyển đổi (adapter): Chuẩn hóa dữ liệu MovieAdminResponse từ Backend sang UI model
 * - Tạo mã hiển thị định dạng PHxxx (ví dụ: ID 1 -> PH001).
 * - Đảm bảo dữ liệu mảng thể loại, nhãn tuổi, thời lượng luôn hợp lệ cho bảng hiển thị.
 */
export function mapBackendMovieToUi(item) {
  return {
    id: item.id,
    code: `PH${String(item.id).padStart(3, '0')}`,
    title: item.tenPhim ?? '',
    posterUrl: item.posterUrl ?? '',
    genres: Array.isArray(item.theLoai) ? item.theLoai : [],
    duration: item.thoiLuong ?? 0,
    ageRating: item.nhanTuoi ?? '',
    releaseDate: item.ngayKhoiChieu ?? '',
    endDate: item.ngayKetThuc ?? '',
    formats: item.dinhDang ? [item.dinhDang] : ['2D'],
    totalShowtimes: item.tongSuatChieu ?? 0,
    status: item.trangThaiHienThi ?? MOVIE_STATUS.DANG_CHIEU,
    rawStatus: item.trangThai,
  };
}

/**
 * Hàm chuẩn hóa chuỗi tiếng Việt: Bỏ dấu, chuyển chữ thường để tìm kiếm gần đúng chính xác.
 */
export function normalizeText(value = '') {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

/**
 * Lấy danh sách thể loại phim từ API: GET /api/v1/movies/genres để nạp vào dropdown lọc.
 */
export async function fetchAdminGenres() {
  const { default: apiClient } = await getApiModule();
  const list = await apiClient.get('/movies/genres');
  return Array.isArray(list) ? list : [];
}

/**
 * Lấy danh sách phim cho Quản trị viên kèm phân trang, tìm kiếm và bộ lọc:
 * - Gọi API: GET /api/admin/movies với các tham số keyword, theLoaiId, status, page, size.
 * - Kỹ thuật tối ưu: Gửi song song các request phụ nhẹ (size=1) theo từng trạng thái để tính
 *   số lượng động cho cả 4 tab (Tất cả, Đang chiếu, Sắp chiếu, Ngừng chiếu) trong một chu kỳ tải.
 */
export async function fetchAdminMovies({
  keyword = '',
  genreId = 'ALL',
  status = 'ALL',
  page = 1,
  size = 6,
} = {}) {
    const adminClient = await getAdminHttpClient();
    const baseFilterParams = {};
    if (keyword && keyword.trim()) {
      baseFilterParams.keyword = keyword.trim();
    }
    if (genreId && genreId !== 'ALL') {
      baseFilterParams.theLoaiId = Number(genreId);
    }

    const mainParams = {
      ...baseFilterParams,
      page: Math.max(0, page - 1),
      size,
    };
    if (status && status !== 'ALL') {
      mainParams.status = status;
    }

    const allStatusKeys = [
      'ALL',
      MOVIE_STATUS.DANG_CHIEU,
      MOVIE_STATUS.SAP_CHIEU,
      MOVIE_STATUS.NGUNG_CHIEU,
    ];
    const activeTabKey = status && status !== 'ALL' ? status : 'ALL';
    const otherTabKeys = allStatusKeys.filter((k) => k !== activeTabKey);

    const [mainPage, ...countPages] = await Promise.all([
      adminClient.get('/api/admin/movies', { params: mainParams }),
      ...otherTabKeys.map((tabKey) => {
        const countParams = { ...baseFilterParams, page: 0, size: 1 };
        if (tabKey !== 'ALL') {
          countParams.status = tabKey;
        }
        return adminClient.get('/api/admin/movies', { params: countParams });
      }),
    ]);

    const summaryCounts = {
      [activeTabKey]: mainPage?.totalElements ?? 0,
    };
    otherTabKeys.forEach((tabKey, idx) => {
      summaryCounts[tabKey] = countPages[idx]?.totalElements ?? 0;
    });

    const content = Array.isArray(mainPage?.content) ? mainPage.content : [];
    return {
      items: content.map(mapBackendMovieToUi),
      page: (mainPage?.pageNo ?? 0) + 1,
      size: mainPage?.pageSize ?? size,
      totalElements: mainPage?.totalElements ?? 0,
      totalPages: Math.max(1, mainPage?.totalPages ?? 1),
      summaryCounts,
    };
}

/**
 * Xóa mềm phim (Ngừng phát hành) qua API: DELETE /api/admin/movies/{id}.
 * Backend chỉ cập nhật trạng thái trong cơ sở dữ liệu thành trang_thai = 2 (NGUNG_CHIEU),
 * tuyệt đối không dùng lệnh DELETE vật lý để bảo toàn lịch sử đặt vé và dữ liệu tài chính.
 */
export async function softDeleteAdminMovie(movieId) {
  const adminClient = await getAdminHttpClient();
  return adminClient.delete(`/api/admin/movies/${movieId}`);
}

// ============================================================================
// Thống kê phim & Doanh thu (Task 6.16.1.1 — /api/v1/admin/reports/movies)
// ============================================================================

const REPORT_BASE_PATH = '/admin/reports/movies';

const toYearMonth = (date) => toDateKey(date).slice(0, 7);

const startOfIsoWeek = (date) => {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7));
  return result;
};

const addDaysToDate = (date, days) => {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + days);
  return result;
};

export function getDefaultReportPeriod(mode, today = new Date()) {
  if (mode === 'ALL') {
    const year = today.getFullYear();
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  }
  if (mode === 'NGAY') {
    const day = toDateKey(today);
    return { from: day, to: day };
  }
  if (mode === 'TUAN') {
    const start = startOfIsoWeek(today);
    return { from: toDateKey(start), to: toDateKey(addDaysToDate(start, 6)) };
  }
  const month = toYearMonth(today);
  return { from: month, to: month };
}

export function resolveReportDateRange(mode, from, to) {
  if (mode === 'ALL') {
    const year = /^\d{4}/.test(from ?? '') ? from.slice(0, 4) : String(new Date().getFullYear());
    return { fromDate: `${year}-01-01`, toDate: `${year}-12-31` };
  }
  if (mode === 'THANG') {
    if (!/^\d{4}-\d{2}$/.test(from ?? '') || !/^\d{4}-\d{2}$/.test(to ?? '')) {
      return { error: 'Vui lòng chọn đầy đủ tháng bắt đầu và tháng kết thúc.' };
    }
    const [startYear, startMonth] = from.split('-').map(Number);
    const [endYear, endMonth] = to.split('-').map(Number);
    if (startMonth < 1 || startMonth > 12 || endMonth < 1 || endMonth > 12) {
      return { error: 'Tháng được chọn không hợp lệ.' };
    }
    const startDate = new Date(startYear, startMonth - 1, 1);
    const endDate = new Date(endYear, endMonth, 0);
    if (startDate > endDate) return { error: 'Tháng bắt đầu không được sau tháng kết thúc.' };
    return { fromDate: toDateKey(startDate), toDate: toDateKey(endDate) };
  }

  if (mode === 'TUAN') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from ?? '')) {
      return { error: 'Vui lòng chọn ngày bắt đầu của tuần.' };
    }
    const startDate = fromDateKey(from);
    if (Number.isNaN(startDate.getTime())) {
      return { error: 'Ngày bắt đầu tuần không hợp lệ.' };
    }
    return { fromDate: toDateKey(startDate), toDate: toDateKey(addDaysToDate(startDate, 6)) };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(from ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(to ?? '')) {
    return { error: 'Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.' };
  }
  const startDate = fromDateKey(from);
  const endDate = fromDateKey(to);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return { error: 'Ngày được chọn không hợp lệ.' };
  }
  if (startDate > endDate) return { error: 'Ngày bắt đầu không được sau ngày kết thúc.' };

  return { fromDate: toDateKey(startDate), toDate: toDateKey(endDate) };
}

export function formatReportPeriodLabel(mode, from, to) {
  if (mode === 'ALL') {
    const year = /^\d{4}/.test(from ?? '') ? from.slice(0, 4) : String(new Date().getFullYear());
    return `Năm ${year}`;
  }
  const range = resolveReportDateRange(mode, from, to);
  if (range.error) return 'Chọn khoảng thời gian';
  if (mode === 'THANG') {
    const startLabel = `${range.fromDate.slice(5, 7)}/${range.fromDate.slice(0, 4)}`;
    const endLabel = `${range.toDate.slice(5, 7)}/${range.toDate.slice(0, 4)}`;
    return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
  }
  const startLabel = formatDate(fromDateKey(range.fromDate));
  const endLabel = formatDate(fromDateKey(range.toDate));
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

export function buildMovieReportParams({ mode, from, to, cinemaId, movieId }) {
  const range = resolveReportDateRange(mode, from, to);
  if (range.error) return { error: range.error };
  const params = { timeType: mode, fromDate: range.fromDate, toDate: range.toDate };
  if (cinemaId && cinemaId !== 'ALL') params.cinemaId = Number(cinemaId);
  if (movieId && movieId !== 'ALL') params.movieId = Number(movieId);
  return { params };
}

export async function fetchMovieStatistics(params, { signal } = {}) {
  const { default: apiClient } = await getApiModule();
  const data = await apiClient.get(REPORT_BASE_PATH, { params, signal });
  const summary = data?.summary ?? {};
  return {
    summary: {
      totalTickets: Number(summary.totalTickets) || 0,
      ticketGrowthRate: summary.ticketGrowthRate ?? null,
      netRevenue: Number(summary.netRevenue) || 0,
      revenueGrowthRate: summary.revenueGrowthRate ?? null,
      moviesWithSalesCount: Number(summary.moviesWithSalesCount) || 0,
      topMovieTitle: summary.topMovieTitle || '',
      topMovieTicketCount: Number(summary.topMovieTicketCount) || 0,
    },
    topRevenueMovies: Array.isArray(data?.topRevenueMovies) ? data.topRevenueMovies : [],
    topTicketMovies: Array.isArray(data?.topTicketMovies) ? data.topTicketMovies : [],
    moviePerformances: Array.isArray(data?.moviePerformances) ? data.moviePerformances : [],
  };
}

export async function fetchMovieReportFilterOptions() {
  const { default: apiClient } = await getApiModule();
  const data = await apiClient.get(`${REPORT_BASE_PATH}/filter-options`);
  return {
    cinemas: Array.isArray(data?.cinemas) ? data.cinemas : [],
    movies: Array.isArray(data?.movies) ? data.movies : [],
  };
}

export async function downloadMovieReportExcel(params) {
  const { default: apiClient } = await getApiModule();
  return apiClient.get(`${REPORT_BASE_PATH}/export`, {
    params: { ...params, format: 'XLSX' },
    responseType: 'blob',
  });
}

/**
 * Lấy danh sách rạp chiếu đang hoạt động kèm khu vực (thành phố): GET /api/v1/cinemas.
 */
export async function fetchAdminCinemas() {
  const { default: apiClient } = await getApiModule();
  const list = await apiClient.get('/cinemas');
  return Array.isArray(list) ? list : [];
}

/**
 * Lấy danh sách phòng chiếu đang hoạt động từ API: GET /api/admin/movies/rooms.
 */
export async function fetchAdminRooms() {
  const adminClient = await getAdminHttpClient();
  const list = await adminClient.get('/api/admin/movies/rooms');
  return Array.isArray(list) ? list : [];
}

/**
 * Lấy danh sách suất chiếu đã có của một phòng trong khoảng ngày:
 * GET /api/admin/movies/rooms/{roomId}/showtimes?fromDate=&toDate=.
 */
export async function fetchRoomShowtimes(roomId, { fromDate, toDate } = {}) {
  if (!roomId) {
    return [];
  }
  const adminClient = await getAdminHttpClient();
  const params = {};
  if (fromDate) params.fromDate = fromDate;
  if (toDate) params.toDate = toDate;
  const list = await adminClient.get(`/api/admin/movies/rooms/${roomId}/showtimes`, { params });
  return Array.isArray(list) ? list : [];
}

/**
 * Thêm phim mới kèm upload ảnh poster lên Cloudinary và tạo lịch chiếu:
 * POST /api/admin/movies (multipart/form-data).
 */
export async function createAdminMovie(formData) {
  const adminClient = await getAdminHttpClient();
  return adminClient.post('/api/admin/movies', formData);
}

/**
 * Lấy chi tiết một bộ phim cho Admin để đổ dữ liệu vào form chỉnh sửa:
 * GET /api/admin/movies/{id}.
 */
export async function fetchAdminMovieDetail(movieId) {
  const adminClient = await getAdminHttpClient();
  return adminClient.get(`/api/admin/movies/${movieId}`);
}

/**
 * Cập nhật thông tin phim (hỗ trợ upload ảnh poster mới lên Cloudinary và cập nhật lịch chiếu):
 * PUT /api/admin/movies/{id} (multipart/form-data).
 */
export async function updateAdminMovie(movieId, formData) {
  const adminClient = await getAdminHttpClient();
  return adminClient.put(`/api/admin/movies/${movieId}`, formData);
}

/**
 * Trích xuất map lỗi từng trường (fieldErrors) từ phản hồi 400 của backend.
 * GlobalExceptionHandler có thể đặt map lỗi ở `errors` hoặc `data` (khi errorCode = VALIDATION_ERROR).
 */
export function extractFieldErrors(err) {
  const payload = err?.response?.data;
  if (payload?.errors && typeof payload.errors === 'object' && !Array.isArray(payload.errors)) {
    return payload.errors;
  }
  if (
    payload?.errorCode === 'VALIDATION_ERROR' &&
    payload?.data &&
    typeof payload.data === 'object' &&
    !Array.isArray(payload.data)
  ) {
    return payload.data;
  }
  return {};
}
