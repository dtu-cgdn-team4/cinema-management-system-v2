import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Armchair, CheckCircle2, Plus, RefreshCw, Search, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '@/layouts/AdminLayout';
import { useAuth } from '@/context/AuthContext';
import { errorMessage } from '@/services/apiClient';
import { fetchActiveCinemas, fetchAdminRooms } from '../api/adminRoomApi';
import {
  groupCinemasByCity,
  isAdminUser,
  MAX_KEYWORD_LENGTH,
  NO_CREATE_PERMISSION_MSG,
} from '../utils/roomHelpers';

const numberFormat = new Intl.NumberFormat('vi-VN');

export default function AdminRoomListPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [keywordInput, setKeywordInput] = useState('');
  const [appliedKeyword, setAppliedKeyword] = useState('');
  const [selectedCinemaId, setSelectedCinemaId] = useState('');
  const [cinemas, setCinemas] = useState([]);
  const [cinemaError, setCinemaError] = useState('');
  const [cinemaRefreshKey, setCinemaRefreshKey] = useState(0);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [permissionError, setPermissionError] = useState('');
  const [toast, setToast] = useState(() => location.state?.toast ?? null);
  const [refreshKey, setRefreshKey] = useState(0);
  const toastTimerRef = useRef(null);
  const cinemaGroups = useMemo(() => groupCinemasByCity(cinemas), [cinemas]);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  useEffect(() => {
    if (!location.state?.toast) return;
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    let active = true;
    fetchActiveCinemas()
      .then((list) => {
        if (!active) return;
        setCinemas(Array.isArray(list) ? list : []);
        setCinemaError('');
      })
      .catch((err) => {
        if (!active) return;
        setCinemas([]);
        setCinemaError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [cinemaRefreshKey]);

  useEffect(() => {
    let active = true;
    fetchAdminRooms({ keyword: appliedKeyword, rapId: selectedCinemaId })
      .then((data) => {
        if (!active) return;
        setRooms(Array.isArray(data) ? data : []);
        setError('');
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [appliedKeyword, selectedCinemaId, refreshKey]);

  const handleRetryRooms = () => {
    setLoading(true);
    setError('');
    setRefreshKey((k) => k + 1);
  };

  const handleRetryCinemas = () => {
    setCinemaError('');
    setCinemaRefreshKey((k) => k + 1);
  };

  const handleSearch = (event) => {
    event.preventDefault();
    const trimmed = keywordInput.trim().slice(0, MAX_KEYWORD_LENGTH);
    setKeywordInput(trimmed);
    setLoading(true);
    setError('');
    setAppliedKeyword(trimmed);
    setRefreshKey((k) => k + 1);
  };

  const handleCinemaChange = (event) => {
    setLoading(true);
    setError('');
    if (!keywordInput.trim()) setAppliedKeyword('');
    setSelectedCinemaId(event.target.value);
  };

  const handleCreateClick = () => {
    if (!isAdminUser(user)) {
      setPermissionError(NO_CREATE_PERMISSION_MSG);
      return;
    }
    setPermissionError('');
    navigate('/admin/rooms/new');
  };

  const handleBack = () => {
    navigate('/admin/dashboard');
  };

  return (
    <AdminLayout activeNavKey="rooms" breadcrumbs={[{ label: 'Phòng chiếu' }]}>
      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1440px]">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#171b26]">Quản lý phòng chiếu</h1>
              <p className="mt-1 text-xs text-[#667085]">
                Danh sách phòng chiếu đang hoạt động và cấu hình sơ đồ ghế theo từng phòng
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" />
                Quay lại
              </button>
              <button
                type="button"
                onClick={handleCreateClick}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#E11D48] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#BE123C]"
              >
                <Plus className="h-4 w-4" />
                Thêm phòng chiếu
              </button>
            </div>
          </div>

          {toast?.title && (
            <div
              role="status"
              className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                {toast.title}
              </span>
              <button type="button" onClick={() => setToast(null)} aria-label="Đóng thông báo">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {permissionError && (
            <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {permissionError}
            </div>
          )}

          {cinemaError && (
            <div
              role="alert"
              className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800"
            >
              <span>Không tải được danh sách rạp: {cinemaError}</span>
              <button
                type="button"
                onClick={handleRetryCinemas}
                className="inline-flex shrink-0 items-center gap-1.5 font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Thử lại
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={handleRetryRooms}
                className="inline-flex shrink-0 items-center gap-1.5 font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Thử lại
              </button>
            </div>
          )}

          <section className="overflow-hidden rounded-[14px] border border-[#eaecf0] bg-white shadow-[0_2px_8px_-5px_#10182824]">
            <form
              onSubmit={handleSearch}
              className="flex flex-wrap items-center gap-3 border-b border-[#edf0f3] px-5 py-4"
            >
              <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={keywordInput}
                  maxLength={MAX_KEYWORD_LENGTH}
                  onChange={(event) => setKeywordInput(event.target.value)}
                  placeholder="Tìm theo tên hoặc mã phòng (tối đa 28 ký tự)..."
                  aria-label="Tìm kiếm phòng chiếu"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-xs text-slate-800 outline-none transition focus:border-[#E11D48]"
                />
              </div>

              <select
                value={selectedCinemaId}
                onChange={handleCinemaChange}
                aria-label="Lọc theo rạp"
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none transition focus:border-[#E11D48]"
              >
                <option value="">Tất cả rạp</option>
                {cinemaGroups.map((group) => (
                  <optgroup key={group.city} label={group.city}>
                    {group.cinemas.map((cinema) => (
                      <option key={cinema.id} value={String(cinema.id)}>
                        {cinema.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>

              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <Search className="h-3.5 w-3.5" />
                Tìm kiếm
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#edf0f3] bg-[#f9fafb] text-[11px] font-semibold text-[#667085] uppercase">
                    <th className="px-5 py-3">Mã phòng chiếu</th>
                    <th className="px-5 py-3">Tên phòng</th>
                    <th className="px-5 py-3">Rạp</th>
                    <th className="px-5 py-3">Số lượng ghế</th>
                    <th className="px-5 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf0f3]">
                  {loading ? (
                    [0, 1, 2, 3].map((idx) => (
                      <tr key={idx}>
                        <td colSpan={5} className="px-5 py-3.5">
                          <div className="h-6 animate-pulse rounded bg-slate-100" />
                        </td>
                      </tr>
                    ))
                  ) : rooms.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                        Không có phòng chiếu phù hợp.
                      </td>
                    </tr>
                  ) : (
                    rooms.map((room) => (
                      <tr key={room.id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-semibold text-slate-800">{room.maPhong}</td>
                        <td className="px-5 py-3.5 font-medium text-slate-900">{room.tenPhong}</td>
                        <td className="px-5 py-3.5 text-slate-600">{room.tenRap}</td>
                        <td className="px-5 py-3.5 text-slate-700">
                          <span className="font-semibold">{numberFormat.format(room.tongSoGhe)} ghế</span>
                          <span className="ml-1.5 text-[11px] text-slate-400">
                            ({room.soHang} hàng × {room.soCot} cột)
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/rooms/${room.id}/seats`)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#E11D48] hover:text-[#E11D48]"
                          >
                            <Armchair className="h-3.5 w-3.5" />
                            Chi tiết ghế
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </AdminLayout>
  );
}
