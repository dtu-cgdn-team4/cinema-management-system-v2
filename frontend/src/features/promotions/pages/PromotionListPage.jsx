import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronRight, Gift } from 'lucide-react';
import { errorMessage } from '@/services/apiClient';
import { handleMovieImageError } from '@/utils/imageFallback';
import { promotionApi } from '../api/promotionApi';
import PromotionCard, { PromotionTypeBadge } from '../components/PromotionCard';
import { daysLabel, periodLabel } from '../utils/promotionFormat';

/** Khách xem các khuyến mãi đang diễn ra; khuyến mãi bắt đầu gần nhất làm mục nổi bật. */
export default function PromotionListPage() {
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    promotionApi.getPromotions(controller.signal)
      .then(setPromotions)
      .catch((err) => { if (!controller.signal.aborted) setError(errorMessage(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);

  const [featured, ...others] = promotions;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-5 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <Link to="/trang-chu" className="transition-colors hover:text-white">Trang chủ</Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
        <span className="font-medium text-slate-200">Ưu đãi</span>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-7 w-1.5 rounded-full bg-brand" />
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Khuyến mãi & ưu đãi</h1>
        </div>
        {!loading && !error && (
          <p className="text-xs text-muted">
            {promotions.length ? `${promotions.length} chương trình đang diễn ra` : 'Chưa có chương trình nào'}
          </p>
        )}
      </div>

      {loading ? (
        <div role="status" aria-label="Đang tải khuyến mãi" className="space-y-6">
          <div className="h-72 animate-pulse rounded-2xl border border-line bg-surface" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => <div key={i} className="h-80 animate-pulse rounded-2xl border border-line bg-surface" />)}
          </div>
        </div>
      ) : error ? (
        <p role="alert" className="rounded-2xl border border-line bg-surface px-5 py-10 text-center text-sm text-red-300">
          {error}{' '}
          <button type="button" onClick={() => setReload((n) => n + 1)} className="min-h-11 underline">Thử lại</button>
        </p>
      ) : !featured ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface px-5 py-14 text-center">
          <Gift size={36} className="text-muted" />
          <h2 className="text-lg font-bold sm:text-xl">Hiện chưa có chương trình khuyến mãi</h2>
          <p className="text-sm text-muted">Các ưu đãi mới sẽ được cập nhật tại đây. Bạn xem phim đang chiếu trong lúc chờ nhé.</p>
          <Link to="/phim" className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-brand px-5 text-sm font-bold transition hover:bg-brand-dark">
            Xem phim đang chiếu
          </Link>
        </div>
      ) : (
        <>
          <article className="grid items-center gap-6 rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:grid-cols-[1.25fr_1fr] lg:gap-9">
            <Link to={`/uu-dai/${featured.id}`} className="overflow-hidden rounded-xl">
              <img src={featured.imageUrl} alt={featured.title} onError={handleMovieImageError} className="aspect-video w-full object-cover transition-transform duration-500 hover:scale-105 motion-reduce:transform-none" />
            </Link>
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-md border border-brand/40 bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">Nổi bật</span>
                <span className="rounded-md border border-ok/40 bg-ok/10 px-2 py-0.5 text-[11px] font-semibold text-ok">Đang diễn ra</span>
                <PromotionTypeBadge promotion={featured} />
              </div>
              <h2 className="font-display text-2xl font-bold uppercase leading-tight sm:text-3xl">{featured.title}</h2>
              <p className="line-clamp-3 text-sm leading-6 text-muted">{featured.content}</p>
              <p className="flex items-center gap-2 text-sm">
                <CalendarDays size={16} className="shrink-0 text-muted" />
                {periodLabel(featured)}{featured.daysOfWeek.length > 0 && ` · ${daysLabel(featured.daysOfWeek)}`}
              </p>
              <Link to={`/uu-dai/${featured.id}`} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 text-sm font-bold transition hover:bg-brand-dark">
                Xem chi tiết
              </Link>
            </div>
          </article>

          {others.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((promotion) => <PromotionCard key={promotion.id} promotion={promotion} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
