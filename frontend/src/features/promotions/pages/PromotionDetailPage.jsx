import { useEffect, useLayoutEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ChevronRight, Loader2 } from 'lucide-react';
import { errorMessage } from '@/services/apiClient';
import { handleMovieImageError } from '@/utils/imageFallback';
import { promotionApi } from '../api/promotionApi';
import PromotionCard, { PromotionTypeBadge } from '../components/PromotionCard';
import { applyLabel, daysLabel, discountLabel, periodLabel } from '../utils/promotionFormat';

const OTHER_LIMIT = 3;

/** Chi tiết một khuyến mãi đang diễn ra: thời gian, mức giảm, cách áp dụng, nội dung, kèm vài khuyến mãi khác. */
export default function PromotionDetailPage() {
  const { promotionId } = useParams();
  const [promotion, setPromotion] = useState(null);
  const [others, setOthers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [promotionId]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setPromotion(null);
    Promise.allSettled([
      promotionApi.getPromotion(promotionId, controller.signal),
      promotionApi.getPromotions(controller.signal),
    ]).then(([detail, list]) => {
      if (controller.signal.aborted) return;
      if (detail.status === 'fulfilled') setPromotion(detail.value);
      else setError(errorMessage(detail.reason));
      // Danh sách lỗi thì chỉ ẩn mục "Khuyến mãi khác"
      setOthers(list.status === 'fulfilled'
        ? list.value.filter((p) => String(p.id) !== promotionId).slice(0, OTHER_LIMIT)
        : []);
      setLoading(false);
    });
    return () => controller.abort();
  }, [promotionId]);

  if (loading) return (
    <div role="status" className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-400">
      <Loader2 className="h-9 w-9 animate-spin text-brand" />
      <p className="text-sm font-medium">Đang tải chương trình khuyến mãi...</p>
    </div>
  );

  if (error) return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500/10">
        <AlertCircle className="h-7 w-7 text-red-400" />
      </div>
      <p role="alert" className="text-base font-semibold">{error}</p>
      <Link to="/uu-dai" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 text-sm font-bold transition hover:bg-brand-dark">
        Xem các khuyến mãi khác
      </Link>
    </div>
  );

  const days = daysLabel(promotion.daysOfWeek);
  const rows = [
    ['Thời gian', `${periodLabel(promotion)}${days ? ` (${days})` : ''}`],
    ['Giá vé giảm', discountLabel(promotion), 'font-semibold text-brand'],
    !promotion.autoApplied && ['Mã khuyến mãi', promotion.code, 'font-mono font-bold tracking-wider'],
    ['Áp dụng', applyLabel(promotion)],
  ].filter(Boolean);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-7 px-4 py-5 sm:space-y-9 sm:px-6 sm:py-8 lg:px-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <Link to="/trang-chu" className="transition-colors hover:text-white">Trang chủ</Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
        <Link to="/uu-dai" className="transition-colors hover:text-white">Ưu đãi</Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
        <span className="line-clamp-1 max-w-45 font-medium text-slate-200 sm:max-w-md">{promotion.title}</span>
      </nav>

      <section className="grid items-start gap-6 lg:grid-cols-2 lg:gap-10">
        <img src={promotion.imageUrl} alt={promotion.title} onError={handleMovieImageError} className="aspect-16/10 w-full rounded-2xl border border-line object-cover" />
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <PromotionTypeBadge promotion={promotion} />
            <span className="rounded-md border border-ok/40 bg-ok/10 px-2 py-0.5 text-[11px] font-semibold text-ok">Đang diễn ra</span>
          </div>
          <h1 className="font-display text-2xl font-bold uppercase leading-tight sm:text-4xl">{promotion.title}</h1>
          <dl className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface text-sm">
            {rows.map(([label, value, valueClass = '']) => (
              <div key={label} className="grid grid-cols-[7.5rem_1fr] gap-3 px-4 py-3.5 sm:grid-cols-[9rem_1fr]">
                <dt className="text-muted">{label}</dt>
                <dd className={valueClass}>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-3">
            <Link to="/phim" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 text-sm font-bold transition hover:bg-brand-dark">Đặt vé ngay</Link>
            <Link to="/lich-chieu" className="inline-flex min-h-11 items-center rounded-xl border border-line bg-card px-5 text-sm font-semibold transition hover:border-white/30">Xem lịch chiếu</Link>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
        <h2 className="mb-3 text-lg font-bold">Nội dung</h2>
        <p className="whitespace-pre-line text-sm leading-7 text-slate-300">{promotion.content}</p>
      </section>

      {others.length > 0 && (
        <section aria-labelledby="other-promotions" className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="h-7 w-1.5 rounded-full bg-brand" />
            <h2 id="other-promotions" className="text-xl font-bold sm:text-2xl">Khuyến mãi khác</h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((p) => <PromotionCard key={p.id} promotion={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
