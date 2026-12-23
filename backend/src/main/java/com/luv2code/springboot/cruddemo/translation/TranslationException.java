package com.luv2code.springboot.cruddemo.translation;

/** A translation that could not be produced. {@code retryable} means try again later. */
public class TranslationException extends RuntimeException {

    private final boolean retryable;

    public TranslationException(String message, boolean retryable, Throwable cause) {
        super(message, cause);
        this.retryable = retryable;
    }

    public boolean isRetryable() {
        return retryable;
    }
}
