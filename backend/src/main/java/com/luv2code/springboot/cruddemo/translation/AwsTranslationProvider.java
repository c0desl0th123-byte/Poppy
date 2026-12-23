package com.luv2code.springboot.cruddemo.translation;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.translate.TranslateClient;
import software.amazon.awssdk.services.translate.TranslateClientBuilder;
import software.amazon.awssdk.services.translate.model.TooManyRequestsException;
import software.amazon.awssdk.services.translate.model.TranslateException;
import software.amazon.awssdk.services.translate.model.TranslateTextRequest;
import software.amazon.awssdk.services.translate.model.UnsupportedLanguagePairException;

/**
 * Translates with Amazon Translate. Credentials come from the default AWS
 * chain (environment variables, ~/.aws, or the instance or task role).
 */
@Component
@ConditionalOnProperty(name = "translation.provider", havingValue = "aws")
public class AwsTranslationProvider implements TranslationProvider {

    private final String region;
    private volatile TranslateClient client;

    public AwsTranslationProvider(@Value("${translation.aws.region:}") String region) {
        this.region = region;
    }

    @Override
    public String name() {
        return "aws";
    }

    // Built on first use, so the app still starts without AWS credentials.
    private TranslateClient client() {
        TranslateClient current = client;
        if (current == null) {
            synchronized (this) {
                if (client == null) {
                    TranslateClientBuilder builder = TranslateClient.builder();
                    if (!region.isBlank()) builder.region(Region.of(region));
                    client = builder.build();
                }
                current = client;
            }
        }
        return current;
    }

    @Override
    public String translate(String text, TranslationLanguage source, TranslationLanguage target) {
        if (target.isoCode() == null) {
            throw new TranslationException(
                    "Translation into " + target.name() + " isn't available yet.", false, null);
        }
        TranslateTextRequest request = TranslateTextRequest.builder()
                .text(text)
                .sourceLanguageCode(source.isoCode())
                .targetLanguageCode(target.isoCode())
                .build();
        try {
            String translation = client().translateText(request).translatedText();
            if (translation == null || translation.isBlank()) {
                throw new TranslationException("The translation came back empty.", true, null);
            }
            return translation.trim();
        } catch (TooManyRequestsException e) {
            throw new TranslationException("Translation is busy right now. Please try again shortly.", true, e);
        } catch (UnsupportedLanguagePairException e) {
            throw new TranslationException(
                    "Translation into " + target.name() + " isn't available yet.", false, e);
        } catch (TranslateException e) {
            throw new TranslationException("The translation service returned an error.", e.statusCode() >= 500, e);
        } catch (SdkClientException e) {
            // Network trouble, or no credentials or region configured.
            throw new TranslationException("Couldn't reach the translation service.", true, e);
        }
    }
}
