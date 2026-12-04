package com.cgdn.cinema.modules.loyalty.repository;

import com.cgdn.cinema.modules.loyalty.entity.PointHistory;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PointHistoryRepository extends JpaRepository<PointHistory, Long> {
}
