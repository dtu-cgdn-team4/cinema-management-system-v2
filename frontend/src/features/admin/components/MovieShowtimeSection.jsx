import { useMemo, useState } from 'react';
import { Clock, MapPin, Plus, Trash2, X } from 'lucide-react';
import { FieldError, FieldLabel } from './MovieFormFields';

/**
 * Khối thiết lập lịch chiếu cho 1 hoặc nhiều phòng ở nhiều khu vực / rạp khác nhau.
 * Luồng chọn: Khu vực -> Rạp chiếu -> Phòng chiếu -> Giờ chiếu -> Thêm vào danh sách.
 */
export default function MovieShowtimeSection({
  roomSchedules = [],
  cinemas = [],
  rooms = [],
  isLoadingRooms,
  roomsLoadError = '',
  required = true,
  fieldErrors,
  onAddScheduleTime,
  onRemoveScheduleTime,
  onRemoveRoomSchedule,
}) {
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedCinemaId, setSelectedCinemaId] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [timeInput, setTimeInput] = useState('');
  const [localError, setLocalError] = useState('');

  // Danh sách khu vực duy nhất (ưu tiên từ /api/v1/cinemas, fallback từ rooms)
  const cities = useMemo(() => {
    const unique = new Set();
    cinemas.forEach((c) => {
      if (c.city) unique.add(c.city);
    });
    rooms.forEach((r) => {
      if (r.thanhPho) unique.add(r.thanhPho);
    });
    return [...unique];
  }, [cinemas, rooms]);

  // Danh sách rạp trong khu vực đang chọn
  const cinemasInCity = useMemo(() => {
    if (!selectedCity) return [];
    const map = new Map();
    cinemas.forEach((c) => {
      if (c.city === selectedCity) {
        map.set(String(c.id), { id: String(c.id), name: c.name });
      }
    });
    rooms.forEach((r) => {
      if (r.thanhPho === selectedCity && r.rapId != null && !map.has(String(r.rapId))) {
        map.set(String(r.rapId), { id: String(r.rapId), name: r.tenRap || `Rạp #${r.rapId}` });
      }
    });
    return [...map.values()];
  }, [cinemas, rooms, selectedCity]);

  const selectedCinema = useMemo(
    () => cinemasInCity.find((c) => c.id === selectedCinemaId) || null,
    [cinemasInCity, selectedCinemaId],
  );

  // Danh sách phòng trong rạp đang chọn (khớp theo rapId, fallback theo tenRap nếu BE chưa trả rapId)
  const roomsInCinema = useMemo(() => {
    if (!selectedCity || !selectedCinemaId) return [];
    return rooms.filter((r) => {
      if (r.rapId != null) {
        return String(r.rapId) === selectedCinemaId;
      }
      return Boolean(selectedCinema?.name && r.tenRap === selectedCinema.name);
    });
  }, [rooms, selectedCity, selectedCinemaId, selectedCinema]);

  // Map roomId -> thông tin hiển thị (tên phòng, tên rạp, khu vực)
  const roomMetaById = useMemo(() => {
    const map = new Map();
    rooms.forEach((r) => {
      map.set(String(r.id), r);
    });
    return map;
  }, [rooms]);

  const handleCityChange = (nextCity) => {
    setSelectedCity(nextCity);
    setSelectedCinemaId('');
    setSelectedRoomId('');
    setLocalError('');
  };

  const handleCinemaChange = (nextCinemaId) => {
    setSelectedCinemaId(nextCinemaId);
    setSelectedRoomId('');
    setLocalError('');
  };

  const handleAdd = () => {
    if (!selectedRoomId) {
      setLocalError('Vui lòng chọn đủ Khu vực, Rạp chiếu và Phòng chiếu trước khi thêm giờ chiếu.');
      return;
    }
    const trimmed = timeInput.trim();
    if (!trimmed) {
      setLocalError('Vui lòng chọn giờ chiếu trước khi thêm.');
      return;
    }
    const errorMsg = onAddScheduleTime(selectedRoomId, trimmed);
    if (errorMsg) {
      setLocalError(errorMsg);
      return;
    }
    setLocalError('');
    setTimeInput('');
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Phòng chiếu & Lịch chiếu {required && <span className="text-[#E11D48]">*</span>}
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Có thể thêm lịch chiếu cho nhiều phòng ở nhiều khu vực và cụm rạp khác nhau cho cùng bộ phim này.
          </p>
        </div>
        {roomSchedules.length > 0 && (
          <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
            {roomSchedules.length} phòng đã chọn
          </span>
        )}
      </div>

      <div className="mt-4 space-y-4">
        {/* Bước 1: Khu vực -> Bước 2: Rạp chiếu -> Bước 3: Phòng chiếu */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <FieldLabel htmlFor="khuVuc" label="Khu vực" required={required} />
            <select
              id="khuVuc"
              value={selectedCity}
              onChange={(e) => handleCityChange(e.target.value)}
              disabled={isLoadingRooms || cities.length === 0}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#E11D48] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="">-- Chọn khu vực --</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel htmlFor="rapChieu" label="Rạp chiếu" required={required} />
            <select
              id="rapChieu"
              value={selectedCinemaId}
              onChange={(e) => handleCinemaChange(e.target.value)}
              disabled={!selectedCity || cinemasInCity.length === 0}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#E11D48] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="">
                {!selectedCity ? '-- Chọn khu vực trước --' : '-- Chọn rạp chiếu --'}
              </option>
              {cinemasInCity.map((cinema) => (
                <option key={cinema.id} value={cinema.id}>
                  {cinema.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel htmlFor="phongChieuId" label="Phòng chiếu" required={required} />
            <select
              id="phongChieuId"
              value={selectedRoomId}
              onChange={(e) => {
                setSelectedRoomId(e.target.value);
                setLocalError('');
              }}
              disabled={!selectedCinemaId || roomsInCinema.length === 0}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#E11D48] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="">
                {!selectedCinemaId
                  ? '-- Chọn rạp chiếu trước --'
                  : roomsInCinema.length === 0
                    ? '-- Rạp này chưa có phòng chiếu --'
                    : '-- Chọn phòng chiếu --'}
              </option>
              {roomsInCinema.map((room) => (
                <option key={room.id} value={String(room.id)}>
                  {room.tenPhong}
                </option>
              ))}
            </select>
          </div>
        </div>

        {roomsLoadError && (
          <p className="text-[11px] font-medium text-amber-700">
            Không tải được danh sách phòng chiếu ({roomsLoadError}). Hãy kiểm tra backend đã khởi động lại với API mới chưa.
          </p>
        )}

        {/* Bước 4: Chọn giờ chiếu & thêm vào phòng đang chọn */}
        <div>
          <FieldLabel htmlFor="timeInput" label="Giờ chiếu mỗi ngày cho phòng đang chọn" required={required} />
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Clock className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id="timeInput"
                type="time"
                value={timeInput}
                disabled={!selectedRoomId}
                onChange={(e) => {
                  setTimeInput(e.target.value);
                  setLocalError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
                className="w-40 rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-[#E11D48] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
              />
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={!selectedRoomId}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm giờ chiếu</span>
            </button>
          </div>
          <FieldError message={localError || fieldErrors.phongChieuId || fieldErrors.lichChieu} />
        </div>

        {/* Danh sách các phòng & giờ chiếu đã thêm */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-700">
            Danh sách lịch chiếu đã thêm ({roomSchedules.length} phòng)
          </p>

          {roomSchedules.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-400">
              Chưa có lịch chiếu nào. Hãy chọn <strong>Khu vực → Rạp chiếu → Phòng chiếu</strong>, nhập giờ rồi bấm{' '}
              <strong>&ldquo;Thêm giờ chiếu&rdquo;</strong>. Có thể lặp lại để thêm nhiều rạp/phòng khác nhau.
            </div>
          ) : (
            <div className="space-y-2.5">
              {roomSchedules.map((item) => {
                const meta = roomMetaById.get(String(item.phongChieuId));
                return (
                  <div
                    key={item.phongChieuId}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                        {meta?.thanhPho && (
                          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            {meta.thanhPho}
                          </span>
                        )}
                        <span className="font-bold text-slate-900">
                          {meta?.tenRap || 'Rạp chiếu'}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="font-semibold text-rose-700">
                          {meta?.tenPhong || `Phòng #${item.phongChieuId}`}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveRoomSchedule(item.phongChieuId)}
                        title="Xóa toàn bộ lịch chiếu của phòng này"
                        className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {item.lichChieu.map((time) => (
                        <span
                          key={time}
                          className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 py-1 text-xs font-semibold text-slate-800 shadow-2xs"
                        >
                          <span>{time}</span>
                          <button
                            type="button"
                            onClick={() => onRemoveScheduleTime(item.phongChieuId, time)}
                            aria-label={`Xóa giờ chiếu ${time}`}
                            className="text-slate-400 transition hover:text-rose-600"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-[11px] text-slate-500">
            Hệ thống tự động cộng 15 phút dọn phòng và kiểm tra trùng giờ chiếu độc lập cho từng phòng đã chọn.
          </p>
        </div>
      </div>
    </div>
  );
}
