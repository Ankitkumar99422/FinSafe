package com.finsafe.controller;

import com.finsafe.dto.AuthDtos.*;
import com.finsafe.entity.User;
import com.finsafe.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/account")
@Tag(name = "Account Settings", description = "Endpoints for updating username, email, and password")
public class AccountController {

    private final UserService userService;

    public AccountController(UserService userService) {
        this.userService = userService;
    }

    @PutMapping
    @Operation(summary = "Update username (fullName), email, and/or password for the authenticated user")
    public ResponseEntity<AuthResponse> updateAccountSettings(
            @AuthenticationPrincipal User user,
            @RequestBody AccountSettingsRequest request) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        return ResponseEntity.ok(userService.updateAccountSettings(user.getId(), request));
    }
}
