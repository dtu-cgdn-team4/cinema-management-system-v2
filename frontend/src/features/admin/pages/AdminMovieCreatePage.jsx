/**
 * Tên tệp: Trang Thêm mới phim (AdminMovieCreatePage.jsx)
 * Chức năng: Quản lý state, validate và gửi multipart/form-data lên POST /api/admin/movies
 * (hỗ trợ thêm nhiều phòng chiếu ở nhiều khu vực / rạp cho cùng một bộ phim).
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import MovieBasicInfoSection from '../components/MovieBasicInfoSection';
import MoviePosterUploadCard from '../components/MoviePosterUploadCard';
import MovieShowtimeSection from '../components/MovieShowtimeSection';
import {
  createAdminMovie,
  extractErrorMessage,
  extractFieldErrors,
  fetchAdminCinemas,
  fetchAdminGenres,
  fetchAdminRooms,
} from '../api/adminMovieApi';

const MAX_POSTER_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const INITIAL_FORM = {
  tenPhim: '',
  ngayKhoiChieu: '',
  ngayKetThuc: '',
  dienVien: '',
  hangSanXuat: '',
  daoDien: '',
  thoiLuong: '',
  phienBan: '2D',
  nhanTuoi: 'P',
  trailerUrl: '',
  noiDung: '',
  theLoaiIds: [],
};

export default function AdminMovieCreatePage() {
  const navigate = useNavigate();
  const submitLockRef = useRef(false);

  const [form, setForm] = useState(INITIAL_FORM);
  const [roomSchedules, setRoomSchedules] = useState([]);
  const [posterFile, setPosterFile] = useState(null);
  const [posterPreview, setPosterPreview] = useState('');

  const [genres, setGenres] = useState([]);
  const [cinemas, setCinemas] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [roomsLoadError, setRoomsLoadError] = useState('');
  const [isLoadingMeta, setIsLoadingMeta] = useState(true);

  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAdminGenres().catch(() => []),
      fetchAdminCinemas().catch(() => []),
      fetchAdminRooms().catch(async (err) => {
        if (active) {
          setRoomsLoadError(await extractErrorMessage(err));
        }
        return [];
      }),
    ]).then(([genreList, cinemaList, roomList]) => {
      if (!active) return;
      setGenres(genreList);
      setCinemas(cinemaList);
      setRooms(roomList);
      setIsLoadingMeta(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (posterPreview) URL.revokeObjectURL(posterPreview);
    },
    [posterPreview],
  );

  const clearFieldError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setGeneralError('');
    clearFieldError(field);
  };

  const handleToggleGenre = (genreId) => {
    const numericId = Number(genreId);
    setForm((prev) => ({
      ...prev,
      theLoaiIds: prev.theLoaiIds.includes(numericId)
        ? prev.theLoaiIds.filter((id) => id !== numericId)
        : [...prev.theLoaiIds, numericId],
    }));
    setGeneralError('');
    clearFieldError('theLoaiIds');
  };

  const handleSelectPoster = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        poster: 'Chỉ chấp nhận tệp ảnh định dạng JPG, PNG hoặc WEBP.',
      }));
      event.target.value = '';
      return;
    }
    if (file.size > MAX_POSTER_SIZE_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        poster: 'Dung lượng ảnh poster không được vượt quá 5 MB.',
      }));
      event.target.value = '';
      return;
    }

    if (posterPreview) URL.revokeObjectURL(posterPreview);
    const safeMimeType = ALLOWED_IMAGE_TYPES.find((t) => t === file.type) || 'image/jpeg';
    const safeBlob = new Blob([file], { type: safeMimeType });
    setPosterFile(file);
    setPosterPreview(URL.createObjectURL(safeBlob));
    setGeneralError('');
    clearFieldError('poster');
  };

  const handleRemovePoster = () => {
    if (posterPreview) URL.revokeObjectURL(posterPreview);
    setPosterFile(null);
    setPosterPreview('');
  };

  const handleAddScheduleTime = (roomId, time) => {
    const roomKey = String(roomId);
    const existing = roomSchedules.find((s) => String(s.phongChieuId) === roomKey);
    if (existing && existing.lichChieu.includes(time)) {
      return `Giờ chiếu ${time} đã có trong phòng này.`;
    }
    setRoomSchedules((prev) => {
      const idx = prev.findIndex((s) => String(s.phongChieuId) === roomKey);
      if (idx === -1) {
        return [...prev, { phongChieuId: roomKey, lichChieu: [time] }];
      }
      return prev.map((item, i) =>
        i === idx ? { ...item, lichChieu: [...item.lichChieu, time].sort() } : item,
      );
    });
    setGeneralError('');
    clearFieldError('lichChieu');
    clearFieldError('phongChieuId');
    return null;
  };

  const handleAddScheduleTimeToAllRooms = (allRoomIds, time) => {
    if (!allRoomIds || allRoomIds.length === 0) {
      return 'Chưa có phòng chiếu nào khả dụng.';
    }
    setRoomSchedules((prev) => {
      const map = new Map(prev.map((item) => [String(item.phongChieuId), [...item.lichChieu]]));
      allRoomIds.forEach((id) => {
        const key = String(id);
        const list = map.get(key) || [];
        if (!list.includes(time)) {
          list.push(time);
          list.sort();
        }
        map.set(key, list);
      });
      return [...map.entries()].map(([phongChieuId, lichChieu]) => ({ phongChieuId, lichChieu }));
    });
    setGeneralError('');
    clearFieldError('lichChieu');
    clearFieldError('phongChieuId');
    return null;
  };

  const handleRemoveScheduleTime = (roomId, timeToRemove) => {
    const roomKey = String(roomId);
    setRoomSchedules((prev) =>
      prev
        .map((item) =>
          String(item.phongChieuId) === roomKey
            ? { ...item, lichChieu: item.lichChieu.filter((t) => t !== timeToRemove) }
            : item,
        )
        .filter((item) => item.lichChieu.length > 0),
    );
    setGeneralError('');
  };

  const handleRemoveRoomSchedule = (roomId) => {
    const roomKey = String(roomId);
    setRoomSchedules((prev) => prev.filter((item) => String(item.phongChieuId) !== roomKey));
    setGeneralError('');
  };

  const validateClientForm = () => {
    const errors = {};
    if (!posterFile) errors.poster = 'Vui lòng chọn tệp ảnh poster (JPG, PNG hoặc WEBP, tối đa 5 MB).';
    if (!form.tenPhim.trim()) errors.tenPhim = 'Vui lòng nhập tên phim.';
    if (!form.ngayKhoiChieu) errors.ngayKhoiChieu = 'Vui lòng chọn ngày khởi chiếu.';
    if (!form.ngayKetThuc) errors.ngayKetThuc = 'Vui lòng chọn ngày kết thúc.';
    if (form.ngayKhoiChieu && form.ngayKetThuc && form.ngayKetThuc < form.ngayKhoiChieu) {
      errors.ngayKetThuc = 'Ngày kết thúc phải lớn hơn hoặc bằng ngày khởi chiếu.';
    }
    if (!form.dienVien.trim()) errors.dienVien = 'Vui lòng nhập danh sách diễn viên.';
    if (!form.hangSanXuat.trim()) errors.hangSanXuat = 'Vui lòng nhập hãng sản xuất.';
    if (!form.daoDien.trim()) errors.daoDien = 'Vui lòng nhập tên đạo diễn.';

    const durationNum = Number(form.thoiLuong);
    if (!form.thoiLuong || Number.isNaN(durationNum) || durationNum < 1 || durationNum > 600) {
      errors.thoiLuong = 'Thời lượng phim phải từ 1 đến 600 phút.';
    }

    if (!form.trailerUrl.trim()) errors.trailerUrl = 'Vui lòng nhập đường dẫn trailer.';
    if (form.theLoaiIds.length === 0) errors.theLoaiIds = 'Vui lòng chọn ít nhất một thể loại.';
    if (roomSchedules.length === 0) {
      errors.lichChieu = 'Vui lòng chọn ít nhất một phòng chiếu và thêm giờ chiếu.';
    }
    if (!form.noiDung.trim()) errors.noiDung = 'Vui lòng nhập nội dung phim.';
    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLockRef.current) return;

    const errors = validateClientForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setGeneralError('Vui lòng kiểm tra và điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    const formData = new FormData();
    formData.append('poster', posterFile);
    formData.append('tenPhim', form.tenPhim.trim());
    formData.append('ngayKhoiChieu', form.ngayKhoiChieu);
    formData.append('ngayKetThuc', form.ngayKetThuc);
    formData.append('dienVien', form.dienVien.trim());
    formData.append('hangSanXuat', form.hangSanXuat.trim());
    formData.append('daoDien', form.daoDien.trim());
    formData.append('thoiLuong', String(Number(form.thoiLuong)));
    formData.append('phienBan', form.phienBan);
    formData.append('nhanTuoi', form.nhanTuoi);
    formData.append('trailerUrl', form.trailerUrl.trim());
    formData.append('noiDung', form.noiDung.trim());
    form.theLoaiIds.forEach((id) => formData.append('theLoaiIds', String(id)));

    roomSchedules.forEach((item, index) => {
      formData.append(`lichChieuTheoPhong[${index}].phongChieuId`, String(item.phongChieuId));
      item.lichChieu.forEach((time) => {
        formData.append(`lichChieuTheoPhong[${index}].lichChieu`, time);
      });
    });

    submitLockRef.current = true;
    setIsSubmitting(true);
    setGeneralError('');
    setFieldErrors({});

    try {
      const created = await createAdminMovie(formData);
      navigate('/admin/movies', {
        replace: true,
        state: {
          toast: {
            type: 'success',
            title: `Đã thêm mới phim "${created?.tenPhim || form.tenPhim.trim()}" thành công.`,
          },
        },
      });
    } catch (err) {
      const apiFieldErrors = extractFieldErrors(err);
      const apiMessage = await extractErrorMessage(err);
      if (Object.keys(apiFieldErrors).length > 0) {
        setFieldErrors(apiFieldErrors);
        const detailText = Object.values(apiFieldErrors).join(' • ');
        setGeneralError(`${apiMessage}: ${detailText}`);
      } else {
        setGeneralError(apiMessage);
      }
      if (err?.response?.data?.errorCode === 'SHOWTIME_CONFLICT') {
        setFieldErrors((prev) => ({ ...prev, lichChieu: apiMessage }));
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <AdminLayout
      activeNavKey="movies"
      breadcrumbs={[
        { label: 'Quản lý phim', to: '/admin/movies' },
        { label: 'Thêm mới phim' },
      ]}
    >
      <main className="flex-1 overflow-y-auto px-6 py-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Thêm mới phim</h1>
          <p className="mt-1 text-sm text-slate-500">
            Nhập thông tin bộ phim, tải ảnh bìa lên Cloudinary và thiết lập lịch chiếu cho một hoặc nhiều rạp.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/movies')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại danh sách</span>
        </button>
      </div>

      {generalError && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{generalError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-4">
          <MoviePosterUploadCard
            posterFile={posterFile}
            posterPreview={posterPreview}
            required
            error={fieldErrors.poster}
            onSelectFile={handleSelectPoster}
            onRemoveFile={handleRemovePoster}
          />
        </section>

        <section className="space-y-6 lg:col-span-8">
          <MovieBasicInfoSection
            form={form}
            genres={genres}
            isLoadingGenres={isLoadingMeta}
            fieldErrors={fieldErrors}
            onChange={handleChange}
            onToggleGenre={handleToggleGenre}
          />

          <MovieShowtimeSection
            roomSchedules={roomSchedules}
            cinemas={cinemas}
            rooms={rooms}
            ngayKhoiChieu={form.ngayKhoiChieu}
            ngayKetThuc={form.ngayKetThuc}
            thoiLuong={form.thoiLuong}
            isLoadingRooms={isLoadingMeta}
            roomsLoadError={roomsLoadError}
            required
            fieldErrors={fieldErrors}
            onAddScheduleTime={handleAddScheduleTime}
            onAddScheduleTimeToAllRooms={handleAddScheduleTimeToAllRooms}
            onRemoveScheduleTime={handleRemoveScheduleTime}
            onRemoveRoomSchedule={handleRemoveRoomSchedule}
          />

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/admin/movies')}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E11D48] px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSubmitting ? 'Đang lưu phim...' : 'Thêm mới phim'}</span>
            </button>
          </div>
        </section>
      </form>
      </main>
    </AdminLayout>
  );
}
