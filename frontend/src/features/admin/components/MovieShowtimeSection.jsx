import { useEffect, useMemo, useState } from 'react';
import { Calendar, CalendarClock, Clock, Globe, Loader2, MapPin, Plus, Trash2, X } from 'lucide-react';
import { fetchRoomShowtimes } from '../api/adminMovieApi';
import { FieldError, FieldLabel } from './MovieFormFields';

const CLEANING_BUFFER_MINUTES = 15;

function formatIsoTime(isoDateTime) {
  if (!isoDateTime || typeof isoDateTime !== 'string') return '';
  const match = isoDateTime.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : isoDateTime;
}

function formatIsoDate(isoDateTime) {
  if (!isoDateTime || typeof isoDateTime !== 'string') return '';
  const [datePart] = isoDateTime.split('T');
  const [y, m, d] = datePart.split('-');
  return d && m && y ? `${d}/${m}/${y}` : datePart;
}

/** Cộng thêm số phút (thời lượng + 15 phút dọn phòng) để hiển thị giờ kết thúc dự kiến. */
function computeEndTimeLabel(hhmm, durationMinutes) {
  const dur = Number(durationMinutes);
  if (!hhmm || Number.isNaN(dur) || dur <= 0) return '';
  const [hStr, mStr] = hhmm.split(':');
  const startTotal = Number(hStr) * 60 + Number(mStr);
  if (Number.isNaN(startTotal)) return '';
  const endTotal = (startTotal + dur + CLEANING_BUFFER_MINUTES) % (24 * 60);
  const eh = String(Math.floor(endTotal / 60)).padStart(2, '0');
  const em = String(endTotal % 60).padStart(2, '0');
  return `${eh}:${em}`;
}

/** Sinh danh sách ngày yyyy-MM-dd từ startDate đến endDate. */
function expandDateRange(startDate, endDate) {
  if (!startDate || !endDate || endDate < startDate) return [];
  const dates = [];
  const cursor = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  let guard = 0;
  while (cursor <= end && guard < 120) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return dates;
}

function toTimestamp(isoDate, hhmm) {
  return new Date(`${isoDate}T${hhmm}:00`).getTime();
}

/** Chuyển giá trị lịch chiếu ('HH:mm' hoặc 'yyyy-MM-ddTHH:mm') thành nhãn hiển thị dễ đọc. */
function formatScheduleBadge(value, durationMinutes, ngayKhoiChieu, ngayKetThuc) {
  const isSpecificDate = value.includes('T');
  let dateLabel;
  if (isSpecificDate) {
    dateLabel = formatIsoDate(value);
  } else if (ngayKhoiChieu && ngayKetThuc) {
    dateLabel = `${formatIsoDate(ngayKhoiChieu)} – ${formatIsoDate(ngayKetThuc)}`;
  } else {
    dateLabel = 'Tất cả các ngày';
  }
  const startTime = isSpecificDate ? formatIsoTime(value) : value;
  const endTime = computeEndTimeLabel(startTime, durationMinutes);
  return {
    dateLabel,
    timeLabel: endTime ? `${startTime} → ${endTime}` : startTime,
  };
}

/**
 * Khối thiết lập lịch chiếu:
 * - Chế độ phạm vi: Chọn theo Khu vực -> Rạp -> Phòng HOẶC Áp dụng toàn quốc (tất cả phòng chiếu).
 * - Chế độ ngày: Áp dụng tất cả các ngày (Từ ngày -> Đến ngày) HOẶC Chọn ngày cụ thể.
 * - Xem trước suất chiếu hiện có của phòng, cảnh báo trùng giờ ngay khi thêm, hiển thị giờ kết thúc dự kiến.
 */
