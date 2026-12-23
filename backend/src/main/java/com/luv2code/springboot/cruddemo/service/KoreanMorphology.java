package com.luv2code.springboot.cruddemo.service;

import org.apache.lucene.analysis.ko.KoreanTokenizer;
import org.apache.lucene.analysis.ko.POS;
import org.apache.lucene.analysis.ko.dict.KoMorphData;
import org.apache.lucene.analysis.ko.tokenattributes.PartOfSpeechAttribute;
import org.apache.lucene.analysis.tokenattributes.CharTermAttribute;
import org.apache.lucene.util.AttributeFactory;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.StringReader;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Finds the dictionary forms a Korean word may come from, using Lucene's Nori
 * analyzer: 학교에서 → 학교, 먹었어요 → 먹다, 공부했다 → 공부하다, 예쁜 → 예쁘다.
 */
@Component
public class KoreanMorphology {
    private static final Set<POS.Tag> NOUNS = Set.of(
            POS.Tag.NNG, POS.Tag.NNP, POS.Tag.NNB, POS.Tag.NNBC, POS.Tag.NR, POS.Tag.NP, POS.Tag.XR);
    private static final Set<POS.Tag> PREDICATES = Set.of(
            POS.Tag.VV, POS.Tag.VA, POS.Tag.VX, POS.Tag.VCP, POS.Tag.VCN);
    private static final Set<POS.Tag> VERB_SUFFIXES = Set.of(POS.Tag.XSV, POS.Tag.XSA);

    /** One analyzed piece: its first morpheme, which carries the stem. */
    private record Piece(String surface, String stem, POS.Tag tag) {
    }

    // KoreanTokenizer is not thread-safe, but can be reused for many inputs.
    private final ThreadLocal<KoreanTokenizer> tokenizers = ThreadLocal.withInitial(() ->
            new KoreanTokenizer(AttributeFactory.DEFAULT_ATTRIBUTE_FACTORY, null,
                    KoreanTokenizer.DecompoundMode.NONE, false, true));

    /** Candidate dictionary forms for one word, most specific first; the word itself is not included. */
    public List<String> lemmaCandidates(String word) {
        if (word == null || word.isBlank()) {
            return List.of();
        }
        List<Piece> pieces = analyze(word.strip());
        Set<String> candidates = new LinkedHashSet<>();
        for (int i = 0; i < pieces.size(); i++) {
            Piece piece = pieces.get(i);
            Piece next = i + 1 < pieces.size() ? pieces.get(i + 1) : null;
            if (NOUNS.contains(piece.tag())) {
                // 공부 + 하/XSV → 공부하다, 걱정 + 되/XSV → 걱정되다
                if (next != null && VERB_SUFFIXES.contains(next.tag())) {
                    candidates.add(piece.surface() + next.stem() + "다");
                }
                candidates.add(piece.surface());
            } else if (PREDICATES.contains(piece.tag())) {
                // 좋 + 아 + 하/VX → 좋아하다
                Piece after = i + 2 < pieces.size() ? pieces.get(i + 2) : null;
                if (next != null && next.tag() == POS.Tag.EC && after != null
                        && after.tag() == POS.Tag.VX && after.stem().equals("하")) {
                    candidates.add(piece.stem() + next.surface() + "하다");
                }
                candidates.add(piece.stem() + "다");
            } else if (piece.tag() == POS.Tag.MAG || piece.tag() == POS.Tag.MAJ
                    || piece.tag() == POS.Tag.MM || piece.tag() == POS.Tag.IC) {
                candidates.add(piece.surface());
            } else {
                continue;
            }
            // Only the first content word of the phrase names it (학교에서 is about 학교).
            break;
        }
        candidates.remove(word.strip());
        return List.copyOf(candidates);
    }

    private List<Piece> analyze(String text) {
        KoreanTokenizer tokenizer = tokenizers.get();
        CharTermAttribute term = tokenizer.addAttribute(CharTermAttribute.class);
        PartOfSpeechAttribute pos = tokenizer.addAttribute(PartOfSpeechAttribute.class);
        List<Piece> pieces = new ArrayList<>();
        try {
            tokenizer.setReader(new StringReader(text));
            tokenizer.reset();
            while (tokenizer.incrementToken()) {
                String surface = term.toString();
                KoMorphData.Morpheme[] morphemes = pos.getMorphemes();
                // Inflected tokens (예쁜, 갔) only show their stem in the first morpheme.
                if (pos.getPOSType() == POS.Type.INFLECT && morphemes != null && morphemes.length > 0) {
                    pieces.add(new Piece(surface, morphemes[0].surfaceForm(), morphemes[0].posTag()));
                } else {
                    pieces.add(new Piece(surface, surface, pos.getLeftPOS()));
                }
            }
            tokenizer.end();
        } catch (IOException exception) {
            throw new UncheckedIOException("Unable to analyze Korean text.", exception);
        } finally {
            try {
                tokenizer.close();
            } catch (IOException ignored) {
                // Closing a tokenizer over a StringReader cannot fail in practice.
            }
        }
        return pieces;
    }
}
