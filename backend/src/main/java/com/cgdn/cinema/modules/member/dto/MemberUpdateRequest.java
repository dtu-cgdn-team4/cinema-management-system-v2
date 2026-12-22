package com.cgdn.cinema.modules.member.dto;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.LocalDate;
import java.util.LinkedHashSet;
import java.util.Set;

/** Profile fields editable by an administrator; sensitive or immutable fields are rejected. */
public class MemberUpdateRequest {

    private String fullName;
    private LocalDate dateOfBirth;
    private String gender;
    private String email;
    private String phoneNumber;
    private String address;
    @JsonIgnore
    private final Set<String> unknownFields = new LinkedHashSet<>();

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public LocalDate getDateOfBirth() { return dateOfBirth; }
    public void setDateOfBirth(LocalDate dateOfBirth) { this.dateOfBirth = dateOfBirth; }
    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPhoneNumber() { return phoneNumber; }
    public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }

    @JsonAnySetter
    public void captureUnknownField(String name, Object ignoredValue) {
        unknownFields.add(name);
    }

    @JsonIgnore
    public Set<String> getUnknownFields() {
        return Set.copyOf(unknownFields);
    }
}
