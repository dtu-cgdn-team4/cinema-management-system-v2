package com.cgdn.cinema.infrastructure.storage;

/**
 * Dịch vụ lưu trữ ảnh đại diện do hệ thống quản lý (ví dụ Cloudinary).
 */
public interface AvatarStorageService {

    /**
     * Tải tệp ảnh đã kiểm tra hợp lệ lên kho lưu trữ và trả về URL cùng publicId.
     */
    AvatarUploadResult uploadEmployeeAvatar(byte[] content, String originalFilename);

    /**
     * Xóa ảnh theo publicId (best-effort) để dọn tài nguyên mồ côi khi rollback hoặc thay ảnh cũ.
     */
    void deleteAvatarQuietly(String publicId);
}
