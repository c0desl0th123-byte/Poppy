package com.luv2code.springboot.cruddemo.security;

import com.google.firebase.auth.FirebaseToken;
import com.luv2code.springboot.cruddemo.dao.UserRepository;
import com.luv2code.springboot.cruddemo.service.FirebaseAdminService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.Set;

/**
 * Requires a valid Firebase ID token on every /api request except a few public,
 * read-only endpoints that serve shared reference data.
 */
@Component
public class FirebaseAuthFilter extends OncePerRequestFilter {
    private static final Set<String> PUBLIC_GET_PATHS = Set.of(
            "/api/languages",
            "/api/mandarinDictionary",
            "/api/japaneseDictionary",
            "/api/koreanDictionary"
    );
    private static final Set<String> PUBLIC_GET_PREFIXES = Set.of(
            "/api/quotes/"
    );

    private final FirebaseAdminService firebaseAdminService;
    private final UserRepository userRepository;

    public FirebaseAuthFilter(FirebaseAdminService firebaseAdminService,
                              UserRepository userRepository) {
        this.firebaseAdminService = firebaseAdminService;
        this.userRepository = userRepository;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if (!path.startsWith("/api/")) return true;
        String method = request.getMethod();
        if ("OPTIONS".equalsIgnoreCase(method)) return true;
        return "GET".equalsIgnoreCase(method) && isPublic(path);
    }

    private static boolean isPublic(String path) {
        if (PUBLIC_GET_PATHS.contains(path)) return true;
        return PUBLIC_GET_PREFIXES.stream().anyMatch(path::startsWith);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authorization == null || !authorization.startsWith("Bearer ")
                || authorization.substring("Bearer ".length()).isBlank()) {
            reject(response, HttpStatus.UNAUTHORIZED, "A Firebase sign-in token is required.");
            return;
        }

        FirebaseToken token;
        try {
            token = firebaseAdminService.verifyIdToken(
                    authorization.substring("Bearer ".length()).trim(), false);
        } catch (ResponseStatusException exception) {
            reject(response, HttpStatus.valueOf(exception.getStatusCode().value()),
                    exception.getReason());
            return;
        }

        request.setAttribute(CurrentUser.UID_ATTRIBUTE, token.getUid());
        userRepository.findByFirebaseUid(token.getUid())
                .ifPresent(user -> request.setAttribute(
                        CurrentUser.DB_USER_ID_ATTRIBUTE, user.getId()));
        chain.doFilter(request, response);
    }

    private static void reject(HttpServletResponse response, HttpStatus status, String message)
            throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.TEXT_PLAIN_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(message == null ? status.getReasonPhrase() : message);
    }
}
