package com.luv2code.springboot.cruddemo.rest;

import com.google.firebase.auth.FirebaseToken;
import com.luv2code.springboot.cruddemo.dto.AccountDeletionStatusResponse;
import com.luv2code.springboot.cruddemo.service.AccountDeletionService;
import com.luv2code.springboot.cruddemo.service.FirebaseAdminService;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/users/me/deletion-request")
public class AccountDeletionController {
    private final FirebaseAdminService firebaseAdminService;
    private final AccountDeletionService accountDeletionService;

    public AccountDeletionController(
            FirebaseAdminService firebaseAdminService,
            AccountDeletionService accountDeletionService
    ) {
        this.firebaseAdminService = firebaseAdminService;
        this.accountDeletionService = accountDeletionService;
    }

    @GetMapping
    public ResponseEntity<AccountDeletionStatusResponse> getStatus(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false)
            String authorization
    ) {
        String firebaseUid = verifyUser(authorization);
        return ResponseEntity.ok(accountDeletionService.getStatus(firebaseUid));
    }

    @PostMapping
    public ResponseEntity<AccountDeletionStatusResponse> requestDeletion(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false)
            String authorization
    ) {
        String firebaseUid = verifyUser(authorization);
        return ResponseEntity.accepted()
                .body(accountDeletionService.requestDeletion(firebaseUid));
    }

    @DeleteMapping
    public ResponseEntity<Void> cancelDeletion(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false)
            String authorization
    ) {
        String firebaseUid = verifyUser(authorization);
        accountDeletionService.cancelDeletion(firebaseUid);
        return ResponseEntity.noContent().build();
    }

    private String verifyUser(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "A Firebase sign-in token is required."
            );
        }
        String idToken = authorization.substring("Bearer ".length()).trim();
        if (idToken.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "A Firebase sign-in token is required."
            );
        }
        FirebaseToken token = firebaseAdminService.verifyIdToken(idToken);
        return token.getUid();
    }
}
