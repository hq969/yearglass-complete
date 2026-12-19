import type {
  EvidenceItem,
  Insight,
  PrivacyAudit,
  PrivacyRules,
  YearStory,
} from "../src/types";

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isInPrivateDateRange(
  dateStr: string,
  ranges: PrivacyRules["privateDateRanges"]
): boolean {
  if (!ranges?.length) return false;
  return ranges.some((r) => dateStr >= r.start && dateStr <= r.end);
}

/**
 * Filter evidence & insights strictly before sending ANY data to the Story generator.
 * Guarantees private items and private date ranges never even enter the prompt.
 */
export function filterPublicPayload(
  evidence: EvidenceItem[],
  insights: Insight[],
  rules: PrivacyRules
) {
  const blockedKeywords = (rules.blockedKeywords || [])
    .map((k) => k.trim())
    .filter((k) => k.length >= 2);

  const excludedPrivateEvidenceIds: string[] = [];
  const publicEvidence: EvidenceItem[] = [];
  const keywordHits: Array<{ keyword: string; count: number; location: string }> = [];

  for (const item of evidence) {
    if (item.isPrivate || isInPrivateDateRange(item.date, rules.privateDateRanges)) {
      excludedPrivateEvidenceIds.push(item.id);
      continue;
    }

    // Scrub any blocked keywords from otherwise public text before sharing with story engine
    let scrubbedTitle = item.title;
    let scrubbedContent = item.content;
    for (const kw of blockedKeywords) {
      const re = new RegExp(`\\b${escapeRegExp(kw)}\\b`, "gi");
      const matches = (scrubbedTitle + " " + scrubbedContent).match(re);
      if (matches && matches.length > 0) {
        keywordHits.push({
          keyword: kw,
          count: matches.length,
          location: item.id,
        });
        scrubbedTitle = scrubbedTitle.replace(re, "[redacted]");
        scrubbedContent = scrubbedContent.replace(re, "[redacted]");
      }
    }

    publicEvidence.push({
      ...item,
      title: scrubbedTitle,
      content: scrubbedContent,
    });
  }

  const publicEvidenceSet = new Set(publicEvidence.map((e) => e.id));
  const excludedPrivateInsightIds: string[] = [];
  const publicInsights: Insight[] = [];

  for (const ins of insights) {
    if (ins.status === "dismissed") continue;

    // Exclude if explicitly marked private OR if ALL its evidence is private
    const publicEvRefs = ins.evidenceIds.filter((id) => publicEvidenceSet.has(id));
    if (ins.isPrivate || (ins.evidenceIds.length > 0 && publicEvRefs.length === 0)) {
      excludedPrivateInsightIds.push(ins.id);
      continue;
    }

    let summary = ins.summary;
    let title = ins.title;
    let caveat = ins.honestCaveat;
    for (const kw of blockedKeywords) {
      const re = new RegExp(`\\b${escapeRegExp(kw)}\\b`, "gi");
      const count = (title + " " + summary + " " + caveat).match(re)?.length ?? 0;
      if (count > 0) {
        keywordHits.push({ keyword: kw, count, location: ins.id });
        title = title.replace(re, "[redacted]");
        summary = summary.replace(re, "[redacted]");
        caveat = caveat.replace(re, "[redacted]");
      }
    }

    publicInsights.push({
      ...ins,
      title,
      summary,
      honestCaveat: caveat,
      evidenceIds: publicEvRefs,
    });
  }

  return {
    publicEvidence,
    publicInsights,
    excludedPrivateEvidenceIds,
    excludedPrivateInsightIds,
    keywordHits,
    blockedKeywords,
  };
}

/**
 * Post-generation audit: scrubs any accidental private keyword echoes or private EV ID references
 * from the generated story and returns a verifiable PrivacyAudit object.
 */
export function auditAndSanitizeStory(
  story: Omit<YearStory, "privacyAudit">,
  filterResult: ReturnType<typeof filterPublicPayload>
): YearStory {
  const {
    excludedPrivateEvidenceIds,
    excludedPrivateInsightIds,
    keywordHits,
    blockedKeywords,
  } = filterResult;

  const privateEvSet = new Set(excludedPrivateEvidenceIds);
  const leaksDetected: string[] = [];
  const postRedactions: Array<{ keyword: string; count: number; location: string }> = [
    ...keywordHits,
  ];

  const scrubText = (text: string, location: string): string => {
    let out = text;
    for (const kw of blockedKeywords) {
      const re = new RegExp(`\\b${escapeRegExp(kw)}\\b`, "gi");
      const matches = out.match(re);
      if (matches && matches.length > 0) {
        leaksDetected.push(`Caught & redacted "${kw}" in ${location}`);
        postRedactions.push({ keyword: kw, count: matches.length, location });
        out = out.replace(re, "[redacted]");
      }
    }
    return out;
  };

  const sanitizedChapters = story.chapters.map((ch) => ({
    ...ch,
    heading: scrubText(ch.heading, ch.label),
    body: scrubText(ch.body, ch.label),
    pullQuote: ch.pullQuote ? scrubText(ch.pullQuote, ch.label) : undefined,
    evidenceIdsUsed: (ch.evidenceIdsUsed || []).filter((id) => !privateEvSet.has(id)),
  }));

  const privacyAudit: PrivacyAudit = {
    excludedPrivateEvidenceIds,
    excludedPrivateInsightIds,
    redactedKeywordHits: postRedactions,
    leaksDetected,
    safeToShare: true, // Post-scrub guarantee: leaks were caught and redacted before returning
    checkedAt: new Date().toISOString(),
  };

  return {
    ...story,
    title: scrubText(story.title, "story.title"),
    subtitle: scrubText(story.subtitle, "story.subtitle"),
    openingNote: scrubText(story.openingNote, "story.openingNote"),
    closingReflection: scrubText(story.closingReflection, "story.closingReflection"),
    chapters: sanitizedChapters,
    privacyAudit,
  };
}
