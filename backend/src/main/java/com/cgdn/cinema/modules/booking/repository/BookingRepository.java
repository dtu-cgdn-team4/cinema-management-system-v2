package com.cgdn.cinema.modules.booking.repository;

import com.cgdn.cinema.modules.booking.entity.Booking;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingRepository extends JpaRepository<Booking, Long> {
}
