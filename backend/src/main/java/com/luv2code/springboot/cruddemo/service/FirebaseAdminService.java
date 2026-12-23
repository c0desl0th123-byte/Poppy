package com.luv2code.springboot.cruddemo.service;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.cloud.firestore.Firestore;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.AuthErrorCode;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.google.firebase.cloud.FirestoreClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.concurrent.ExecutionException;

@Service
public class FirebaseAdminService {
    private static final Logger logger = LoggerFactory.getLogger(FirebaseAdminService.class);

    @Value("${FIREBASE_PROJECT_ID:}")
    private String projectId;

    private FirebaseApp firebaseApp;

    public FirebaseToken verifyIdToken(String idToken) {
        return verifyIdToken(idToken, true);
    }

    /**
     * Verifies a Firebase ID token. Checking revocation costs a round trip to
     * Firebase, so per-request authentication skips it; sensitive operations
     * such as account deletion keep it on.
     */
    public FirebaseToken verifyIdToken(String idToken, boolean checkRevoked) {
        try {
            return FirebaseAuth.getInstance(getFirebaseApp()).verifyIdToken(idToken, checkRevoked);
        } catch (FirebaseAuthException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "The Firebase sign-in token is invalid or expired."
            );
        } catch (IOException | IllegalStateException exception) {
            logger.error("Firebase Admin authentication is unavailable.", exception);
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Sign-in verification is temporarily unavailable."
            );
        }
    }

    public void deleteFirebaseAccountData(String firebaseUid)
            throws IOException, FirebaseAuthException, InterruptedException, ExecutionException {
        FirebaseApp app = getFirebaseApp();
        Firestore firestore = FirestoreClient.getFirestore(app);
        firestore.collection("users").document(firebaseUid).delete().get();

        try {
            FirebaseAuth.getInstance(app).deleteUser(firebaseUid);
        } catch (FirebaseAuthException exception) {
            if (exception.getAuthErrorCode() != AuthErrorCode.USER_NOT_FOUND) {
                throw exception;
            }
        }
    }

    private synchronized FirebaseApp getFirebaseApp() throws IOException {
        if (firebaseApp != null) {
            return firebaseApp;
        }
        if (projectId == null || projectId.isBlank()) {
            throw new IllegalStateException("FIREBASE_PROJECT_ID is not configured.");
        }

        for (FirebaseApp existingApp : FirebaseApp.getApps()) {
            if (FirebaseApp.DEFAULT_APP_NAME.equals(existingApp.getName())) {
                if (!projectId.equals(existingApp.getOptions().getProjectId())) {
                    throw new IllegalStateException(
                            "The initialized Firebase project does not match FIREBASE_PROJECT_ID."
                    );
                }
                firebaseApp = existingApp;
                return firebaseApp;
            }
        }

        FirebaseOptions options = FirebaseOptions.builder()
                .setCredentials(GoogleCredentials.getApplicationDefault())
                .setProjectId(projectId)
                .build();
        firebaseApp = FirebaseApp.initializeApp(options);
        return firebaseApp;
    }
}
