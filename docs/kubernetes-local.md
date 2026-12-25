# Hướng dẫn triển khai & kiểm tra Kubernetes Local

Tài liệu này hướng dẫn cách chạy toàn bộ hệ thống **Cinema Management System v2** trên Kubernetes tích hợp sẵn trong **Docker Desktop** (namespace riêng `cinema-local`), tránh xung đột cổng với Docker Compose hoặc dịch vụ cài đặt trực tiếp trên máy.

---

## 1. Tổng quan kiến trúc Kubernetes local

- **Namespace riêng:** `cinema-local`
- **ConfigMap:** `cinema-local-config` (thiết lập `TZ=Asia/Ho_Chi_Minh` và các địa chỉ kết nối nội bộ qua DNS Kubernetes)
- **Secret:** `cinema-local-secret` (tạo từ file `k8s/local/.env` trên máy cục bộ, **không** commit lên Git)

### Workloads & Services

| Thành phần | Image | Lưu trữ (PVC) | Service & Cổng | Ghi chú |
| --- | --- | --- | --- | --- |
| `mysql` | `mysql:8.0` | `mysql-pvc` (`5Gi`) | ClusterIP `3306` | Cơ sở dữ liệu chính |
| `rabbitmq` | `rabbitmq:3-management-alpine` | `rabbitmq-pvc` (`1Gi`) | ClusterIP `5672`, `15672` | Message broker & Management UI |
| `firebase-emulator` | `cinema-management-system-v2-firebase-emulator:latest` | `firebase-cache-pvc` (`1Gi`) | ClusterIP `9099` | Firebase Auth Emulator cho luồng OTP |
| `backend` | `cinema-management-system-v2-backend:latest` | — | NodePort `8080 -> 30808` | Có `initContainer` đợi `mysql`, `rabbitmq`, `firebase-emulator` sẵn sàng |
| `frontend` | `cinema-management-system-v2-frontend:latest` | — | NodePort `80 -> 30174` | Nginx reverse proxy `/api/` → `http://backend:8080/api/` |

---

## 2. Yêu cầu trước khi chạy

1. Bật Kubernetes trong Docker Desktop:
   - Mở **Docker Desktop** → **Settings > Kubernetes > Enable Kubernetes > Apply & Restart**.
2. Kiểm tra context và trạng thái cluster (PowerShell hoặc bash):

```bash
kubectl config current-context
kubectl cluster-info
kubectl get nodes
kubectl get storageclass
```

Yêu cầu kết quả:
- `kubectl config current-context` trả về `docker-desktop`.
- `kubectl get nodes` hiển thị node ở trạng thái `Ready`.
- `kubectl get storageclass` có StorageClass mặc định `hostpath` của Docker Desktop.

---

## 3. Bước 1: Build image local (nếu chưa có)

Build 3 image ứng dụng từ thư mục gốc của repository:

```bash
docker build -t cinema-management-system-v2-backend:latest ./backend
docker build -t cinema-management-system-v2-frontend:latest ./frontend
docker build -t cinema-management-system-v2-firebase-emulator:latest ./firebase
```

> **Ghi chú:** Nếu bạn đã chạy `docker compose build` trước đó, 3 image trên đã có sẵn trong Docker Desktop và có thể bỏ qua bước này.

---

## 4. Bước 2: Tạo Namespace và Secret từ file `.env` local

1. Sao chép file mẫu `k8s/local/.env.example` thành `k8s/local/.env` và điền các giá trị cấu hình/mật khẩu dùng cho môi trường local (file `k8s/local/.env` đã được khai báo trong `.gitignore`):

**PowerShell:**
```powershell
Copy-Item k8s/local/.env.example k8s/local/.env
```

**Bash:**
```bash
cp k8s/local/.env.example k8s/local/.env
```

2. Tạo namespace `cinema-local`:

```bash
kubectl apply -f k8s/local/00-namespace.yaml
```

3. Tạo hoặc cập nhật `cinema-local-secret` trực tiếp từ file `.env` (không truyền mật khẩu trên dòng lệnh để tránh lộ vào command history):

```bash
kubectl -n cinema-local create secret generic cinema-local-secret --from-env-file=k8s/local/.env --dry-run=client -o yaml | kubectl apply -f -
```

---

## 5. Bước 3: Kiểm tra cú pháp và triển khai

Kiểm tra manifest offline (client dry-run) trước khi áp dụng:

```bash
kubectl apply --dry-run=client -k k8s/local
```

Triển khai toàn bộ workload lên cluster:

```bash
kubectl apply -k k8s/local
```

---

## 6. Bước 4: Truy cập dịch vụ (NodePort & port-forward)

### Truy cập trực tiếp qua NodePort mặc định

Các cổng NodePort được chọn để không trùng với Docker Compose (`5174`, `8080`) và MySQL cục bộ (`3306`):

| Dịch vụ | URL truy cập |
| --- | --- |
| Website (Frontend) | `http://localhost:30174` |
| Backend API | `http://localhost:30808/api/v1` |
| Swagger UI | `http://localhost:30808/swagger-ui.html` |

### Lệnh `port-forward` tùy chọn

- **Firebase Auth Emulator (bắt buộc nếu test luồng đăng ký OTP trên trình duyệt)** vì bản build frontend mặc định gọi `http://localhost:9099`:

```bash
kubectl -n cinema-local port-forward svc/firebase-emulator 9099:9099
```

- **RabbitMQ Management UI** (truy cập `http://localhost:15672`):

```bash
kubectl -n cinema-local port-forward svc/rabbitmq 15672:15672
```

- **MySQL** (nếu cần kết nối bằng DB client trên máy ở cổng `3308`):

```bash
kubectl -n cinema-local port-forward svc/mysql 3308:3306
```

- **Frontend cổng `5174`** (nếu muốn truy cập bằng đúng cổng dev):

```bash
kubectl -n cinema-local port-forward svc/frontend 5174:80
```

---

## 7. Bước 5: Lệnh kiểm tra xác minh

1. Kiểm tra trạng thái Pod, Service và PVC trong namespace `cinema-local`:

```bash
kubectl -n cinema-local get pods,svc,pvc
```

Đảm bảo tất cả PVC đều ở trạng thái `Bound` và toàn bộ Pod ở trạng thái `Running` (`READY 1/1`).

2. Kiểm tra log Flyway migration và Spring Boot của `backend`:

```bash
kubectl -n cinema-local logs deploy/backend --tail=100
```

3. Kiểm tra log `rabbitmq` và `firebase-emulator`:

```bash
kubectl -n cinema-local logs deploy/rabbitmq --tail=50
kubectl -n cinema-local logs deploy/firebase-emulator --tail=50
```

4. Kiểm tra các endpoint chính phản hồi HTTP `200`:
   - Frontend: `http://localhost:30174`
   - OpenAPI spec: `http://localhost:30808/v3/api-docs`

```bash
curl -I http://localhost:30174
curl -I http://localhost:30808/v3/api-docs
```

---

## 8. Dọn dẹp (chỉ thực hiện khi chủ động muốn xóa)

> **Lưu ý:** Lệnh dưới đây sẽ xóa toàn bộ workload, Service, ConfigMap, Secret, **PVC (dữ liệu DB/RabbitMQ/Firebase cache)** và namespace `cinema-local`. Chỉ chạy khi bạn muốn gỡ bỏ hoàn toàn môi trường Kubernetes local:

```bash
kubectl delete -k k8s/local
```
