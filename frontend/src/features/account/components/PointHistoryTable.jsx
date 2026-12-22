import { Coins } from 'lucide-react';
import { formatDate, formatTime } from '@/utils/format';
import { isoToDmy } from '../utils/accountValidation';

const CARD = 'w-full rounded-2xl border border-white/5 bg-[#12141c] shadow-xl';

// 10 -> "+10", -50 -> "-50"
const signedPoints = new Intl.NumberFormat('vi-VN', { signDisplay: 'exceptZero' });

/** Kết quả của lần bấm "Xem điểm" gần nhất; chưa bấm lần nào thì không hiện gì. */
export default function PointHistoryTable({ type, fromDate, toDate, histories, isLoading, error }) {
  if (isLoading) {
    return (
      <div role="status" aria-label="Đang tải lịch sử điểm" className={`${CARD} animate-pulse space-y-4 p-6`}>
        <div className="h-6 w-1/3 rounded bg-white/10" />
        <div className="h-12 rounded-xl bg-white/5" />
        <div className="h-12 rounded-xl bg-white/5" />
        <div className="h-12 rounded-xl bg-white/5" />
      </div>
    );
  }

  if (error) {
    return <Message role="alert" title="Không thể tải lịch sử điểm" text={error} />;
  }

  if (!histories) return null;

  const isUsed = type === 'DOI';
  const range = `từ ${isoToDmy(fromDate)} đến ${isoToDmy(toDate)}`;

  if (histories.length === 0) {
    return (
      <Message
        role="status"
        title={isUsed ? 'Chưa dùng điểm' : 'Chưa có điểm cộng'}
        text={`Bạn ${isUsed ? 'chưa dùng điểm' : 'chưa được cộng điểm'} lần nào ${range}.`}
      />
    );
  }

  return (
    <div className={`${CARD} overflow-hidden`}>
      <table className="w-full text-left text-sm">
        <caption className="border-b border-white/5 px-5 py-4 text-left text-xs text-zinc-400 sm:px-7">
          {histories.length} lần {isUsed ? 'dùng điểm' : 'cộng điểm'} {range}
        </caption>
        <thead className="border-b border-white/5 text-[11px] uppercase tracking-wider text-zinc-400">
          <tr>
            <th scope="col" className="px-5 py-4 sm:px-7">Ngày tạo</th>
            <th scope="col" className="py-4">Tên phim</th>
            <th scope="col" className="px-5 py-4 text-right sm:px-7">{isUsed ? 'Điểm dùng' : 'Điểm cộng'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {histories.map(({ id, createdAt, movieTitle, points }) => (
            <tr key={id} className="transition hover:bg-white/[0.02]">
              <td className="px-5 py-5 text-zinc-300 sm:px-7">{formatDate(createdAt)} {formatTime(createdAt)}</td>
              <td className="py-5 font-bold">{movieTitle}</td>
              <td className={`px-5 py-5 text-right font-bold sm:px-7 ${points < 0 ? 'text-brand' : 'text-ok'}`}>
                {signedPoints.format(points)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Message({ role, title, text }) {
  return (
    <div role={role} className={`${CARD} flex flex-col items-center px-6 py-16 text-center`}>
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white/[0.04]">
        <Coins size={26} className="text-zinc-500" />
      </span>
      <p className="mb-1 text-sm font-semibold">{title}</p>
      <p className="max-w-sm text-xs text-zinc-400">{text}</p>
    </div>
  );
}
