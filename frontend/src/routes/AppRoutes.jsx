import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import LoginPage from "@/features/auth/pages/LoginPage";
import RegisterPage from "@/features/auth/pages/RegisterPage";
import GoogleCallbackPage from "@/features/auth/pages/GoogleCallbackPage";
import CustomerLayout from "@/layouts/CustomerLayout";
import SeatSelectionPage from "@/features/booking/pages/SeatSelectionPage";
import CheckoutPage from "@/features/booking/pages/CheckoutPage";
import BookingSuccessPage from "@/features/booking/pages/BookingSuccessPage";
import PaymentReturnPage from "@/features/payment/pages/PaymentReturnPage";
import ShowtimeSelectionPage from "@/features/booking/pages/ShowtimeSelectionPage";
import CinemaSelectionPage from "@/features/cinemas/pages/CinemaSelectionPage";
import AccountPage from "@/features/account/pages/AccountPage";
import PointHistoryPage from "@/features/account/pages/PointHistoryPage";
import AdminMovieListPage from "@/features/admin/pages/AdminMovieListPage";
import AdminMovieCreatePage from "@/features/admin/pages/AdminMovieCreatePage";
import AdminMovieEditPage from "@/features/admin/pages/AdminMovieEditPage";
import AdminEmployeeListPage from "@/features/employees/pages/AdminEmployeeListPage";
import AdminMemberListPage from "@/features/members/pages/AdminMemberListPage";
import AdminMemberEditPage from "@/features/members/pages/AdminMemberEditPage";
import AdminBookingListPage from "@/features/admin/pages/AdminBookingListPage";
import AdminRoomListPage from "@/features/rooms/pages/AdminRoomListPage";
import AdminRoomSeatsPage from "@/features/rooms/pages/AdminRoomSeatsPage";
import AdminRoomCreatePage from "@/features/rooms/pages/AdminRoomCreatePage";
import StaffBookingListPage from "@/features/staff/pages/StaffBookingListPage";
import StaffPosPage from "@/features/staff/pages/StaffPosPage";
import { canPerformCounterActions, isAdminRole } from "@/features/staff/utils/staffBookingFormat";
import AdminEmployeeCreatePage from "@/features/employees/pages/AdminEmployeeCreatePage";
import AdminCustomerPromotePage from "@/features/employees/pages/AdminCustomerPromotePage";
import AdminMovieReportPage from "@/features/admin/pages/AdminMovieReportPage";
import AdminDashboardPage from "@/features/admin/pages/AdminDashboardPage";
import AdminEmployeeEditPage from "@/features/employees/pages/AdminEmployeeEditPage";
import { useAuth } from "@/context/AuthContext";
import MovieListPage from "@/features/movies/pages/MovieListPage";
import MemberTicketsPage from "@/features/tickets/pages/MemberTicketsPage";
import MemberTicketDetailPage from "@/features/tickets/pages/MemberTicketDetailPage";
import HomePage from "@/features/home/pages/HomePage";
import MovieDetailPage from "@/features/moviedetail/pages/MovieDetailPage";
import PromotionListPage from "@/features/promotions/pages/PromotionListPage";
import PromotionDetailPage from "@/features/promotions/pages/PromotionDetailPage";
import TicketPricesPage from "@/features/pricing/pages/TicketPricesPage";
import AdminPromotionListPage from "@/features/promotions/pages/AdminPromotionListPage";
import AdminPromotionCreatePage from "@/features/promotions/pages/AdminPromotionCreatePage";
import AdminPromotionEditPage from "@/features/promotions/pages/AdminPromotionEditPage";
import AdminTicketPriceListPage from "@/features/pricing/pages/AdminTicketPriceListPage";
import AdminTicketPriceEditPage from "@/features/pricing/pages/AdminTicketPriceEditPage";

