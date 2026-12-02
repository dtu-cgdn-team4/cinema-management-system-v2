package com.cgdn.cinema.infrastructure.storage;

/**
 * Kết quả tải ảnh đại diện lên kho lưu trữ do hệ thống quản lý.
 */
public record AvatarUploadResult(String url, String publicId) {
}
