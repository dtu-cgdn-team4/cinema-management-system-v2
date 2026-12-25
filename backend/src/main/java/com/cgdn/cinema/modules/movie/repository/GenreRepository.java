package com.cgdn.cinema.modules.movie.repository;

import com.cgdn.cinema.modules.movie.entity.Genre;
import org.springframework.data.jpa.repository.JpaRepository;

/** Repository truy vấn bảng thể loại phim (the_loai). */
public interface GenreRepository extends JpaRepository<Genre, Long> {
}