/** Bảo vệ các route quản trị: yêu cầu đã đăng nhập và có quyền ADMIN. */
const AdminRoute = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d0e10] text-sm text-[#9d9ea5]">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const isAdmin = user?.role === "ADMIN" || user?.roleCode === "ADMIN";
  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0d0e10] px-6 text-center text-[#f5f2ed]">
        <h1 className="text-xl font-bold">Không có quyền truy cập</h1>
        <p className="text-sm text-[#9d9ea5]">
          Khu vực quản trị chỉ dành cho tài khoản Quản trị viên (ADMIN).
        </p>
        <Link
          to="/trang-chu"
          className="rounded-lg bg-[#ca3538] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#b02e31]"
        >
          Về trang chủ
        </Link>
      </div>
    );
  }

  return children;
};

/** Bảo vệ phân hệ quầy vé: chỉ cho phép NHAN_VIEN (STAFF); chuyển hướng ADMIN sang /admin/bookings. */
const StaffRoute = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d0e10] text-sm text-[#9d9ea5]">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (isAdminRole(user)) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  if (!canPerformCounterActions(user)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0d0e10] px-6 text-center text-[#f5f2ed]">
        <h1 className="text-xl font-bold">Không có quyền truy cập</h1>
        <p className="text-sm text-[#9d9ea5]">
          Khu vực quầy vé chỉ dành cho Nhân viên quầy vé.
        </p>
        <Link
          to="/trang-chu"
          className="rounded-lg bg-[#ca3538] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#b02e31]"
        >
          Về trang chủ
        </Link>
      </div>
    );
  }

  return children;
};

