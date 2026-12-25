package com.cgdn.cinema.infrastructure.storage;

/** Dịch vụ lưu trữ ảnh poster phim. */
public interface PosterStorageService {

    PosterUploadResult uploadMoviePoster(byte[] content, String originalFilename);

    void deletePosterQuietly(String publicId);
}
