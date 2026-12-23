package com.luv2code.springboot.cruddemo.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

/**
 * The signed-in user of the current request, as verified by {@link FirebaseAuthFilter}.
 */
public final class CurrentUser {
    static final String UID_ATTRIBUTE = CurrentUser.class.getName() + ".uid";
    static final String DB_USER_ID_ATTRIBUTE = CurrentUser.class.getName() + ".dbUserId";

    private CurrentUser() {
    }

    public static boolean isAuthenticated(HttpServletRequest request) {
        return request.getAttribute(UID_ATTRIBUTE) instanceof String;
    }

    /** The verified Firebase UID. */
    public static String uid(HttpServletRequest request) {
        if (request.getAttribute(UID_ATTRIBUTE) instanceof String uid) {
            return uid;
        }
        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "A Firebase sign-in token is required.");
    }

    /** The database id of the signed-in user, if their profile exists yet. */
    public static Optional<Integer> dbUserId(HttpServletRequest request) {
        return request.getAttribute(DB_USER_ID_ATTRIBUTE) instanceof Integer id
                ? Optional.of(id)
                : Optional.empty();
    }

    public static int requireDbUserId(HttpServletRequest request) {
        return dbUserId(request).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Create your profile before using this feature."));
    }

    /**
     * True when {@code id} names the signed-in user, either by Firebase UID or by
     * database id (the app uses both in URLs).
     */
    public static boolean isSelf(HttpServletRequest request, String id) {
        if (id == null) return false;
        String trimmed = id.trim();
        if (trimmed.equals(uid(request))) return true;
        return dbUserId(request).map(dbId -> String.valueOf(dbId).equals(trimmed)).orElse(false);
    }

    public static void requireSelf(HttpServletRequest request, String id) {
        if (!isSelf(request, id)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "You can only access your own data.");
        }
    }
}
