import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import BookingHeader from '../../booking/components/BookingHeader';
import StatusDialog from '../../booking/components/StatusDialog';
import { clearHold, heldShowtimeId } from '../../booking/utils/heldSeats';
import { capturePayPal, confirmVnPay } from '../api/paymentApi';
import { paymentOutcome } from '../utils/paymentOutcome';

/**
 * Return URL của PayPal (`/payment/paypal/return|cancel`) và VNPAY (`/payment/vnpay/return`), cấu hình ở
 * backend `app.payment.*`. Gửi kết quả cổng cho backend xác nhận: thành công thì mở vé vừa đặt; thất bại hoặc hết giờ
 * giữ ghế thì về bước thanh toán của suất đang giữ để hiện thông báo tương ứng.
 */
export default function PaymentReturnPage() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [problem, setProblem] = useState(null);
  // StrictMode chạy effect hai lần lúc dev; mỗi lượt về chỉ được xác nhận (trừ tiền PayPal) một lần
  const started = useRef(false);
  const method = pathname.startsWith('/payment/vnpay') ? 'VNPAY' : 'PAYPAL';

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const confirm = () => {
      if (pathname.endsWith('/cancel')) return Promise.resolve(null);
      return method === 'VNPAY' ? confirmVnPay(Object.fromEntries(params)) : capturePayPal(params.get('token'));
    };

    confirm().then(
      (result) => finish(paymentOutcome(result), result),
      (err) => finish(paymentOutcome(null, err)),
    );

    function finish(outcome, result) {
      const showtimeId = heldShowtimeId();
      if (outcome === 'success') {
        clearHold();
        // ponytail: chưa có màn "Đặt vé thành công" (6.2.1.4), tạm mở trang chi tiết vé
        navigate(`/tai-khoan/ve-da-dat/${result.bookingCode}`, { replace: true });
        return;
      }
      if (outcome === 'reconcile') {
        clearHold();
        setProblem(`${method} đã trừ tiền nhưng thời gian giữ ghế đã hết nên vé chưa được đặt. Vui lòng gọi CSKH 1900 2224 để được hỗ trợ.`);
        return;
      }
      if (outcome === 'expired') clearHold();
      if (!showtimeId) {
        setProblem('Giao dịch chưa hoàn tất và vé chưa được đặt. Vui lòng chọn suất chiếu và đặt vé lại.');
        return;
      }
      navigate(`/dat-ve/suat-chieu/${showtimeId}/thanh-toan`, {
        replace: true,
        state: outcome === 'expired' ? { expired: true } : { paymentFailed: method },
      });
    }
  }, [method, navigate, params, pathname]);

  return (
    <div className="min-h-screen">
      <BookingHeader step={3} />
      {problem ? (
        <StatusDialog title="Chưa đặt được vé" message={problem}>
          <Link to="/lich-chieu" className="grid h-10 place-items-center rounded-lg bg-brand text-xs font-semibold">
            Về lịch chiếu
          </Link>
        </StatusDialog>
      ) : (
        <StatusDialog
          loading
          title="Đang xử lý thanh toán"
          message={`Đang chờ xác nhận từ ${method === 'VNPAY' ? 'VNPAY' : 'PayPal'}. Vui lòng không đóng hoặc tải lại trang.`}
        />
      )}
    </div>
  );
}
