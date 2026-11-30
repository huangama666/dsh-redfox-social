/** Streaming adaptation progress and advisory publication review copy. */
export declare const publicationReviewEn: {
    readonly editorialRewritePartial: "Receiving version text…";
    readonly editorialRewritePartialStopped: "Incomplete preview. Generate this version again to use it.";
    readonly editorialRewriteProgress: "Generating platform versions. {ready} of {total} ready to preview.";
    readonly editorialDirectModelReview: "Advisory review";
    readonly editorialDirectReviewIntro: "The current DSH model checks the exact text shown here. Check its suggestions before submitting.";
    readonly editorialDirectReviewNoModel: "Select a DSH model to run this review.";
    readonly editorialDirectReviewRetry: "Retry advisory review";
    readonly editorialDirectReviewStop: "Stop advisory review";
    readonly editorialDirectReviewAcknowledge: "I reviewed the text myself and want to continue.";
    readonly editorialBatchReviewSelected: "Review selected actions";
    readonly editorialBilibiliBatchSettings: "Confirm these settings for Bilibili. If the creator center cannot verify them, review them there.";
    readonly editorialBatchReviewDirect: "Direct submissions get a text review from the current DSH model before confirmation.";
    readonly editorialBatchEditSelections: "Change selected actions";
    readonly editorialBatchReviewStopped: "Advisory review stopped.";
    readonly editorialBatchReviewPending: "Waiting for advisory review.";
};
/** Chinese copy for the publication confirmation and streamed previews. */
export declare const publicationReviewZh: Readonly<Record<keyof typeof publicationReviewEn, string>>;
