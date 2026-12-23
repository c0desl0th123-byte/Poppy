package com.luv2code.springboot.cruddemo.translation;

/** Translates one sentence. Implementations throw {@link TranslationException} on failure. */
public interface TranslationProvider {

    /** Short name stored with cached translations, e.g. "claude". */
    String name();

    String translate(String text, TranslationLanguage source, TranslationLanguage target);
}
