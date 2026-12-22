import { useEffect, useState } from 'react';
import { LoaderCircle, UserRoundCog, X } from 'lucide-react';
import { fetchActiveCinemas } from '@/features/employees/api/adminEmployeeApi';

export default function MemberPromoteModal({ member, submitting, error, onClose, onConfirm }) {
  const [cinemas, setCinemas] = useState([]);
  const [cinemaId, setCinemaId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  useEffect(() => {
    let active = true;
    fetchActiveCinemas().then((items) => { if (active) setCinemas(items); }).catch(() => { if (active) setLoadError('Không tải được danh sách rạp.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  if (!member) return null;
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="member-promote-title" className="my-auto w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-red-50 text-[#E5252A]"><UserRoundCog className="h-4 w-4" /></span><div><h2 id="member-promote-title" className="font-bold text-slate-900">Chuyển thành nhân viên</h2><p className="mt-0.5 text-xs text-slate-500">{member.fullName} · {member.memberCode}</p></div></div><button type="button" onClick={onClose} aria-label="Đóng" className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button></header>
        <div className="space-y-4 px-5 py-5"><p className="text-sm leading-5 text-slate-600">Tài khoản sẽ được chuyển role trên cùng bản ghi. Chọn rạp làm việc cho nhân viên.</p><label className="block text-xs font-semibold text-slate-700">Rạp làm việc<select value={cinemaId} onChange={(event) => setCinemaId(event.target.value)} disabled={loading || submitting} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-[#E5252A]"><option value="">{loading ? 'Đang tải danh sách rạp...' : 'Chọn rạp'}</option>{cinemas.map((cinema) => <option key={cinema.id} value={cinema.id}>{cinema.name}</option>)}</select></label>{(loadError || error) && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error || loadError}</p>}</div>
        <footer className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3"><button type="button" onClick={onClose} disabled={submitting} className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700">Hủy</button><button type="button" onClick={() => onConfirm(Number(cinemaId))} disabled={!cinemaId || submitting} className="inline-flex items-center gap-2 rounded-lg bg-[#E5252A] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50">{submitting && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}Xác nhận chuyển</button></footer>
      </section>
    </div>
  );
}