export default function MovieShowtimeSection({
  roomSchedules = [],
  cinemas = [],
  rooms = [],
  ngayKhoiChieu = '',
  ngayKetThuc = '',
  thoiLuong = '',
  isLoadingRooms,
  roomsLoadError = '',
  required = true,
  fieldErrors,
  onAddScheduleTime,
  onAddScheduleTimeToAllRooms,
  onRemoveScheduleTime,
  onRemoveRoomSchedule,
}) {
  const [scopeMode, setScopeMode] = useState('SPECIFIC_ROOM'); // 'SPECIFIC_ROOM' | 'NATIONWIDE'
  const [dateMode, setDateMode] = useState('ALL_DAYS'); // 'ALL_DAYS' | 'SPECIFIC_DATE'
  const [specificDate, setSpecificDate] = useState('');

  const [selectedCity, setSelectedCity] = useState('');
  const [selectedCinemaId, setSelectedCinemaId] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [timeInput, setTimeInput] = useState('');
  const [localError, setLocalError] = useState('');
  const [existingShowtimesState, setExistingShowtimesState] = useState({
    key: '',
    items: [],
    error: '',
  });

  const showtimeQueryKey =
    scopeMode === 'SPECIFIC_ROOM' && selectedRoomId
      ? `${selectedRoomId}|${ngayKhoiChieu}|${ngayKetThuc}`
      : '';

  useEffect(() => {
    if (scopeMode !== 'SPECIFIC_ROOM' || !selectedRoomId) return undefined;
    let active = true;
    const key = `${selectedRoomId}|${ngayKhoiChieu}|${ngayKetThuc}`;
    fetchRoomShowtimes(selectedRoomId, {
      fromDate: ngayKhoiChieu || undefined,
      toDate: ngayKetThuc || undefined,
    })
      .then((list) => {
        if (active) setExistingShowtimesState({ key, items: list, error: '' });
      })
      .catch(() => {
        if (active) {
          setExistingShowtimesState({
            key,
            items: [],
            error: 'Không tải được lịch chiếu hiện có của phòng (hãy khởi động lại backend nếu mới cập nhật API).',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [scopeMode, selectedRoomId, ngayKhoiChieu, ngayKetThuc]);

  const isLoadingExisting = Boolean(showtimeQueryKey && existingShowtimesState.key !== showtimeQueryKey);
  const existingShowtimesError =
    existingShowtimesState.key === showtimeQueryKey ? existingShowtimesState.error : '';
  const existingShowtimes = useMemo(
    () => (existingShowtimesState.key === showtimeQueryKey ? existingShowtimesState.items : []),
    [existingShowtimesState, showtimeQueryKey],
  );

  const existingByDate = useMemo(() => {
    const map = new Map();
    existingShowtimes.forEach((slot) => {
      const dateLabel = formatIsoDate(slot.batDau);
      if (!map.has(dateLabel)) map.set(dateLabel, []);
      map.get(dateLabel).push(slot);
    });
    return [...map.entries()];
  }, [existingShowtimes]);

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

  const roomsInCinema = useMemo(() => {
    if (!selectedCity || !selectedCinemaId) return [];
    return rooms.filter((r) => {
      if (r.rapId != null) {
        return String(r.rapId) === selectedCinemaId;
      }
      return Boolean(selectedCinema?.name && r.tenRap === selectedCinema.name);
    });
  }, [rooms, selectedCity, selectedCinemaId, selectedCinema]);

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

  /** Kiểm tra sơ bộ trùng giờ trên client ngay khi bấm "+ Thêm giờ chiếu" cho phòng đang chọn. */
  const checkImmediateRoomConflict = (roomId, candidateValue) => {
    const dur = Number(thoiLuong);
    if (Number.isNaN(dur) || dur <= 0) return null;
    const slotMs = (dur + CLEANING_BUFFER_MINUTES) * 60 * 1000;

    const isSpecific = candidateValue.includes('T');
    const targetDates = isSpecific
      ? [candidateValue.split('T')[0]]
      : expandDateRange(ngayKhoiChieu, ngayKetThuc);
    const startHhmm = isSpecific ? formatIsoTime(candidateValue) : candidateValue;
    if (targetDates.length === 0) return null;

    // 1. Kiểm tra trùng với các suất hiện có trong DB của phòng đang chọn
    for (const dateStr of targetDates) {
      const cStart = toTimestamp(dateStr, startHhmm);
      const cEnd = cStart + slotMs;
      for (const slot of existingShowtimes) {
        const eStart = new Date(slot.batDau).getTime();
        const eEnd = new Date(slot.ketThuc).getTime();
        if (cStart < eEnd && cEnd > eStart) {
          return `Giờ chiếu ${startHhmm} ngày ${formatIsoDate(dateStr)} bị trùng với suất ${formatIsoTime(slot.batDau)}–${formatIsoTime(slot.ketThuc)} (${slot.tenPhim}).`;
        }
      }
    }

    // 2. Kiểm tra trùng với các giờ đã thêm trước đó trong cùng phòng này
    const existingForRoom = roomSchedules.find((s) => String(s.phongChieuId) === String(roomId));
    if (existingForRoom) {
      for (const addedVal of existingForRoom.lichChieu) {
        const addedIsSpecific = addedVal.includes('T');
        const addedDates = addedIsSpecific
          ? [addedVal.split('T')[0]]
          : expandDateRange(ngayKhoiChieu, ngayKetThuc);
        const addedHhmm = addedIsSpecific ? formatIsoTime(addedVal) : addedVal;

        for (const dateStr of targetDates) {
          if (!addedDates.includes(dateStr)) continue;
          const cStart = toTimestamp(dateStr, startHhmm);
          const cEnd = cStart + slotMs;
          const aStart = toTimestamp(dateStr, addedHhmm);
          const aEnd = aStart + slotMs;
          if (cStart < aEnd && cEnd > aStart) {
            return `Giờ chiếu ${startHhmm} bị trùng với giờ ${addedHhmm} đã thêm trước đó trong phòng này (đã tính +15 phút dọn phòng).`;
          }
        }
      }
    }
    return null;
  };

  const handleAdd = () => {
    const trimmedTime = timeInput.trim();
    if (!trimmedTime) {
      setLocalError('Vui lòng chọn giờ chiếu trước khi thêm.');
      return;
    }

    let scheduleValue = trimmedTime;
    if (dateMode === 'SPECIFIC_DATE') {
      if (!specificDate) {
        setLocalError('Vui lòng chọn ngày chiếu cụ thể.');
        return;
      }
      if (ngayKhoiChieu && specificDate < ngayKhoiChieu) {
        setLocalError('Ngày chiếu cụ thể phải lớn hơn hoặc bằng ngày khởi chiếu.');
        return;
      }
      if (ngayKetThuc && specificDate > ngayKetThuc) {
        setLocalError('Ngày chiếu cụ thể phải nhỏ hơn hoặc bằng ngày kết thúc.');
        return;
      }
      scheduleValue = `${specificDate}T${trimmedTime}`;
    }

    if (scopeMode === 'NATIONWIDE') {
      if (rooms.length === 0) {
        setLocalError('Chưa có phòng chiếu nào khả dụng trên hệ thống.');
        return;
      }
      const errMsg = onAddScheduleTimeToAllRooms(
        rooms.map((r) => String(r.id)),
        scheduleValue,
      );
      if (errMsg) {
        setLocalError(errMsg);
        return;
      }
      setLocalError('');
      setTimeInput('');
      return;
    }

    if (!selectedRoomId) {
      setLocalError('Vui lòng chọn đủ Khu vực, Rạp chiếu và Phòng chiếu trước khi thêm giờ chiếu.');
      return;
    }

    const conflictMsg = checkImmediateRoomConflict(selectedRoomId, scheduleValue);
    if (conflictMsg) {
      setLocalError(conflictMsg);
      return;
    }

    const errorMsg = onAddScheduleTime(selectedRoomId, scheduleValue);
    if (errorMsg) {
      setLocalError(errorMsg);
      return;
    }
    setLocalError('');
    setTimeInput('');
  };

  const canAddNow =
    scopeMode === 'NATIONWIDE' ? rooms.length > 0 : Boolean(selectedRoomId);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Phòng chiếu & Lịch chiếu {required && <span className="text-[#E11D48]">*</span>}
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Chọn từng khu vực/rạp/phòng hoặc áp dụng nhanh cho toàn bộ phòng chiếu trên toàn quốc.
          </p>
        </div>
        {roomSchedules.length > 0 && (
          <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
            {roomSchedules.length} phòng đã chọn
          </span>
        )}
      </div>

      <div className="mt-4 space-y-4">
        {/* Chế độ phạm vi: Chọn theo khu vực/rạp/phòng HOẶC Áp dụng toàn quốc */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setScopeMode('SPECIFIC_ROOM');
              setLocalError('');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
              scopeMode === 'SPECIFIC_ROOM'
                ? 'border-[#E11D48] bg-rose-50 text-[#E11D48]'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>Chọn theo khu vực / rạp / phòng</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setScopeMode('NATIONWIDE');
              setLocalError('');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
              scopeMode === 'NATIONWIDE'
                ? 'border-[#E11D48] bg-rose-50 text-[#E11D48]'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Áp dụng toàn quốc ({rooms.length} phòng)</span>
          </button>
        </div>

        {/* Chọn 3 cấp khi ở chế độ SPECIFIC_ROOM */}
        {scopeMode === 'SPECIFIC_ROOM' ? (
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
        ) : (
          <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs text-sky-900">
            Giờ chiếu bạn thêm bên dưới sẽ được gắn nhanh cho <strong>toàn bộ {rooms.length} phòng chiếu</strong> đang hoạt động trên toàn hệ thống. Sau đó bạn vẫn có thể xóa riêng từng phòng hoặc từng giờ nếu cần.
          </div>
        )}

        {roomsLoadError && (
          <p className="text-[11px] font-medium text-amber-700">
            Không tải được danh sách phòng chiếu ({roomsLoadError}). Hãy kiểm tra backend đã khởi động lại với API mới chưa.
          </p>
        )}

        {/* Khung xem lịch chiếu hiện có của phòng đang chọn */}
        {scopeMode === 'SPECIFIC_ROOM' && selectedRoomId && (
          <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <CalendarClock className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Lịch chiếu đã có của phòng{' '}
                  {roomMetaById.get(String(selectedRoomId))?.tenPhong || `#${selectedRoomId}`}
                </span>
              </div>
              <span className="text-[11px] text-amber-700">
                {ngayKhoiChieu && ngayKetThuc
                  ? `${formatIsoDate(ngayKhoiChieu)} – ${formatIsoDate(ngayKetThuc)}`
                  : '7 ngày tới'}
              </span>
            </div>

            {isLoadingExisting ? (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-800">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Đang tải suất chiếu hiện có...</span>
              </p>
            ) : existingShowtimesError ? (
              <p className="mt-1.5 text-xs font-medium text-amber-800">{existingShowtimesError}</p>
            ) : existingByDate.length === 0 ? (
              <p className="mt-1.5 text-xs text-emerald-700">
                Phòng này hiện chưa có suất chiếu nào trong khoảng ngày này — bạn có thể xếp giờ tự do.
              </p>
            ) : (
              <div className="mt-2.5 max-h-40 space-y-2 overflow-y-auto pr-1">
                {existingByDate.map(([dateLabel, slots]) => (
                  <div key={dateLabel} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="w-20 shrink-0 font-bold text-amber-900">{dateLabel}:</span>
                    {slots.map((slot) => (
                      <span
                        key={slot.id}
                        title={slot.tenPhim}
                        className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-white px-2 py-0.5 font-medium text-slate-700"
                      >
                        <span className="font-semibold text-amber-800">
                          {formatIsoTime(slot.batDau)}–{formatIsoTime(slot.ketThuc)}
                        </span>
                        <span className="max-w-32 truncate text-slate-500">({slot.tenPhim})</span>
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Chọn ngày áp dụng (Tất cả các ngày / Ngày cụ thể) + Giờ chiếu */}
        <div className="space-y-3 rounded-lg border border-slate-200/80 bg-slate-50/50 p-4">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-xs font-semibold text-slate-700">Áp dụng cho ngày:</span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
              <input
                type="radio"
                name="scheduleDateMode"
                value="ALL_DAYS"
                checked={dateMode === 'ALL_DAYS'}
                onChange={() => {
                  setDateMode('ALL_DAYS');
                  setLocalError('');
                }}
                className="h-3.5 w-3.5 accent-[#E11D48]"
              />
              <span>
                Tất cả các ngày (
                {ngayKhoiChieu && ngayKetThuc
                  ? `${formatIsoDate(ngayKhoiChieu)} → ${formatIsoDate(ngayKetThuc)}`
                  : 'Từ ngày → Đến ngày'}
                )
              </span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
              <input
                type="radio"
                name="scheduleDateMode"
                value="SPECIFIC_DATE"
                checked={dateMode === 'SPECIFIC_DATE'}
                onChange={() => {
                  setDateMode('SPECIFIC_DATE');
                  setLocalError('');
                }}
                className="h-3.5 w-3.5 accent-[#E11D48]"
              />
              <span>Chọn ngày cụ thể</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {dateMode === 'SPECIFIC_DATE' && (
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  id="specificDateInput"
                  type="date"
                  value={specificDate}
                  min={ngayKhoiChieu || undefined}
                  max={ngayKetThuc || undefined}
                  onChange={(e) => {
                    setSpecificDate(e.target.value);
                    setLocalError('');
                  }}
                  className="rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-[#E11D48] focus:outline-none"
                />
              </div>
            )}

            <div className="relative">
              <Clock className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id="timeInput"
                type="time"
                value={timeInput}
                disabled={!canAddNow}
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
                className="w-40 rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-[#E11D48] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={!canAddNow}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {scopeMode === 'NATIONWIDE' ? 'Thêm cho toàn quốc' : 'Thêm giờ chiếu'}
              </span>
            </button>

            {timeInput && (
              <span className="text-[11px] font-medium text-slate-500">
                {computeEndTimeLabel(timeInput, thoiLuong) ? (
                  <>
                    Kết thúc dự kiến:{' '}
                    <strong className="text-slate-800">
                      {computeEndTimeLabel(timeInput, thoiLuong)}
                    </strong>{' '}
                    (+15p dọn phòng)
                  </>
                ) : (
                  'Nhập Thời lượng (phút) ở trên để tính giờ kết thúc dự kiến'
                )}
              </span>
            )}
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
              Chưa có lịch chiếu nào. Hãy chọn phòng (hoặc <strong>Áp dụng toàn quốc</strong>), chọn giờ rồi bấm{' '}
              <strong>&ldquo;Thêm giờ chiếu&rdquo;</strong>.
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
                      {item.lichChieu.map((rawVal) => {
                        const badge = formatScheduleBadge(
                          rawVal,
                          thoiLuong,
                          ngayKhoiChieu,
                          ngayKetThuc,
                        );
                        return (
                          <span
                            key={rawVal}
                            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 py-1 text-xs font-semibold text-slate-800 shadow-2xs"
                          >
                            <span className="text-[11px] font-medium text-slate-500">
                              {badge.dateLabel}
                            </span>
                            <span>{badge.timeLabel}</span>
                            <button
                              type="button"
                              onClick={() => onRemoveScheduleTime(item.phongChieuId, rawVal)}
                              aria-label={`Xóa giờ chiếu ${rawVal}`}
                              className="text-slate-400 transition hover:text-rose-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-[11px] text-slate-500">
            Giờ kết thúc dự kiến đã cộng tự động 15 phút dọn phòng; hệ thống kiểm tra trùng giờ độc lập cho từng phòng.
          </p>
        </div>
      </div>
    </div>
  );
}
