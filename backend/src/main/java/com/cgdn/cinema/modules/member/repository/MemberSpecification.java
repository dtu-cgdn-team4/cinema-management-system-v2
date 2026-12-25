package com.cgdn.cinema.modules.member.repository;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.modules.member.dto.MemberTab;
import com.cgdn.cinema.modules.user.entity.User;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;

public final class MemberSpecification {

    private MemberSpecification() {
    }

    public static Specification<User> forSearch(MemberTab tab, String keyword, int maxFailedAttempts) {
        return (root, query, cb) -> {
            List<jakarta.persistence.criteria.Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("role"), Role.KHACH_HANG));
            switch (tab) {
                case ACTIVE -> {
                    predicates.add(cb.equal(root.get("status"), RecordStatus.ACTIVE.getCode()));
                    predicates.add(cb.isFalse(root.get("locked")));
                }
                case TEMP_LOCKED -> {
                    predicates.add(cb.equal(root.get("status"), RecordStatus.ACTIVE.getCode()));
                    predicates.add(cb.isTrue(root.get("locked")));
                    predicates.add(cb.greaterThanOrEqualTo(
                            root.get("failedLoginAttempts"), maxFailedAttempts));
                }
                case LOCKED -> predicates.add(
                        cb.equal(root.get("status"), RecordStatus.DELETED.getCode()));
                case ALL -> { }
            }
            if (StringUtils.hasText(keyword)) {
                String value = "%" + keyword.strip().toLowerCase() + "%";
                var search = cb.or(
                        cb.like(cb.lower(root.get("fullName")), value),
                        cb.like(cb.lower(root.get("username")), value),
                        cb.like(cb.lower(root.get("email")), value),
                        cb.like(cb.lower(root.get("phoneNumber")), value),
                        cb.like(root.get("id").as(String.class), value));
                Long memberId = parseMemberCode(keyword.strip());
                if (memberId != null) search = cb.or(search, cb.equal(root.get("id"), memberId));
                predicates.add(search);
            }
            return cb.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
    }

    private static Long parseMemberCode(String value) {
        if (value.length() < 3 || !value.regionMatches(true, 0, "TV", 0, 2)) return null;
        String digits = value.substring(2);
        if (!digits.matches("[0-9]+")) return null;
        try {
            return Long.parseLong(digits);
        } catch (NumberFormatException ignored) {
            return null;
        }
    }
}
