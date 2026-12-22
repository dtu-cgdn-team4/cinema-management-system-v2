# Frontend – ReactJS (Vite)

Code chia theo feature trong `src/features`. Mỗi feature gói đủ api, component, hook và page của mình.

## Bố cục chung

| Thư mục | Nội dung |
|---|---|
| `app/` | `App`, các provider |
| `routes/` | khai báo route, `PrivateRoute`, `RoleRoute` (USER / STAFF / ADMIN) |
| `layouts/` | CustomerLayout (Tailwind), AdminLayout (Ant Design), StaffLayout |
| `components/ui/` | Button, Input, Modal… |
| `components/common/` | MovieCard, AgeBadge, PriceTag, CountdownTimer… |
| `features/` | auth, movies, booking, payment, account, promotions, staff, admin |
| `services/` | axios client, interceptor gắn JWT, socket client |
| `context/` | AuthContext |
| `hooks/`, `types/`, `utils/` | dùng chung toàn app |

## Bố cục một feature

```text
features/<ten-feature>/
├── api/
├── components/
├── hooks/
└── pages/
```

## Dữ liệu mẫu nhân viên

Khi chạy Vite ở môi trường phát triển, phân hệ nhân viên dùng dữ liệu mẫu nếu chưa đặt `VITE_USE_STAFF_MOCK_API=false`. Tài khoản mẫu: `staff_landmark` / `123456` (cũng có `staff_sales01` và `staff_sales02`, cùng mật khẩu). Dữ liệu giao dịch và trạng thái nhận vé được lưu trong localStorage của trình duyệt.

Khi backend đã sẵn sàng, thêm `VITE_USE_STAFF_MOCK_API=false` vào file `.env` để các API nhân viên chuyển sang backend thật. Xóa khóa `galaxy_staff_mock_bookings_v1` trong localStorage nếu muốn đặt lại giao dịch mẫu.
