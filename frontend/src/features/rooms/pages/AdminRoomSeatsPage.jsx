import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, RefreshCw, RotateCcw, Save } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '@/layouts/AdminLayout';
import { errorMessage } from '@/services/apiClient';
import { fetchAdminRoomSeats, updateAdminRoomSeats } from '../api/adminRoomApi';
import {
  groupSeatsByRow,
  summarizeSeatCounts,
  togglePendingRow,
  togglePendingSeat,
} from '../utils/roomHelpers';

export default function AdminRoomSeatsPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [pendingChanges, setPendingChanges] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadRoomSeats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAdminRoomSeats(id);
      setRoom(data);
      setPendingChanges({});
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    fetchAdminRoomSeats(id)
      .then((data) => {
        if (!active) return;
        setRoom(data);
        setPendingChanges({});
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
  }, [id]);

  const rows = useMemo(() => groupSeatsByRow(room?.seats ?? []), [room]);
  const gridTemplateColumns = useMemo(() => {
    const usedColumns = new Set((room?.seats ?? []).map((seat) => seat.viTriCot ?? seat.soGhe).filter(Boolean));
    if (usedColumns.size === 0) return undefined;
    const maxCol = Math.max(room?.soCot ?? 0, ...usedColumns);
    return Array.from({ length: maxCol }, (_, i) => (usedColumns.has(i + 1) ? '36px' : '14px')).join(' ');
  }, [room]);
  const seatSummary = useMemo(
    () => summarizeSeatCounts(room?.seats ?? [], pendingChanges),
    [room, pendingChanges],
  );
  const pendingCount = Object.keys(pendingChanges).length;

  const handleToggleSeat = (seat) => {
    setError('');
    setPendingChanges((prev) => togglePendingSeat(prev, seat));
  };

  const handleToggleRow = (rowSeats) => {
    setError('');
    setPendingChanges((prev) => togglePendingRow(prev, rowSeats));
  };

  const handleReset = () => {
    setError('');
    setPendingChanges({});
  };

  const handleSave = async () => {
    const changes = Object.entries(pendingChanges).map(([seatId, loaiGhe]) => ({
      id: Number(seatId),
      loaiGhe,
    }));
    if (changes.length === 0) {
      setError('Vui lòng chọn ít nhất một ghế để thay đổi.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await updateAdminRoomSeats(id, changes);
      navigate('/admin/rooms', {
        state: { toast: { type: 'success', title: 'Cập nhật loại ghế thành công' } },
      });
    } catch (err) {
      const saveError = errorMessage(err);
      const isStale = err?.response?.status === 404
        || err?.response?.data?.errorCode === 'ROOM_SEAT_NOT_FOUND';
      if (isStale) {
        await loadRoomSeats();
      }
      setError(saveError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      activeNavKey="rooms"
      breadcrumbs={[
        { label: 'Phòng chiếu', to: '/admin/rooms' },
        { label: room?.tenPhong || 'Chi tiết ghế' },
      ]}
    >
      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1440px]">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#667085]">
                {room?.maPhong ? `Mã phòng: ${room.maPhong}` : 'Cấu hình loại ghế'}
                {room ? ` · ${room.soHang} hàng × ${room.soCot} cột` : ''}
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#171b26]">
                {room?.tenPhong ?? 'Chi tiết phòng chiếu'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/admin/rooms')}
                disabled={saving}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                <ArrowLeft className="h-4 w-4" />
                Quay lại
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={loading || saving || pendingCount === 0}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" />
                Hủy thay đổi
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={loading || saving || !room}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#E11D48] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#BE123C] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Đang lưu...' : `Lưu${pendingCount > 0 ? ` (${pendingCount})` : ''}`}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={loadRoomSeats}
                className="inline-flex shrink-0 items-center gap-1.5 font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Tải lại
              </button>
            </div>
          )}

          <section className="rounded-[14px] border border-[#eaecf0] bg-white p-5 shadow-[0_2px_8px_-5px_#10182824]">
            <div className="mb-6 space-y-3 border-b border-[#edf0f3] pb-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-2 text-slate-700">
                    <span className="h-5 w-5 rounded border border-slate-300 bg-white" />
                    Ghế thường
                  </span>
                  <span className="inline-flex items-center gap-2 text-slate-700">
                    <span className="h-5 w-5 rounded border border-amber-400 bg-amber-50" />
                    Ghế VIP
                  </span>
                  <span className="inline-flex items-center gap-2 font-medium text-emerald-700">
                    <span className="h-5 w-5 rounded border border-emerald-700 bg-emerald-600" />
                    Đang chọn thay đổi (xanh lá)
                  </span>
                </div>

                {room && (
                  <div
                    aria-label="Thống kê ghế"
                    className="flex flex-wrap items-center gap-2 text-xs"
                  >
                    <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                      Tổng: <strong>{seatSummary.total}</strong>
                    </span>
                    <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700">
                      Thường: <strong>{seatSummary.standard}</strong>
                    </span>
                    <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
                      VIP: <strong>{seatSummary.vip}</strong>
                    </span>
                    <span
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        seatSummary.pending > 0
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      Đang đổi: <strong>{seatSummary.pending}</strong>
                    </span>
                  </div>
                )}
              </div>

              <p className="text-xs text-slate-500">
                Nhấn vào từng ghế hoặc nhãn hàng (A, B...) để chuyển đổi nhanh giữa Ghế thường và Ghế VIP, sau đó nhấn Lưu.
              </p>
            </div>

            {loading ? (
              <div className="space-y-3 py-6">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="h-9 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : !room ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Không tải được thông tin sơ đồ ghế.
              </div>
            ) : (
              <div className="overflow-x-auto pb-2">
                <div className="mx-auto flex w-max flex-col items-center gap-3">
                  <div className="mb-3 w-full min-w-[260px] rounded-full bg-slate-200 py-1.5 text-center text-[11px] font-semibold tracking-widest text-slate-600 uppercase">
                    Màn hình chiếu
                  </div>

                  {rows.map(({ rowName, seats }) => (
                    <div key={rowName} className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleToggleRow(seats)}
                        disabled={saving}
                        title={`Đổi nhanh cả hàng ${rowName} giữa Thường và VIP`}
                        aria-label={`Chọn nhanh cả hàng ${rowName}`}
                        className="w-6 rounded py-1 text-center text-xs font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-60"
                      >
                        {rowName}
                      </button>
                      <div className="grid gap-1.5" style={{ gridTemplateColumns }}>
                        {seats.map((seat) => {
                          const selected = pendingChanges[seat.id] !== undefined;
                          const effectiveType = pendingChanges[seat.id] ?? seat.loaiGhe;
                          const seatLabel = `${seat.tenHang}${seat.soGhe}`;
                          const boxStyle = selected
                            ? 'border-emerald-700 bg-emerald-600 text-white shadow-sm'
                            : effectiveType === 'VIP'
                              ? 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50';

                          return (
                            <label
                              key={seat.id}
                              style={{ gridColumn: seat.viTriCot ?? seat.soGhe }}
                              title={`${seatLabel} (${effectiveType === 'VIP' ? 'VIP' : 'Thường'})`}
                              className={`flex h-9 w-9 cursor-pointer flex-col items-center justify-center rounded-md border text-[10px] font-semibold select-none transition ${boxStyle}`}
                            >
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() => handleToggleSeat(seat)}
                                aria-label={`Ghế ${seatLabel} - ${effectiveType === 'VIP' ? 'VIP' : 'Thường'}`}
                                className="sr-only"
                              />
                              <span>{seatLabel}</span>
                              {effectiveType === 'VIP' && (
                                <span className={`text-[8px] leading-none ${selected ? 'text-emerald-100' : 'text-amber-700'}`}>
                                  VIP
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleRow(seats)}
                        disabled={saving}
                        title={`Đổi nhanh cả hàng ${rowName} giữa Thường và VIP`}
                        aria-label={`Chọn nhanh cả hàng ${rowName} (bên phải)`}
                        className="w-6 rounded py-1 text-center text-xs font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-60"
                      >
                        {rowName}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </AdminLayout>
  );
}
