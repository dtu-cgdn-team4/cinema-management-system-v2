import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Calendar, ChevronRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { errorMessage } from '@/services/apiClient';
import { formatDate } from '@/utils/format';
import { getAccountProfile, getPointHistories } from '../api/accountApi';
import AccountSidebar from '../components/AccountSidebar';
import PointHistoryTable from '../components/PointHistoryTable';
import { validateDateRange } from '../utils/accountValidation';

/** Thành viên xem lịch sử cộng điểm, dùng điểm theo khoảng ngày (SRS 6.4.3). */
export default function PointHistoryPage() {
  const { isAuthenticated, isLoading: authLoading, updateUser } = useAuth();
  const location = useLocation();
  const [joinedAt, setJoinedAt] = useState(null);
  const [dateErrors, setDateErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  // { type, fromDate, toDate, histories } hoặc { error } của lần bấm "Xem điểm" gần nhất
  const [result, setResult] = useState({});

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let isCurrent = true;
    getAccountProfile()
      .then((profile) => {
        if (!isCurrent) return;
        setJoinedAt(profile.joinedAt);
        // Thanh bên hiện điểm lưu lúc đăng nhập; cập nhật để tổng điểm khớp với lịch sử bên cạnh.
        updateUser({ loyaltyPoints: profile.loyaltyPoints });
      })
      .catch(() => {});

    return () => {
      isCurrent = false;
    };
    // updateUser đổi tham chiếu ở mỗi lần render, đưa vào đây thì API bị gọi lặp mãi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  if (!authLoading && !isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    const query = Object.fromEntries(new FormData(event.currentTarget));
    const { isValid, errors } = validateDateRange(query);
    setDateErrors(errors);
    if (!isValid) return;

    setIsLoading(true);
    try {
      setResult({ ...query, histories: await getPointHistories(query) });
    } catch (err) {
      setResult({ error: errorMessage(err) });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-200px)] bg-page text-white">
      <div className="mx-auto max-w-304 px-4 pt-6 pb-16 xl:px-0">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs text-muted">
          <Link to="/" className="transition hover:text-white">Trang chủ</Link>
          <ChevronRight size={12} className="shrink-0" />
          <Link to="/tai-khoan" className="transition hover:text-white">Tài khoản</Link>
          <ChevronRight size={12} className="shrink-0" />
          <span className="font-medium text-white">Lịch sử điểm</span>
        </nav>

        <div className="mb-7 flex flex-col justify-between gap-2 border-b border-white/5 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="h-6 w-1 shrink-0 rounded-[2px] bg-brand" />
            <h1 className="font-display text-[26px] font-bold leading-9 tracking-tight md:text-[30px]">
              Quản lý tài khoản
            </h1>
          </div>
          {joinedAt && <p className="text-xs text-zinc-400">Thành viên từ {formatDate(joinedAt)}</p>}
        </div>

        <div className="flex flex-col items-start gap-6 lg:flex-row">
          <AccountSidebar />

          <div className="flex w-full min-w-0 flex-1 flex-col gap-4">
            <form
              noValidate
              onSubmit={handleSubmit}
              onChange={() => setDateErrors({})}
              className="space-y-5 rounded-2xl border border-white/5 bg-[#12141c] p-6 shadow-xl"
            >
              <h2 className="text-base font-bold">Lịch sử điểm</h2>

              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  ['fromDate', 'Từ ngày'],
                  ['toDate', 'Đến ngày'],
                ].map(([name, label]) => (
                  <div key={name}>
                    <label htmlFor={name} className="mb-2 block text-xs font-medium text-zinc-300">
                      {label} <span className="text-brand">*</span>
                    </label>
                    <div className="relative">
                      {/* Bỏ max thì Chrome nhận năm tới 6 chữ số, validateDateRange so sánh chuỗi sẽ sai. */}
                      <input
                        type="date"
                        id={name}
                        name={name}
                        required
                        max="9999-12-31"
                        aria-invalid={Boolean(dateErrors[name])}
                        aria-describedby={`${name}-error`}
                        className={`h-11 w-full rounded-[10px] border bg-card px-4 text-[13px] [color-scheme:dark] focus:border-brand focus:outline-none ${
                          dateErrors[name] ? 'border-brand' : 'border-line'
                        }`}
                      />
                      <Calendar size={16} className="pointer-events-none absolute top-3.5 right-4 text-muted" />
                    </div>
                    <p id={`${name}-error`} role="alert" className="mt-1.5 text-xs text-brand">{dateErrors[name]}</p>
                  </div>
                ))}
              </div>

              <fieldset className="flex flex-wrap gap-x-8 gap-y-3 text-[13px]">
                <legend className="sr-only">Loại lịch sử</legend>
                {[
                  ['CONG', 'Lịch sử điểm cộng'],
                  ['DOI', 'Lịch sử dùng điểm'],
                ].map(([value, label]) => (
                  <label key={value} className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="radio"
                      name="type"
                      value={value}
                      defaultChecked={value === 'CONG'}
                      className="size-4 accent-brand"
                    />
                    {label}
                  </label>
                ))}
              </fieldset>

              <button
                type="submit"
                disabled={isLoading}
                className="h-11 rounded-xl bg-brand px-6 text-sm font-bold transition hover:bg-brand-dark disabled:opacity-60"
              >
                Xem điểm
              </button>
            </form>

            <PointHistoryTable {...result} isLoading={isLoading} />
          </div>
        </div>
      </div>
    </div>
  );
}
