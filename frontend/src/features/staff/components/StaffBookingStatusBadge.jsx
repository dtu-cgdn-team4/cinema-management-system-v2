import { formatCollectedShort, getChannelBadgeMeta, getPickupStatusMeta } from '../utils/staffBookingFormat';

/** Nhãn kênh đặt vé (ONLINE / TAI_QUAY) hiển thị dưới mã vé. */
export function BookingChannelBadge({ channel }) {
  const meta = getChannelBadgeMeta(channel);
  return (
    <span
      className={`mt-1.5 inline-flex items-center rounded-[4px] border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

/** Pill trạng thái vé kèm ghi chú thời gian nhận hoặc hết hạn suất chiếu. */
export function StaffBookingStatusBadge({ status, collectedAt }) {
  const meta = getPickupStatusMeta(status);
  const collectedTime = status === 'COLLECTED' ? formatCollectedShort(collectedAt) : '';

  return (
    <div className="flex flex-col items-start">
      <span
        className={`inline-flex items-center justify-center rounded-full border px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap ${meta.badgeClass}`}
      >
        {meta.label}
      </span>
      {collectedTime ? (
        <span className="mt-1 pl-1 text-[10px] font-medium text-[#15803d]">{collectedTime}</span>
      ) : null}
      {status === 'EXPIRED' ? (
        <span className="mt-1 pl-1 text-[10px] font-medium text-[#94a3b8]">Hết hạn suất chiếu</span>
      ) : null}
    </div>
  );
}
