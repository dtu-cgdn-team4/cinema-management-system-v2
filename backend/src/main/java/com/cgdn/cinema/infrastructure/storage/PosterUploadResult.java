package com.cgdn.cinema.infrastructure.storage;

/** Kết quả tải ảnh poster phim lên dịch vụ lưu trữ (URL công khai và publicId để dọn dẹp khi cần). */
public record PosterUploadResult(String url, String publicId) {
}
