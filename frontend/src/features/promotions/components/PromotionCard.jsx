import { ArrowRight, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';
import { handleMovieImageError } from '@/utils/imageFallback';
import { daysLabel, periodLabel } from '../utils/promotionFormat';

/** Nhãn cách nhận khuyến mãi: tự động trừ hoặc nhập mã. */
export function PromotionTypeBadge({ promotion }) {
  return promotion.autoApplied
    ? <span className="rounded-md border border-ok/40 bg-ok/10 px-2 py-0.5 text-[11px] font-semibold text-ok">Tự động áp dụng</span>
    : <span className="rounded-md border border-brand/40 bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">Mã {promotion.code}</span>;
}

export default function PromotionCard({ promotion }) {
  const days = daysLabel(promotion.daysOfWeek);
  return (
    <Link
      to={`/uu-dai/${promotion.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition duration-300 hover:-translate-y-1 hover:border-brand/60 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-brand motion-reduce:transform-none"
    >
      <div className="overflow-hidden">
        <img src={promotion.imageUrl} alt="" loading="lazy" onError={handleMovieImageError} className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" />
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <div><PromotionTypeBadge promotion={promotion} /></div>
        <h3 className="text-base font-bold leading-snug transition group-hover:text-brand sm:text-lg">{promotion.title}</h3>
        <p className="flex items-center gap-2 text-xs text-muted">
          <CalendarDays size={14} className="shrink-0" />
          {periodLabel(promotion)}{days && ` · ${days}`}
        </p>
        <span className="mt-auto flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand">
          Xem chi tiết <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}
