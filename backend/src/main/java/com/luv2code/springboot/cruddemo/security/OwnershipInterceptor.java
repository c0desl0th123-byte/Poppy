package com.luv2code.springboot.cruddemo.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;

import java.util.Map;
import java.util.Set;

/**
 * Rejects requests whose URL names another user: any {userId}, {uid} or
 * {firebaseUid} path variable, or a userId query parameter, must be the caller.
 */
@Component
public class OwnershipInterceptor implements HandlerInterceptor {
    private static final Set<String> USER_KEYS = Set.of("userId", "uid", "firebaseUid");

    @Override
    public boolean preHandle(HttpServletRequest request,
                             HttpServletResponse response,
                             Object handler) {
        if (!CurrentUser.isAuthenticated(request)) {
            // Only the public endpoints in FirebaseAuthFilter get here unauthenticated.
            return true;
        }

        Object attribute = request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
        if (attribute instanceof Map<?, ?> variables) {
            for (String key : USER_KEYS) {
                Object value = variables.get(key);
                if (value != null) CurrentUser.requireSelf(request, value.toString());
            }
        }

        String userIdParam = request.getParameter("userId");
        if (userIdParam != null && !userIdParam.isBlank()) {
            CurrentUser.requireSelf(request, userIdParam);
        }
        return true;
    }
}