export default function AppRoutes() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const isProfileIncomplete = Boolean(
    isAuthenticated && user && (!user.phoneNumber || !user.dateOfBirth || !user.gender)
  );
  const isAuthRoute = [
    "/dang-nhap",
    "/login",
    "/auth/google/callback",
  ].includes(location.pathname);

  if (!isLoading && isProfileIncomplete && !isAuthRoute) {
    return <Navigate to="/dang-nhap?step=complete-profile" replace />;
  }

  return (
    <Routes>
      {/* Trang đăng ký độc lập */}
      <Route path="/dang-ky" element={<RegisterPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Trang đăng nhập & xác thực Google */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dang-nhap" element={<LoginPage />} />
      <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />

      {/* Các bước đặt vé dùng thanh điều hướng đặt vé riêng, không có footer (Figma "Trang chọn ghế") */}
      <Route
        path="/dat-ve/suat-chieu/:showtimeId/chon-ghe"
        element={<SeatSelectionPage />}
      />
      <Route path="/dat-ve/suat-chieu/:showtimeId/thanh-toan" element={<CheckoutPage />} />
      <Route path="/dat-ve/thanh-cong/:bookingCode" element={<BookingSuccessPage />} />
      {/* Return URL của cổng thanh toán, khai ở backend app.payment.* */}
      <Route path="/payment/paypal/return" element={<PaymentReturnPage />} />
      <Route path="/payment/paypal/cancel" element={<PaymentReturnPage />} />
      <Route path="/payment/vnpay/return" element={<PaymentReturnPage />} />

      {/* Tuyến đường phân hệ Quản lý phim dành cho Quản trị viên */}
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminDashboardPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/dashboard"
        element={
          <AdminRoute>
            <AdminDashboardPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/movies"
        element={
          <AdminRoute>
            <AdminMovieListPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/movies/new"
        element={
          <AdminRoute>
            <AdminMovieCreatePage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/movies/:id/edit"
        element={
          <AdminRoute>
            <AdminMovieEditPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/members"
        element={
          <AdminRoute>
            <AdminMemberListPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/members/:id/edit"
        element={
          <AdminRoute>
            <AdminMemberEditPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/employees"
        element={
          <AdminRoute>
            <AdminEmployeeListPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/employees/new"
        element={
          <AdminRoute>
            <AdminEmployeeCreatePage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/employees/promote"
        element={
          <AdminRoute>
            <AdminCustomerPromotePage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/employees/:id/edit"
        element={
          <AdminRoute>
            <AdminEmployeeEditPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/reports"
        element={<Navigate to="/admin/reports/movies" replace />}
      />

      <Route
        path="/admin/reports/movies"
        element={
          <AdminRoute>
            <AdminMovieReportPage />
          </AdminRoute>
        }
      />

      {/* Tuyến đường phân hệ Quản lý đặt vé dành cho Quản trị viên */}
      <Route
        path="/admin/bookings"
        element={
          <AdminRoute>
            <AdminBookingListPage />
          </AdminRoute>
        }
      />

      {/* Tuyến đường phân hệ Quản lý phòng chiếu dành cho Quản trị viên */}
      <Route
        path="/admin/rooms"
        element={
          <AdminRoute>
            <AdminRoomListPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/rooms/new"
        element={
          <AdminRoute>
            <AdminRoomCreatePage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/rooms/:id/seats"
        element={
          <AdminRoute>
            <AdminRoomSeatsPage />
          </AdminRoute>
        }
      />

      {/* Tuyến đường phân hệ Quản lý khuyến mãi & mã giảm giá dành cho Quản trị viên (Task 6.15) */}
      <Route
        path="/admin/promotions"
        element={
          <AdminRoute>
            <AdminPromotionListPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/promotions/new"
        element={
          <AdminRoute>
            <AdminPromotionCreatePage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/promotions/:id/edit"
        element={
          <AdminRoute>
            <AdminPromotionEditPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/ticket-prices"
        element={
          <AdminRoute>
            <AdminTicketPriceListPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/ticket-prices/:id/edit"
        element={
          <AdminRoute>
            <AdminTicketPriceEditPage />
          </AdminRoute>
        }
      />

      {/* Tuyến đường phân hệ Quản lý đặt vé dành cho Nhân viên quầy vé */}
      <Route
        path="/staff/bookings"
        element={
          <StaffRoute>
            <StaffBookingListPage />
          </StaffRoute>
        }
      />
      <Route
        path="/staff/pos"
        element={
          <StaffRoute>
            <StaffPosPage />
          </StaffRoute>
        }
      />
      {/* Các trang chính thuộc luồng khách hàng với Header & Footer chung */}
      <Route element={<CustomerLayout />}>
        <Route path="/" element={<Navigate to="/trang-chu" replace />} />
        <Route path="/trang-chu" element={<HomePage />} />
        <Route path="/phim" element={<MovieListPage />} />
        <Route path="/phim/:movieId" element={<MovieDetailPage />} />
        <Route path="/lich-chieu" element={<ShowtimeSelectionPage />} />
        <Route path="/rap-chieu" element={<CinemaSelectionPage />} />
        <Route path="/bang-gia-ve" element={<TicketPricesPage />} />
        <Route path="/uu-dai" element={<PromotionListPage />} />
        <Route path="/uu-dai/:promotionId" element={<PromotionDetailPage />} />
        <Route path="/tai-khoan" element={<AccountPage />} />
        <Route path="/tai-khoan/lich-su-diem" element={<PointHistoryPage />} />
        <Route path="/tai-khoan/ve-da-dat" element={<MemberTicketsPage />} />
        <Route path="/tai-khoan/ve-da-dat/:bookingCode" element={<MemberTicketDetailPage />} />
        <Route
          path="*"
          element={
            <div className="py-24 text-center max-w-md mx-auto space-y-4">
              <h1 className="text-4xl font-extrabold text-galaxy-red">
                Rất tiếc! Trang này không tồn tại.
              </h1>
              <p className="text-xs text-slate-400">
                Đường dẫn bạn yêu cầu không tìm thấy hoặc đã được di chuyển.
              </p>
              <div>
                <a
                  href="/trang-chu"
                  className="inline-block px-5 py-2 rounded-lg text-xs font-semibold text-white bg-galaxy-red hover:bg-galaxy-red/80 transition-colors"
                >
                  Về trang chủ phim
                </a>
              </div>
            </div>
          }
        />
      </Route>
    </Routes>
  );
}

export { AppRoutes };
