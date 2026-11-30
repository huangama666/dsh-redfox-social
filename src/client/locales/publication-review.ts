/** Streaming adaptation progress and advisory publication review copy. */
export const publicationReviewEn = {
  editorialRewritePartial: 'Receiving version text…',
  editorialRewritePartialStopped: 'Incomplete preview. Generate this version again to use it.',
  editorialRewriteProgress: 'Generating platform versions. {ready} of {total} ready to preview.',
  editorialDirectModelReview: 'Advisory review',
  editorialDirectReviewIntro: 'The current DSH model checks the exact text shown here. Check its suggestions before submitting.',
  editorialDirectReviewNoModel: 'Select a DSH model to run this review.',
  editorialDirectReviewRetry: 'Retry advisory review',
  editorialDirectReviewStop: 'Stop advisory review',
  editorialDirectReviewAcknowledge: 'I reviewed the text myself and want to continue.',
  editorialBatchReviewSelected: 'Review selected actions',
  editorialBilibiliBatchSettings: 'Confirm these settings for Bilibili. If the creator center cannot verify them, review them there.',
  editorialBatchReviewDirect: 'Direct submissions get a text review from the current DSH model before confirmation.',
  editorialBatchEditSelections: 'Change selected actions',
  editorialBatchReviewStopped: 'Advisory review stopped.',
  editorialBatchReviewPending: 'Waiting for advisory review.',
} as const

/** Chinese copy for the publication confirmation and streamed previews. */
export const publicationReviewZh: Readonly<Record<keyof typeof publicationReviewEn, string>> = {
  editorialRewritePartial: '正在接收改写正文…',
  editorialRewritePartialStopped: '此版本尚未完成，重新生成后可采纳。',
  editorialRewriteProgress: '正在生成平台版本，已有 {ready}/{total} 个可预览。',
  editorialDirectModelReview: '发布前建议',
  editorialDirectReviewIntro: '当前 DSH 模型会检查预览中的文案。请核对建议，再确认提交。',
  editorialDirectReviewNoModel: '请先选择 DSH 模型再运行检查',
  editorialDirectReviewRetry: '重新检查文案',
  editorialDirectReviewStop: '停止检查文案',
  editorialDirectReviewAcknowledge: '我已自行核对这版文案，继续提交',
  editorialBatchReviewSelected: '检查已选操作',
  editorialBilibiliBatchSettings: '批量确认包含以下 B 站投稿设置。创作后台无法核实时，请在那里复核。',
  editorialBatchReviewDirect: '确认前，当前 DSH 模型会检查所有选为直接发布的文案。',
  editorialBatchEditSelections: '修改所选操作',
  editorialBatchReviewStopped: '已停止文案检查',
  editorialBatchReviewPending: '等待检查文案',
}
